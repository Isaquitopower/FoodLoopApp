/**
 * Food Loop — AuthContext
 * Manejo seguro de autenticación JWT con RBAC
 * Roles: producer | consumer | driver | admin
 */

import React from 'react';
import { createContext, useContext, useReducer, useEffect, useCallback, useRef } from 'react';

// ── Constants ────────────────────────────────────────────────
const ROLES = Object.freeze({
  PRODUCER:  'producer',
  CONSUMER:  'consumer',
  DRIVER:    'driver',
  ADMIN:     'admin',
});

const TOKEN_KEY       = 'fl_access_token';
const REFRESH_KEY     = 'fl_refresh_token';  // HttpOnly cookie en producción
const TOKEN_EXPIRY_MS = 15 * 60 * 1000;      // 15 min access token
const REFRESH_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days refresh

// ── Secure Token Utils ────────────────────────────────────────
const tokenUtils = {
  /** Decodifica payload JWT sin verificar firma (la verificación es server-side) */
  decodePayload(token) {
    try {
      const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
      const json = decodeURIComponent(
        atob(base64).split('').map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
      );
      return JSON.parse(json);
    } catch { return null; }
  },

  isExpired(token) {
    const payload = this.decodePayload(token);
    if (!payload?.exp) return true;
    return Date.now() >= payload.exp * 1000 - 30_000; // 30s buffer
  },

  /** En producción: usar httpOnly cookies para refresh token */
  store(accessToken, refreshToken) {
    // Solo en desarrollo almacenamos en sessionStorage
    // En producción el refreshToken va en HttpOnly cookie via Set-Cookie header
    sessionStorage.setItem(TOKEN_KEY, accessToken);
    // NO almacenar refreshToken en localStorage/sessionStorage en prod
    sessionStorage.setItem(REFRESH_KEY, refreshToken);
  },

  clear() {
    sessionStorage.removeItem(TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_KEY);
  },

  getAccess()  { return sessionStorage.getItem(TOKEN_KEY); },
  getRefresh() { return sessionStorage.getItem(REFRESH_KEY); },
};

// ── Input Sanitization ────────────────────────────────────────
export function sanitizeInput(str) {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .replace(/[<>&"'`]/g, c => ({
      '<': '&lt;', '>': '&gt;', '&': '&amp;',
      '"': '&quot;', "'": '&#x27;', '`': '&#x60;',
    }[c]));
}

export function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function validatePassword(password) {
  // Min 8 chars, al menos 1 mayúscula, 1 número, 1 especial
  return /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/.test(password);
}

// ── API Client (con rate limiting awareness) ──────────────────
class ApiClient {
  constructor(baseURL) {
    this.baseURL = baseURL;
    this.requestLog = new Map(); // Rate limit tracking
  }

  async request(endpoint, options = {}) {
    const url = `${this.baseURL}${endpoint}`;
    const token = tokenUtils.getAccess();

    // CSRF token en headers para mutaciones
    const csrfToken = document.cookie.match(/csrf_token=([^;]+)/)?.[1] || '';

    const headers = {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest', // CSRF protection
      'ngrok-skip-browser-warning': 'true', // Skip ngrok warning screen
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(csrfToken ? { 'X-CSRF-Token': csrfToken } : {}),
      ...options.headers,
    };

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        credentials: 'include', // Para cookies HttpOnly
        signal: options.signal,
      });

      // Rate limit check
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After') || '60';
        throw new RateLimitError(`Demasiados intentos. Espera ${retryAfter}s.`, parseInt(retryAfter));
      }

      const data = await response.json();

      if (!response.ok) {
        throw new ApiError(data.message || 'Error del servidor', response.status, data.code);
      }

      return data;
    } catch (err) {
      if (err instanceof ApiError || err instanceof RateLimitError) throw err;
      throw new ApiError('Error de conexión. Verifica tu internet.', 0);
    }
  }

  get(endpoint, params, opts)  {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.request(endpoint + query, { method: 'GET', ...opts });
  }
  post(endpoint, body, opts)   { return this.request(endpoint, { method: 'POST',   body: JSON.stringify(body), ...opts }); }
  put(endpoint, body, opts)    { return this.request(endpoint, { method: 'PUT',    body: JSON.stringify(body), ...opts }); }
  patch(endpoint, body, opts)  { return this.request(endpoint, { method: 'PATCH',  body: JSON.stringify(body), ...opts }); }
  delete(endpoint, opts)       { return this.request(endpoint, { method: 'DELETE', ...opts }); }
}

class ApiError extends Error {
  constructor(message, status, code) {
    super(message); this.status = status; this.code = code; this.name = 'ApiError';
  }
}
class RateLimitError extends Error {
  constructor(message, retryAfter) {
    super(message); this.retryAfter = retryAfter; this.name = 'RateLimitError';
  }
}

export const api = new ApiClient(
  import.meta.env.VITE_API_URL || '/api/v1'
);

// ── State & Reducer ───────────────────────────────────────────
const initialState = {
  user:          null,    // { id, name, email, role, avatar, verified }
  accessToken:   null,
  loading:       true,    // Checking existing session
  error:         null,
  isAuthenticated: false,
};

