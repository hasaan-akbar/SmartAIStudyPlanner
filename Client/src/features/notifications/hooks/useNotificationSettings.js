import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/hooks/useAuth';
import { notificationsService } from '../services/notificationsService';
import { getBrowserNotificationPermission } from '../validations/notificationPreferences';
import {
  cloneNotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
  DEFAULT_SERVER_CAPABILITIES,
  haveNotificationSettingsChanged,
} from '../validations/notificationSettingsUtils';

/**
 * Stateful hook for Screen 36 — Notification Settings (`/settings/notifications`).
 * - Loads persisted preferences & server capabilities via GET /api/v1/notifications/preferences.
 * - Never auto-requests browser Notification permission; requires explicit user consent.
 * - Strictly separates saved server state from local unsaved toggles.
 */
export function useNotificationSettings() {
  const { user } = useAuth();

  const [savedSettings, setSavedSettings] = useState(null);
  const [draftSettings, setDraftSettings] = useState(() =>
    cloneNotificationSettings(DEFAULT_NOTIFICATION_SETTINGS)
  );
  const [capabilities, setCapabilities] = useState(DEFAULT_SERVER_CAPABILITIES);
  const [browserPermission, setBrowserPermission] = useState(() =>
    getBrowserNotificationPermission()
  );
  const [browserConsentOpen, setBrowserConsentOpen] = useState(false);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);
  const [browserNotice, setBrowserNotice] = useState('');

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saveSuccessText, setSaveSuccessText] = useState('');

  const abortRef = useRef(null);

  const loadPreferences = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsLoading(true);
    setLoadError(null);
    setSaveError(null);

    try {
      const result = await notificationsService.fetchPreferences({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      if (!result?.preferences) {
        throw {
          status: 500,
          code: 'INVALID_PREFERENCES_RESPONSE',
          title: 'Unexpected preferences response',
          message: 'The server returned an unreadable notification preferences payload.',
        };
      }

      const currentPerm = getBrowserNotificationPermission();
      setBrowserPermission(currentPerm);

      // Even if server previously stored browser=true, do not display browser alerts as enabled
      // if this browser has denied or not granted permission.
      const syncedPrefs = cloneNotificationSettings(result.preferences);
      if (currentPerm !== 'granted') {
        syncedPrefs.channels.browser = false;
      }

      setCapabilities(result.capabilities);
      setSavedSettings(syncedPrefs);
      setDraftSettings(cloneNotificationSettings(syncedPrefs));
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setSavedSettings(null);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'NOTIFICATION_PREFS_LOAD_FAILED',
        title: err?.title || 'Unable to load notification settings',
        message:
          err?.message ||
          'Could not retrieve your saved notification preferences from the backend service.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadPreferences();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadPreferences]);

  const hasLoadedFromServer = Boolean(savedSettings && !loadError);

  const hasUnsavedChanges = useMemo(
    () => (hasLoadedFromServer ? haveNotificationSettingsChanged(savedSettings, draftSettings) : false),
    [hasLoadedFromServer, savedSettings, draftSettings]
  );

  const hasAnyActiveDeliveryChannel = useMemo(() => {
    const ch = draftSettings.channels;
    const inAppOn = Boolean(capabilities.inApp && ch.inApp);
    const emailOn = Boolean(capabilities.email && capabilities.emailVerified && ch.email);
    const browserOn = Boolean(
      capabilities.browser && browserPermission === 'granted' && ch.browser
    );
    return inAppOn || emailOn || browserOn;
  }, [draftSettings.channels, capabilities, browserPermission]);

  const toggleChannel = useCallback(
    (channelKey) => {
      if (!hasLoadedFromServer || isSaving) return;
      setSaveError(null);
      setSaveSuccessText('');
      setBrowserNotice('');

      if (channelKey === 'sms' || !capabilities[channelKey]) return;
      if (channelKey === 'email' && !capabilities.emailVerified) return;

      if (channelKey === 'browser') {
        const nextChecked = !draftSettings.channels.browser;
        if (!nextChecked) {
          setBrowserConsentOpen(false);
          setDraftSettings((prev) => ({
            ...prev,
            channels: { ...prev.channels, browser: false },
          }));
          return;
        }

        const currentPerm = getBrowserNotificationPermission();
        setBrowserPermission(currentPerm);

        if (currentPerm === 'unsupported') {
          setBrowserNotice('This browser does not support desktop notification alerts.');
          return;
        }
        if (currentPerm === 'denied') {
          setBrowserNotice(
            'Browser notifications are blocked in your browser site settings. Re-enable permission in your browser settings first.'
          );
          return;
        }
        if (currentPerm === 'default') {
          // Require explicit consent before invoking Notification.requestPermission()
          setBrowserConsentOpen(true);
          return;
        }

        // Permission already granted — stage locally until user saves to backend
        setDraftSettings((prev) => ({
          ...prev,
          channels: { ...prev.channels, browser: true },
        }));
        return;
      }

      setDraftSettings((prev) => ({
        ...prev,
        channels: {
          ...prev.channels,
          [channelKey]: !prev.channels[channelKey],
        },
      }));
    },
    [hasLoadedFromServer, isSaving, capabilities, draftSettings.channels.browser]
  );

  const confirmBrowserPermissionConsent = useCallback(async () => {
    if (isRequestingPermission) return;
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setBrowserPermission('unsupported');
      setBrowserConsentOpen(false);
      setBrowserNotice('This browser does not support browser notifications.');
      return;
    }

    setIsRequestingPermission(true);
    setBrowserNotice('');

    try {
      const result = await window.Notification.requestPermission();
      setBrowserPermission(result);
      setBrowserConsentOpen(false);

      if (result === 'granted') {
        setDraftSettings((prev) => ({
          ...prev,
          channels: { ...prev.channels, browser: true },
        }));
        setBrowserNotice(
          'Browser permission granted. Click "Save Notification Preferences" to activate browser alerts.'
        );
      } else if (result === 'denied') {
        setDraftSettings((prev) => ({
          ...prev,
          channels: { ...prev.channels, browser: false },
        }));
        setBrowserNotice(
          'Browser permission was denied. Browser notifications remain disabled.'
        );
      } else {
        setBrowserNotice(
          'Browser permission prompt was dismissed. Browser notifications remain off.'
        );
      }
    } catch {
      setBrowserConsentOpen(false);
      setBrowserNotice('Could not request browser notification permission.');
    } finally {
      setIsRequestingPermission(false);
    }
  }, [isRequestingPermission]);

  const cancelBrowserPermissionConsent = useCallback(() => {
    setBrowserConsentOpen(false);
  }, []);

  const toggleAlert = useCallback(
    (alertKey) => {
      if (!hasLoadedFromServer || isSaving) return;
      setSaveError(null);
      setSaveSuccessText('');
      setDraftSettings((prev) => ({
        ...prev,
        alerts: {
          ...prev.alerts,
          [alertKey]: !prev.alerts[alertKey],
        },
      }));
    },
    [hasLoadedFromServer, isSaving]
  );

  const discardChanges = useCallback(() => {
    if (!savedSettings || isSaving) return;
    setDraftSettings(cloneNotificationSettings(savedSettings));
    setBrowserConsentOpen(false);
    setBrowserNotice('');
    setSaveError(null);
    setSaveSuccessText('');
  }, [savedSettings, isSaving]);

  const savePreferences = useCallback(async () => {
    if (!hasLoadedFromServer || !hasUnsavedChanges || isSaving) return;

    const currentPerm = getBrowserNotificationPermission();
    setBrowserPermission(currentPerm);

    if (draftSettings.channels.browser && currentPerm !== 'granted') {
      setSaveError({
        title: 'Browser permission required',
        message:
          'Grant browser notification permission first before saving browser notifications as enabled.',
      });
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccessText('');

    try {
      const updated = await notificationsService.updatePreferences(
        draftSettings,
        capabilities,
        currentPerm
      );

      const confirmedPrefs = updated?.preferences
        ? cloneNotificationSettings(updated.preferences)
        : cloneNotificationSettings(draftSettings);
      if (currentPerm !== 'granted') {
        confirmedPrefs.channels.browser = false;
      }

      if (updated?.capabilities) {
        setCapabilities(updated.capabilities);
      }
      setSavedSettings(confirmedPrefs);
      setDraftSettings(cloneNotificationSettings(confirmedPrefs));
      setBrowserNotice('');
      setSaveSuccessText('Notification preferences saved to your account.');
    } catch (err) {
      setSaveError({
        status: err?.status ?? 0,
        code: err?.code || 'NOTIFICATION_PREFS_SAVE_FAILED',
        title: err?.title || 'Unable to save notification preferences',
        message:
          err?.message ||
          'Your notification changes could not be persisted by the server. Existing preferences remain unchanged.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsSaving(false);
    }
  }, [hasLoadedFromServer, hasUnsavedChanges, isSaving, draftSettings, capabilities]);

  const resolvedEmail = capabilities.emailAddress || user?.email || '';

  return {
    savedSettings,
    draftSettings,
    capabilities,
    resolvedEmail,
    browserPermission,
    browserConsentOpen,
    isRequestingPermission,
    browserNotice,
    hasLoadedFromServer,
    hasUnsavedChanges,
    hasAnyActiveDeliveryChannel,
    isLoading,
    loadError,
    isSaving,
    saveError,
    saveSuccessText,
    toggleChannel,
    toggleAlert,
    confirmBrowserPermissionConsent,
    cancelBrowserPermissionConsent,
    discardChanges,
    savePreferences,
    reloadPreferences: loadPreferences,
  };
}
