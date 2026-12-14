const TOKEN_KEY = 'giftstudio_admin_token';
const USER_KEY = 'giftstudio_admin_user';
export const ADMIN_AUTH_EXPIRED_EVENT = 'giftstudio:admin-auth-expired';

function clearLegacyPersistentAuth() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    document.cookie = `${TOKEN_KEY}=; path=/; max-age=0; SameSite=Lax`;
  } catch {
    // Ignore storage access errors in restricted environments
  }
}

export function isJwtExpired(token) {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) return true;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

export function clearAdminSession() {
  try {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(USER_KEY);
  } catch {
    // Ignore storage access errors
  }
  clearLegacyPersistentAuth();
}

export function getAdminToken() {
  clearLegacyPersistentAuth();
  try {
    const token = sessionStorage.getItem(TOKEN_KEY);
    if (!token) return null;
    if (isJwtExpired(token)) {
      clearAdminSession();
      return null;
    }
    return token;
  } catch {
    return null;
  }
}

export function getAdminUser() {
  if (!getAdminToken()) return null;
  try {
    const saved = sessionStorage.getItem(USER_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

export function setAdminSession(token, user) {
  clearLegacyPersistentAuth();
  try {
    sessionStorage.setItem(TOKEN_KEY, token);
    sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage access errors
  }
}

export function notifyAdminAuthExpired() {
  clearAdminSession();
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(ADMIN_AUTH_EXPIRED_EVENT));
  }
}
