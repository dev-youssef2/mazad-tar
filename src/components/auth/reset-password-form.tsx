"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale } from "@/i18n/context";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { authService } from "@/services/auth-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthMessage } from "@/components/auth/auth-message";

export function ResetPasswordForm() {
  const { dict, locale } = useLocale();
  const [email, setEmail] = useState("");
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
      const redirectTo = `${window.location.origin}/update-password`;
      const result = await authService.resetPassword(
        client,
        email,
        redirectTo,
        locale,
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSuccess(result.message ?? dict.auth.resetSent);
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
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? dict.common.loading : dict.auth.resetSubmit}
      </Button>
      <p className="text-center text-sm">
        <Link href="/login" className="font-bold text-primary hover:underline">
          {dict.auth.backToLogin}
        </Link>
      </p>
    </form>
  );
}
