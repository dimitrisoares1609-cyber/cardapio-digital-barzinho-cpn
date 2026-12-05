import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { load, remove, save } from '../../lib/storage.js';

// A gestão tem login próprio, separado do painel: o computador do bar continua com o painel
// aberto e quem usa o painel não vê o caixa do dono.
const KEY = 'barzinho:gestao-sessao';
const GestaoContext = createContext(null);

function expiresAt(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000;
  } catch {
    return 0;
  }
}

function initial() {
  const s = load(KEY, null);
  return s?.token && expiresAt(s.token) > Date.now() ? s : null;
}

export function GestaoProvider({ children }) {
  const [session, setSession] = useState(initial);

  const signIn = useCallback((token, admin) => {
    const next = { token, admin };
    save(KEY, next);
    setSession(next);
  }, []);

  const signOut = useCallback(() => {
    remove(KEY);
    setSession(null);
  }, []);

  useEffect(() => {
    if (!session) return undefined;
    const ms = expiresAt(session.token) - Date.now();
    const timer = setTimeout(signOut, Math.max(0, Math.min(ms, 2 ** 31 - 1)));
    return () => clearTimeout(timer);
  }, [session, signOut]);

  const value = useMemo(() => ({ token: session?.token ?? null, admin: session?.admin ?? null, signIn, signOut }), [session, signIn, signOut]);
  return <GestaoContext.Provider value={value}>{children}</GestaoContext.Provider>;
}

export function useGestao() {
  const ctx = useContext(GestaoContext);
  if (!ctx) throw new Error('useGestao precisa estar dentro de <GestaoProvider>');
  return ctx;
}
