"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/context";
import { createClientOptional } from "@/lib/supabase/client";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { authService } from "@/services/auth-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthMessage } from "@/components/auth/auth-message";

export function UpdatePasswordForm() {
  const { dict, locale } = useLocale();
  const router = useRouter();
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
      const result = await authService.updatePassword(client, password, locale);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSuccess(result.message ?? dict.auth.passwordUpdated);
      router.refresh();
      setTimeout(() => router.push("/login"), 1200);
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
        <Label htmlFor="password">{dict.auth.newPassword}</Label>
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
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? dict.common.loading : dict.auth.updatePasswordSubmit}
      </Button>
    </form>
  );
}
