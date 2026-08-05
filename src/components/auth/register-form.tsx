"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "@/i18n/context";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { authService } from "@/services/auth-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthMessage } from "@/components/auth/auth-message";

export function RegisterForm() {
  const { dict, locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const rawNextPath = searchParams.get("next");
  const nextPath = rawNextPath?.startsWith("/") && !rawNextPath.startsWith("//") ? rawNextPath : "/";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  if (!isSupabaseConfigured()) {
    return <AuthMessage type="info">{dict.auth.notConfigured}</AuthMessage>;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const client = createClientOptional();
      if (!client) {
        setError(dict.auth.notConfigured);
        return;
      }
      const origin = window.location.origin;
      const result = await authService.signUp(
        client,
        { email, password, fullName },
        {
          emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
          locale,
        },
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.message) {
        // Email confirmation may be required — stay on page so user can read it
        setSuccess(result.message);
        return;
      }
      router.refresh();
      router.push(nextPath);
    } catch {
      setError(dict.auth.genericError);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4">
      {error ? <AuthMessage type="error">{error}</AuthMessage> : null}
      {success ? <AuthMessage type="success">{success}</AuthMessage> : null}
      <div className="space-y-2">
        <Label htmlFor="fullName">{dict.auth.fullName}</Label>
        <Input
          id="fullName"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">{dict.auth.email}</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          required
          dir="ltr"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="password">{dict.auth.password}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          required
          minLength={6}
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p className="text-xs text-muted-foreground">{dict.auth.passwordHint}</p>
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? dict.common.loading : dict.auth.registerSubmit}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {dict.auth.hasAccount}{" "}
        <Link href={nextPath === "/" ? "/login" : `/login?next=${encodeURIComponent(nextPath)}`} className="font-bold text-primary hover:underline">
          {dict.auth.loginLink}
        </Link>
      </p>
    </form>
  );
}
