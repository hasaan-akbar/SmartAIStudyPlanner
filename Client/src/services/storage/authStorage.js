const SESSION_META_KEY = 'sasp_session_meta';
const REMEMBER_ME_KEY = 'sasp_remember_device';

let inMemoryAccessToken = null;

function getStorage(persistent) {
  try {
    return persistent ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

export const authStorage = {
  getAccessToken() {
    return inMemoryAccessToken;
  },

  setAccessToken(token) {
    inMemoryAccessToken = typeof token === 'string' && token.length > 0 ? token : null;
  },

  clearAccessToken() {
    inMemoryAccessToken = null;
  },

  setRememberPreference(rememberMe) {
    try {
      if (rememberMe) {
        window.localStorage.setItem(REMEMBER_ME_KEY, '1');
      } else {
        window.localStorage.removeItem(REMEMBER_ME_KEY);
      }
    } catch {
      // Ignore storage access errors in restricted browser contexts
    }
  },

  getRememberPreference() {
    try {
      return window.localStorage.getItem(REMEMBER_ME_KEY) === '1';
    } catch {
      return false;
    }
  },

  saveUserMeta(user, rememberMe = false) {
    if (!user) return;
    const safeUser = {
      id: user.id ?? null,
      name: user.name ?? '',
      email: user.email ?? '',
      role: user.role ?? 'STUDENT',
      emailVerified: Boolean(user.emailVerified ?? user.email_verified_at),
      onboardingCompleted: Boolean(
        user.onboardingCompleted ?? user.onboarding_completed_at ?? true
      ),
    };

    const primaryStorage = getStorage(rememberMe);
    const secondaryStorage = getStorage(!rememberMe);
    try {
      secondaryStorage?.removeItem(SESSION_META_KEY);
      primaryStorage?.setItem(SESSION_META_KEY, JSON.stringify(safeUser));
    } catch {
      // Ignore storage quota/security errors
    }
  },

  getUserMeta() {
    try {
      const raw =
        window.sessionStorage.getItem(SESSION_META_KEY) ||
        window.localStorage.getItem(SESSION_META_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },

  clearAll() {
    inMemoryAccessToken = null;
    try {
      window.sessionStorage.removeItem(SESSION_META_KEY);
      window.localStorage.removeItem(SESSION_META_KEY);
    } catch {
      // Ignore storage errors
    }
  },
};
