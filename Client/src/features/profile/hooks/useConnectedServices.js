import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { connectedServicesService } from '../services/connectedServicesService';
import { parseOAuthCallbackParams } from '../validations/connectedServicesUtils';

/**
 * Stateful hook for Screen 40 — Connected Services (`/settings/connected`).
 * Retrieves real backend integration statuses, handles backend-mediated connect/OAuth redirects
 * and callback feedback, and confirms disconnect revocations strictly through the backend.
 */
export function useConnectedServices() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [connectedServices, setConnectedServices] = useState([]);
  const [availableServices, setAvailableServices] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  const [connectingProvider, setConnectingProvider] = useState(null);
  const [disconnectTarget, setDisconnectTarget] = useState(null);
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  const [statusBanner, setStatusBanner] = useState(() => {
    const cb = parseOAuthCallbackParams(searchParams);
    return cb?.ok ? cb.message : '';
  });
  const [actionError, setActionError] = useState(() => {
    const cb = parseOAuthCallbackParams(searchParams);
    if (cb && !cb.ok) {
      return { status: 403, title: cb.title, message: cb.message };
    }
    return null;
  });
  const [copiedProvider, setCopiedProvider] = useState(null);

  const abortRef = useRef(null);
  const handledOAuthRef = useRef(false);

  const loadIntegrations = useCallback(async ({ silent = false } = {}) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    if (!silent) setIsLoading(true);
    setLoadError(null);

    try {
      const result = await connectedServicesService.listIntegrations({
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;

      setConnectedServices(result.connected);
      setAvailableServices(result.available);
      setLoadError(null);
    } catch (err) {
      if (err?.isCanceled || controller.signal.aborted) return;
      setConnectedServices([]);
      setAvailableServices([]);
      setLoadError({
        status: err?.status ?? 0,
        code: err?.code || 'INTEGRATIONS_LOAD_FAILED',
        title: err?.title || 'Unable to load connected services',
        message:
          err?.message ||
          'Could not retrieve your connected services status from the backend server.',
        requestId: err?.requestId || null,
      });
    } finally {
      if (!controller.signal.aborted) {
        setIsLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadIntegrations();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadIntegrations]);

  // Strip OAuth callback query parameters from the address bar after initial capture
  useEffect(() => {
    if (handledOAuthRef.current) return;
    const callbackResult = parseOAuthCallbackParams(searchParams);
    if (!callbackResult) return;

    handledOAuthRef.current = true;
    const cleaned = new URLSearchParams(searchParams);
    [
      'oauth_status',
      'status',
      'oauth_error',
      'error',
      'error_description',
      'message',
      'provider',
      'code',
      'state',
    ].forEach((k) => cleaned.delete(k));
    setSearchParams(cleaned, { replace: true });
  }, [searchParams, setSearchParams]);

  const connectService = useCallback(
    async (service) => {
      if (!service || connectingProvider || isDisconnecting) return;
      setActionError(null);
      setStatusBanner('');
      setConnectingProvider(service.provider);

      try {
        const result = await connectedServicesService.connectIntegration(service.provider);

        // Backend-mediated OAuth flow: redirect strictly to server-validated HTTPS URL
        if (result.requiresRedirect && result.authorizationUrl) {
          window.location.assign(result.authorizationUrl);
          return;
        }

        await loadIntegrations({ silent: true });
        setStatusBanner(
          service.provider === 'icalendar'
            ? 'iCalendar (.ics) Read-Only Feed connected. Only confirmed sessions and exams are exported.'
            : `${service.name} connected successfully.`
        );
      } catch (err) {
        setActionError({
          status: err?.status ?? 0,
          code: err?.code || 'INTEGRATION_CONNECT_FAILED',
          title: err?.title || `Unable to connect ${service.name}`,
          message:
            err?.message ||
            'The backend could not establish this connection. No external service was connected.',
          requestId: err?.requestId || null,
        });
      } finally {
        setConnectingProvider(null);
      }
    },
    [connectingProvider, isDisconnecting, loadIntegrations]
  );

  const requestDisconnect = useCallback((service) => {
    if (!service) return;
    setActionError(null);
    setStatusBanner('');
    setDisconnectTarget(service);
  }, []);

  const cancelDisconnect = useCallback(() => {
    if (isDisconnecting) return;
    setDisconnectTarget(null);
  }, [isDisconnecting]);

  const confirmDisconnect = useCallback(async () => {
    if (!disconnectTarget || isDisconnecting) return;
    setIsDisconnecting(true);
    setActionError(null);
    setStatusBanner('');

    const target = disconnectTarget;
    try {
      await connectedServicesService.disconnectIntegration(target.provider);
      setDisconnectTarget(null);
      await loadIntegrations({ silent: true });
      setStatusBanner(`${target.name} disconnected.`);
    } catch (err) {
      setDisconnectTarget(null);
      setActionError({
        status: err?.status ?? 0,
        code: err?.code || 'INTEGRATION_DISCONNECT_FAILED',
        title: err?.title || `Unable to disconnect ${target.name}`,
        message:
          err?.message ||
          'The backend could not revoke this connection. Please try again shortly.',
        requestId: err?.requestId || null,
      });
    } finally {
      setIsDisconnecting(false);
    }
  }, [disconnectTarget, isDisconnecting, loadIntegrations]);

  const copyFeedUrl = useCallback(async (service) => {
    if (!service?.feedUrl || typeof navigator === 'undefined' || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(service.feedUrl);
      setCopiedProvider(service.provider);
      window.setTimeout(() => {
        setCopiedProvider((prev) => (prev === service.provider ? null : prev));
      }, 2500);
    } catch {
      setActionError({
        title: 'Clipboard unavailable',
        message: 'Could not copy the feed URL automatically. Select and copy it manually.',
      });
    }
  }, []);

  return {
    connectedServices,
    availableServices,
    totalConnected: connectedServices.length,
    isLoading,
    loadError,
    connectingProvider,
    disconnectTarget,
    isDisconnecting,
    statusBanner,
    actionError,
    copiedProvider,
    connectService,
    requestDisconnect,
    cancelDisconnect,
    confirmDisconnect,
    copyFeedUrl,
    reloadIntegrations: () => loadIntegrations({ silent: false }),
  };
}
