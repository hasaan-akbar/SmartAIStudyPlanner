import { useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../../features/auth/services/authService';
import { AUTH_SESSION_EXPIRED_EVENT } from '../../features/auth/services/sessionGuard';
import { authStorage } from '../../services/storage/authStorage';
import { AuthContext } from './authContext';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const token = authStorage.getAccessToken();
    return token ? authStorage.getUserMeta() : null;
  });
  const [accessToken, setAccessToken] = useState(() => authStorage.getAccessToken());

  const clearSession = useCallback(() => {
    authStorage.clearAll();
    setAccessToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const handleSessionExpired = () => {
      clearSession();
    };
    window.addEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(AUTH_SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [clearSession]);

  const setSession = useCallback(
    ({ user: nextUser, accessToken: nextToken, rememberMe = false }) => {
      authStorage.setAccessToken(nextToken);
      authStorage.setRememberPreference(rememberMe);
      authStorage.saveUserMeta(nextUser, rememberMe);
      setAccessToken(nextToken ?? null);
      setUser(nextUser ?? null);
    },
    []
  );

  const login = useCallback(
    async ({ email, password, rememberMe = false }) => {
      const result = await authService.login({ email, password, rememberMe });
      setSession({
        user: result.user,
        accessToken: result.accessToken,
        rememberMe,
      });
      return result.user;
    },
    [setSession]
  );

  const register = useCallback(async ({ fullName, email, password, acceptedTerms }) => {
    return authService.register({ fullName, email, password, acceptedTerms });
  }, []);

  const updateUser = useCallback((partialUser) => {
    setUser((prev) => {
      if (!prev) return prev;
      const nextUser = { ...prev, ...partialUser };
      authStorage.saveUserMeta(nextUser, authStorage.getRememberPreference());
      return nextUser;
    });
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    authStorage.clearAll();
    setAccessToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      accessToken,
      isAuthenticated: Boolean(user && accessToken),
      role: user?.role ? String(user.role).toUpperCase() : null,
      register,
      login,
      logout,
      clearSession,
      setSession,
      updateUser,
    }),
    [user, accessToken, register, login, logout, clearSession, setSession, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
