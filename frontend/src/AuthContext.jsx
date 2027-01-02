import { useEffect, useState } from "react";
import { api } from "./api";
import { AuthContext } from "./auth-context";
import { clearDrafts } from "./drafts";

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const loading = !!token && !user;

  // Ignore stale checks if the visitor signs in while a saved session loads.
  useEffect(() => {
    if (!loading) return;
    let active = true;
    queueMicrotask(async () => {
      if (!active) return;
      try {
        const profile = await api("/api/auth/me", { token });
        if (active) setUser(profile);
      } catch (error) {
        if (active && (error.status === 401 || error.status === 403)) logout();
        else if (active) {
          // A temporary outage must not erase the tab's interview drafts.
          localStorage.removeItem("token");
          setToken(null);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [loading, token]);

  async function login(email, password) {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    localStorage.setItem("token", data.access_token);
    setToken(data.access_token);
    setUser(data.user);
  }

  async function register(fullName, email, password) {
    await api("/api/auth/register", {
      method: "POST",
      body: { full_name: fullName, email, password },
    });
    await login(email, password);
  }

  function logout() {
    clearDrafts();
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{ token, user, loading, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}
