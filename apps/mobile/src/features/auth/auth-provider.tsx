import type { Session, SupabaseClient } from "@supabase/supabase-js";
import {
  createContext,
  type PropsWithChildren,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getErrorMessage } from "@/lib/errors";
import { getSupabaseClient } from "@/lib/supabase";

type AuthStatus = "loading" | "authenticated" | "unauthenticated" | "error";

interface AuthContextValue {
  session: Session | null;
  status: AuthStatus;
  initializationError: string | null;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [initializationError, setInitializationError] = useState<string | null>(
    null,
  );
  const clientRef = useRef<SupabaseClient | null>(null);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | undefined;

    void Promise.resolve()
      .then(() => {
        if (!isMounted) {
          return null;
        }

        const client = getSupabaseClient();
        clientRef.current = client;

        const authState = client.auth.onAuthStateChange(
          (_event, nextSession) => {
            if (!isMounted) {
              return;
            }

            setSession(nextSession);
            setStatus(nextSession ? "authenticated" : "unauthenticated");
            setInitializationError(null);
          },
        );

        unsubscribe = authState.data.subscription.unsubscribe;

        return client.auth.getSession();
      })
      .then((result) => {
        if (!isMounted || !result) {
          return;
        }

        if (result.error) {
          setInitializationError(
            getErrorMessage(
              result.error,
              "The saved session could not be loaded.",
            ),
          );
          setStatus("error");
          return;
        }

        setSession(result.data.session);
        setStatus(result.data.session ? "authenticated" : "unauthenticated");
      })
      .catch((error: unknown) => {
        if (!isMounted) {
          return;
        }

        setInitializationError(
          getErrorMessage(error, "Authentication could not be initialized."),
        );
        setStatus("error");
      });

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const client = clientRef.current;

    if (!client) {
      throw new Error("Authentication is not ready. Please try again.");
    }

    const { error } = await client.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      throw error;
    }

    const { data, error: sessionError } = await client.auth.getSession();

    if (sessionError) {
      throw sessionError;
    }

    if (!data.session) {
      throw new Error("Sign-in completed without an active session.");
    }
  }, []);

  const signOut = useCallback(async () => {
    const client = clientRef.current;

    if (!client) {
      throw new Error("Authentication is not ready. Please try again.");
    }

    const { error } = await client.auth.signOut({ scope: "local" });

    if (error) {
      throw error;
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      status,
      initializationError,
      signIn,
      signOut,
    }),
    [initializationError, session, signIn, signOut, status],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider.");
  }

  return context;
}
