import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  ADMIN_AUTH_EXPIRED_EVENT,
  clearAdminSession,
  getAdminToken,
  getAdminUser,
  setAdminSession
} from '../utils/adminAuthStorage';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [token, setToken] = useState(() => getAdminToken());
  const [adminUser, setAdminUser] = useState(() => getAdminUser());
  const [isLoading, setIsLoading] = useState(() => Boolean(getAdminToken()));

  const clearLocalAuthState = useCallback(() => {
    clearAdminSession();
    setToken(null);
    setAdminUser(null);
  }, []);

  // Verify stored session token against backend on initial mount
  useEffect(() => {
    let isMounted = true;
    const currentToken = getAdminToken();
    if (!currentToken) {
      clearLocalAuthState();
      setIsLoading(false);
      return;
    }

    async function verifySession() {
      try {
        const res = await fetch('/api/admin/verify', {
          headers: { Authorization: `Bearer ${currentToken}` },
          cache: 'no-store'
        });
        if (!res.ok) {
          if (isMounted) clearLocalAuthState();
          return;
        }
        const data = await res.json().catch(() => ({}));
        if (!data?.success && isMounted) {
          clearLocalAuthState();
        }
      } catch {
        // Keep current session on transient network error; API calls enforce server auth
      } finally {
        if (isMounted) setIsLoading(false);
      }
    }

    verifySession();
    return () => {
      isMounted = false;
    };
  }, [clearLocalAuthState]);

  // Listen for 401/403 session expiration events from API calls
  useEffect(() => {
    const handleExpired = () => {
      clearLocalAuthState();
    };
    window.addEventListener(ADMIN_AUTH_EXPIRED_EVENT, handleExpired);
    return () => window.removeEventListener(ADMIN_AUTH_EXPIRED_EVENT, handleExpired);
  }, [clearLocalAuthState]);

  const persistAuth = (newToken, newUser) => {
    setAdminSession(newToken, newUser);
    setToken(newToken);
    setAdminUser(newUser);
  };

  const login = async (identifier, password) => {
    const trimmedId = (identifier || '').trim();
    const cleanPassword = (password || '').trim();

    if (!trimmedId || !cleanPassword) {
      return { success: false, error: 'Please enter both username/email and password.' };
    }

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      // Connect to real backend login endpoint
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          username: trimmedId,
          password: cleanPassword
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      const data = await response.json().catch(() => ({}));

      if (response.ok && data.success && data.token) {
        persistAuth(data.token, data.admin);
        return { success: true };
      }

      if (response.status === 401) {
        return {
          success: false,
          error: data.message || 'Invalid username or password. Please verify credentials.'
        };
      }

      if (response.status === 429) {
        return {
          success: false,
          error: data.message || 'Too many attempts. Please try again shortly.'
        };
      }

      return {
        success: false,
        error: data.message || `Login request failed (Status ${response.status}). Please try again.`
      };
    } catch (err) {
      if (err.name === 'AbortError') {
        return {
          success: false,
          error: 'Connection timed out. The server is waking up, please try again.'
        };
      }
      return {
        success: false,
        error: 'Unable to connect to authentication server. Please verify your internet or try again in a moment.'
      };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
    } catch {}

    clearLocalAuthState();
  };

  return (
    <AdminAuthContext.Provider
      value={{
        token,
        adminUser,
        isAuthenticated: Boolean(token),
        isLoading,
        login,
        logout
      }}
    >
      {children}
    </AdminAuthContext.Provider>
  );
}

export function useAdminAuth() {
  const context = useContext(AdminAuthContext);
  if (!context) {
    throw new Error('useAdminAuth must be used within an AdminAuthProvider');
  }
  return context;
}
