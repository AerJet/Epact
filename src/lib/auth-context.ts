import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext } from "react";
import type { SyncStatus } from "./types";

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  status: SyncStatus;
  error: string | null;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  setError: (e: string | null) => void;
}

export const AuthContext = createContext<AuthContextValue>({
  user: null,
  session: null,
  status: "local",
  error: null,
  signIn: async () => "Supabase is not connected",
  signUp: async () => "Supabase is not connected",
  signOut: async () => undefined,
  setError: () => undefined,
});

export function useAuth(): AuthContextValue {
  return useContext(AuthContext);
}
