import { useEffect, useMemo, useRef, useState } from "react";
import type { AuthContextValue } from "./auth-context";
import { AuthContext } from "./auth-context";
import { hasSupabase, supabase } from "./supabase";
import {
  mergeGuestDataIntoUser,
  scheduleSync,
  subscribeRealtime,
  teardownRealtime,
} from "./sync";
import type { SyncStatus } from "./types";

export function AuthProvider({ children }: { children: React.ReactNode }): JSX.Element {
  const [user, setUser] = useState<AuthContextValue["user"]>(null);
  const [session, setSession] = useState<AuthContextValue["session"]>(null);
  const [status, setStatus] = useState<SyncStatus>("local");
  const [error, setError] = useState<string | null>(null);
  const mergeDone = useRef(false);

  useEffect(() => {
    if (!hasSupabase() || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
    });
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setUser(nextSession?.user ?? null);
      if (nextSession?.user && !mergeDone.current) {
        mergeDone.current = true;
        void (async () => {
          setStatus("syncing");
          await mergeGuestDataIntoUser(ctxRef.current);
          subscribeRealtime(ctxRef.current, setStatus);
          setStatus("synced");
        })();
      }
      if (!nextSession) {
        teardownRealtime();
        setStatus("local");
      }
    });
    return () => {
      subscription.unsubscribe();
      teardownRealtime();
    };
  }, []);

  const ctxRef = useRef<AuthContextValue>(null as unknown as AuthContextValue);
  const ctx = useMemo<AuthContextValue>(() => {
    return {
      user,
      session,
      status,
      error,
      signIn: async (email, password) => {
        if (!supabase) return "Supabase is not connected";
        setError(null);
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) return err.message;
        return null;
      },
      signUp: async (email, password) => {
        if (!supabase) return "Supabase is not connected";
        setError(null);
        const { error: err } = await supabase.auth.signUp({ email, password });
        if (err) return err.message;
        return null;
      },
      signOut: async () => {
        if (!supabase) return;
        await supabase.auth.signOut();
        setUser(null);
        setSession(null);
      },
      setError,
    };
  }, [user, session, status, error]);

  ctxRef.current = ctx;

  const syncCtx = useMemo<AuthContextValue>(
    () => ({
      ...ctx,
      signIn: async (email, password) => {
        const err = await ctx.signIn(email, password);
        if (!err) scheduleSync(setStatus, ctxRef.current);
        return err;
      },
      signUp: async (email, password) => ctx.signUp(email, password),
    }),
    [ctx],
  );

  return <AuthContext.Provider value={syncCtx}>{children}</AuthContext.Provider>;
}
