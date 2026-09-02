/**
 * AppContext.jsx — authentication + session state for the whole app.
 *
 * Screens never touch SecureStore or the auth service directly; they consume
 * this context. A global 401 handler (wired here) signs the inspector out
 * automatically wherever a token expires.
 */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import * as authService from "../services/auth";
import { validateBaseUrlConfig, isDemoApi } from "../services/api";

const AppContext = createContext(null);

export function AppProvider({ children }) {
  const [booting, setBooting] = useState(true);      // cold-start restore in flight
  const [user, setUser] = useState(null);
  const [configCheck, setConfigCheck] = useState(null); // API_BASE_URL sanity check

  useEffect(() => {
    let cancelled = false;

    // Wire the global "token expired" handler BEFORE any request can fire.
    authService.registerUnauthorizedHandler(() => {
      setUser(null);
    });

    (async () => {
      setConfigCheck(validateBaseUrlConfig());
      const restored = await authService.restoreSession();
      if (cancelled) return;
      setUser(restored);
      setBooting(false);
    })();

    return () => { cancelled = true; };
  }, []);

  const login = useCallback(async (username, password) => {
    const session = await authService.login(username, password);
    if (!session || !session.user) throw new Error("Login did not return a user.");
    setUser(session.user);
    return session.user;
  }, []);

  const logout = useCallback(async () => {
    await authService.logout();
    setUser(null);
  }, []);

  const value = useMemo(() => ({
    booting,
    user,
    isAuthenticated: Boolean(user),
    isDemo: isDemoApi(),
    configCheck,
    login,
    logout,
  }), [booting, user, configCheck, login, logout]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside <AppProvider>");
  return ctx;
}
