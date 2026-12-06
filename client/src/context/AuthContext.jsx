import { useEffect, useState } from 'react';
import { AuthContext } from './auth-context';
import apiClient from '../services/api';

const TOKEN_KEY = 'token';
const USER_KEY = 'user';

function readStoredSession() {
  try {
    const token = localStorage.getItem(TOKEN_KEY);
    const rawUser = localStorage.getItem(USER_KEY);
    const user = rawUser ? JSON.parse(rawUser) : null;

    if (token && user && user.role) {
      return { token, user };
    }
  } catch {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  }

  return { token: null, user: null };
}

function persistSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}

function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}

export function AuthProvider({ children }) {
  const [initialSession] = useState(readStoredSession);
  const [token, setToken] = useState(initialSession.token);
  const [user, setUser] = useState(initialSession.user);
  const [isLoading, setIsLoading] = useState(Boolean(initialSession.token));

  useEffect(() => {
    let cancelled = false;

    async function initializeSession() {
      if (!initialSession.token) {
        setIsLoading(false);
        return;
      }

      try {
        const response = await apiClient.get('/auth/me');
        if (cancelled) return;

        const freshUser = response.data?.user;
        if (!freshUser || !freshUser.role) {
          clearSession();
          setToken(null);
          setUser(null);
          return;
        }

        localStorage.setItem(USER_KEY, JSON.stringify(freshUser));
        setUser(freshUser);
      } catch (error) {
        if (cancelled) return;

        const status = error?.response?.status;
        if (status === 401 || status === 404) {
          clearSession();
          setToken(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    initializeSession();

    return () => {
      cancelled = true;
    };
  }, [initialSession]);

  useEffect(() => {
    function handleUnauthorized() {
      setToken(null);
      setUser(null);
    }

    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, []);

  async function login(email, password) {
    const response = await apiClient.post('/auth/login', { email, password });
    const { token: receivedToken, user: receivedUser } = response.data;

    persistSession(receivedToken, receivedUser);
    setToken(receivedToken);
    setUser(receivedUser);

    return receivedUser;
  }

  async function register({ name, email, password }) {
    const response = await apiClient.post('/auth/register', {
      name,
      email,
      password,
    });
    const { token: receivedToken, user: receivedUser } = response.data;

    persistSession(receivedToken, receivedUser);
    setToken(receivedToken);
    setUser(receivedUser);

    return receivedUser;
  }

  function updateUser(nextUser) {
    if (!nextUser) return;
    localStorage.setItem(USER_KEY, JSON.stringify(nextUser));
    setUser(nextUser);
  }

  function logout() {
    clearSession();
    setToken(null);
    setUser(null);
  }

  const value = {
    user,
    token,
    isAuthenticated: Boolean(token && user),
    isLoading,
    login,
    register,
    updateUser,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