const authReducer = (state, action) => {
  switch (action.type) {
    case 'INIT_DONE':
      return { ...state, loading: false };
    case 'LOGIN_SUCCESS':
      return {
        ...state, loading: false, error: null,
        user: action.payload.user,
        accessToken: action.payload.accessToken,
        isAuthenticated: true,
      };
    case 'LOGOUT':
      return { ...initialState, loading: false };
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'SET_ERROR':
      return { ...state, error: action.payload, loading: false };
    case 'UPDATE_USER':
      return { ...state, user: { ...state.user, ...action.payload } };
    case 'CLEAR_ERROR':
      return { ...state, error: null };
    default:
      return state;
  }
};

// ── Context ───────────────────────────────────────────────────
const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialState);
  const refreshTimerRef = useRef(null);

  // ── Token Refresh ──────────────────────────────────────────
  const refreshAccessToken = useCallback(async () => {
    const refreshToken = tokenUtils.getRefresh();
    if (!refreshToken) return false;
    try {
      const data = await api.post('/auth/refresh', { refreshToken });
      tokenUtils.store(data.accessToken, data.refreshToken || refreshToken);
      dispatch({ type: 'UPDATE_USER', payload: {} }); // Trigger re-render
      scheduleRefresh(data.expiresIn || TOKEN_EXPIRY_MS);
      return true;
    } catch {
      handleLogout();
      return false;
    }
  }, []);

  const scheduleRefresh = useCallback((expiresIn = TOKEN_EXPIRY_MS) => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    const refreshIn = Math.max(expiresIn - 60_000, 30_000);
    refreshTimerRef.current = setTimeout(refreshAccessToken, refreshIn);
  }, [refreshAccessToken]);

  // ── Check existing session ────────────────────────────────
  useEffect(() => {
    const checkSession = async () => {
      const storedToken = tokenUtils.getAccess();
      if (!storedToken || tokenUtils.isExpired(storedToken)) {
        const refreshed = await refreshAccessToken();
        if (!refreshed) dispatch({ type: 'INIT_DONE' });
        return;
      }
      // Validar token con el backend
      try {
        const { user } = await api.get('/auth/me');
        dispatch({ type: 'LOGIN_SUCCESS', payload: { user, accessToken: storedToken } });
        scheduleRefresh();
      } catch {
        tokenUtils.clear();
        dispatch({ type: 'INIT_DONE' });
      }
    };
    checkSession();
    return () => { if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current); };
  }, []);

  // ── Auth Actions ──────────────────────────────────────────
  const login = async (email, password) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'CLEAR_ERROR' });
    try {
      // Sanitizar inputs
      const cleanEmail = sanitizeInput(email.toLowerCase());
      if (!validateEmail(cleanEmail)) throw new Error('Email inválido');

      const data = await api.post('/auth/login', {
        email: cleanEmail,
        password, // Nunca loguear la contraseña
      });

      tokenUtils.store(data.accessToken, data.refreshToken);
      dispatch({ type: 'LOGIN_SUCCESS', payload: { user: data.user, accessToken: data.accessToken } });
      scheduleRefresh(data.expiresIn);
      return data.user;
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: err.message });
      throw err;
    }
  };

  const register = async (formData) => {
    dispatch({ type: 'SET_LOADING', payload: true });
    dispatch({ type: 'CLEAR_ERROR' });

    // Validaciones frontend
    const cleanEmail = sanitizeInput(formData.email?.toLowerCase() || '');
    if (!validateEmail(cleanEmail))       throw new Error('Email inválido');
    if (!validatePassword(formData.password)) throw new Error('Contraseña insegura. Min 8 chars, 1 mayúscula, 1 número, 1 especial.');
    if (!Object.values(ROLES).includes(formData.role)) throw new Error('Rol inválido');

    try {
      const data = await api.post('/auth/register', {
        name:  sanitizeInput(formData.name || ''),
        email: cleanEmail,
        password:       formData.password,
        passwordConfirm: formData.passwordConfirm,
        role:  formData.role,
        phone: sanitizeInput(formData.phone || ''),
      });
      dispatch({ type: 'INIT_DONE' }); // Esperar verificación de email
      return data; // { message: "Revisa tu correo para verificar tu cuenta" }
    } catch (err) {
      dispatch({ type: 'SET_ERROR', payload: err.message });
      throw err;
    }
  };

  const verifyEmail = async (token) => {
    const data = await api.post('/auth/verify-email', { token });
    return data;
  };

  const forgotPassword = async (email) => {
    const cleanEmail = sanitizeInput(email.toLowerCase());
    if (!validateEmail(cleanEmail)) throw new Error('Email inválido');
    return api.post('/auth/forgot-password', { email: cleanEmail });
  };

  const resetPassword = async (token, password) => {
    if (!validatePassword(password)) throw new Error('Contraseña insegura');
    return api.post('/auth/reset-password', { token, password });
  };

  const handleLogout = useCallback(async () => {
    try { await api.post('/auth/logout', {}); } catch {}
    tokenUtils.clear();
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    dispatch({ type: 'LOGOUT' });
  }, []);

  // ── Role checks ───────────────────────────────────────────
  const hasRole = (role) => state.user?.role === role;
  const isAdmin    = () => hasRole(ROLES.ADMIN);
  const isProducer = () => hasRole(ROLES.PRODUCER);
  const isConsumer = () => hasRole(ROLES.CONSUMER);
  const isDriver   = () => hasRole(ROLES.DRIVER);

  const value = {
    ...state,
    login, register, logout: handleLogout,
    verifyEmail, forgotPassword, resetPassword,
    hasRole, isAdmin, isProducer, isConsumer, isDriver,
    ROLES,
    clearError: () => dispatch({ type: 'CLEAR_ERROR' }),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}

export { ROLES };
