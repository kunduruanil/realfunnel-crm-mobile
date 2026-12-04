/**
 * Login session: the bearer token, the signed-in rep and the server address.
 * Saved on the phone so the rep stays logged in after closing the app.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { DEFAULT_API_URL, api, setBaseUrl, setToken, setUnauthorizedHandler } from './api';
import { getItem, removeItem, setItem } from './storage';
import type { User } from './types';

const TOKEN_KEY = 'rf_token';
const URL_KEY = 'rf_api_url';

interface AuthState {
  ready: boolean;
  user: User | null;
  apiUrl: string;
  saveApiUrl: (url: string) => Promise<void>;
  signIn: (token: string, user: User) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
  setUser: (user: User) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [apiUrl, setApiUrl] = useState(DEFAULT_API_URL);

  const signOut = useCallback(async () => {
    setToken(null);
    setUser(null);
    await removeItem(TOKEN_KEY);
  }, []);

  // On start: restore the server address and token, then load the rep.
  useEffect(() => {
    (async () => {
      const url = (await getItem(URL_KEY)) || DEFAULT_API_URL;
      setBaseUrl(url);
      setApiUrl(url);
      const token = await getItem(TOKEN_KEY);
      if (token) {
        setToken(token);
        try {
          setUser(await api<User>('/auth/me'));
        } catch {
          await signOut();
        }
      }
      setReady(true);
    })();
  }, [signOut]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      void signOut();
    });
    return () => setUnauthorizedHandler(null);
  }, [signOut]);

  const value = useMemo<AuthState>(
    () => ({
      ready,
      user,
      apiUrl,
      async saveApiUrl(url: string) {
        const clean = url.trim().replace(/\/+$/, '');
        setBaseUrl(clean);
        setApiUrl(clean);
        await setItem(URL_KEY, clean);
      },
      async signIn(token: string, u: User) {
        setToken(token);
        await setItem(TOKEN_KEY, token);
        setUser(u);
      },
      signOut,
      async refreshUser() {
        try {
          const u = await api<User>('/auth/me');
          setUser(u);
          return u;
        } catch {
          return null;
        }
      },
      setUser,
    }),
    [ready, user, apiUrl, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
