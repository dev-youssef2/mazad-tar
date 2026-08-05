"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { authService } from "@/services/auth-service";
import { profileRepository } from "@/repositories/profile-repository";
import type { Profile } from "@/types/database";
import {
  PRESENTATION_ACCOUNT,
  PRESENTATION_STORAGE_KEY,
} from "@/lib/presentation-account";

type AuthContextValue = {
  configured: boolean;
  loading: boolean;
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  isPresentationAccount: boolean;
  signInPresentation: (
    email: string,
    password: string,
  ) => Promise<{ ok: boolean; message?: string }>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const configured = isSupabaseConfigured();
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [isPresentationAccount, setIsPresentationAccount] = useState(false);

  const setPresentationUser = useCallback(() => {
    setSession(null);
    setUser({
      id: PRESENTATION_ACCOUNT.id,
      aud: "authenticated",
      role: "authenticated",
      email: PRESENTATION_ACCOUNT.email,
      app_metadata: {},
      user_metadata: { full_name: PRESENTATION_ACCOUNT.name },
      created_at: "2026-01-01T00:00:00.000Z",
    } as User);
    setProfile(null);
    setIsPresentationAccount(true);
  }, []);

  const loadProfile = useCallback(async (userId: string) => {
    const client = createClientOptional();
    if (!client) return;
    try {
      const p = await profileRepository.getById(client, userId);
      setProfile(p);
    } catch {
      setProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) await loadProfile(user.id);
  }, [loadProfile, user?.id]);

  useEffect(() => {
    if (window.localStorage.getItem(PRESENTATION_STORAGE_KEY) === "active") {
      setPresentationUser();
      setLoading(false);
      return;
    }
    if (!configured) {
      setLoading(false);
      return;
    }

    const client = createClientOptional();
    if (!client) {
      setLoading(false);
      return;
    }

    let mounted = true;

    client.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) {
        void loadProfile(data.session.user.id).finally(() => {
          if (mounted) setLoading(false);
        });
      } else {
        setLoading(false);
      }
    });

    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setUser(next?.user ?? null);
      if (next?.user) {
        void loadProfile(next.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [configured, loadProfile, setPresentationUser]);

  const signInPresentation = useCallback(
    async (email: string, password: string) => {
      try {
        const response = await fetch("/api/presentation-session", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ email, password }),
        });
        const result = (await response.json()) as { message?: string };
        if (!response.ok) return { ok: false, message: result.message };
        window.localStorage.setItem(PRESENTATION_STORAGE_KEY, "active");
        if (!window.localStorage.getItem("mazad-tar:watchlist:v1")) {
          window.localStorage.setItem(
            "mazad-tar:watchlist:v1",
            JSON.stringify(["demo-vehicle-001", "demo-vehicle-006", "demo-vehicle-007"]),
          );
        }
        if (!window.localStorage.getItem("mazad-tar:compare:v1")) {
          window.localStorage.setItem(
            "mazad-tar:compare:v1",
            JSON.stringify(["demo-vehicle-001", "demo-vehicle-006"]),
          );
        }
        setPresentationUser();
        return { ok: true };
      } catch {
        return {
          ok: false,
          message: "تعذر تسجيل الدخول الآن. حاول مرة أخرى.",
        };
      }
    },
    [setPresentationUser],
  );

  const signOut = useCallback(async () => {
    if (isPresentationAccount) {
      window.localStorage.removeItem(PRESENTATION_STORAGE_KEY);
      await fetch("/api/presentation-session", { method: "DELETE" }).catch(
        () => undefined,
      );
      setSession(null);
      setUser(null);
      setProfile(null);
      setIsPresentationAccount(false);
      return;
    }
    const client = createClientOptional();
    if (!client) return;
    await authService.signOut(client);
    setSession(null);
    setUser(null);
    setProfile(null);
  }, [isPresentationAccount]);

  const value = useMemo(
    () => ({
      configured,
      loading,
      session,
      user,
      profile,
      isPresentationAccount,
      signInPresentation,
      refreshProfile,
      signOut,
    }),
    [
      configured,
      loading,
      session,
      user,
      profile,
      isPresentationAccount,
      signInPresentation,
      refreshProfile,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
