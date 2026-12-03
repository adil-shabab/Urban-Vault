import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, setUnauthorizedHandler, tokenStore } from "../api/client";

const AuthContext = createContext(null);
const USER_KEY = "uv_user";

export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem(USER_KEY);
    return saved && tokenStore.get() ? JSON.parse(saved) : null;
  });

  const clearSession = useCallback(() => {
    tokenStore.clear();
    localStorage.removeItem(USER_KEY);
    queryClient.clear(); // never show one user's cached tickets to the next user
    setUser(null);
  }, [queryClient]);

  useEffect(() => setUnauthorizedHandler(clearSession), [clearSession]);

  const login = useCallback(
    async (username, password) => {
      const data = await api("/auth/login/", { method: "POST", body: { username, password } });
      queryClient.clear();
      tokenStore.set(data.token);
      localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      setUser(data.user);
      return data.user;
    },
    [queryClient],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout/", { method: "POST" });
    } catch {
      /* token may already be invalid - clear locally anyway */
    }
    clearSession();
  }, [clearSession]);

  const value = useMemo(() => ({ user, login, logout }), [user, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
