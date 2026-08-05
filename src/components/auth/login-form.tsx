"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale } from "@/i18n/context";
import { createClientOptional } from "@/lib/supabase/client";
import { authService } from "@/services/auth-service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthMessage } from "@/components/auth/auth-message";
import { useAuth } from "@/components/providers/auth-provider";
import { PRESENTATION_ACCOUNT } from "@/lib/presentation-account";

function safeNextPath(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

function nextPathLabel(path: string) {
  if (path.startsWith("/dashboard/vehicles/new")) return "إضافة سيارتك";
  if (path.startsWith("/dashboard/vehicles")) return "سياراتك";
  if (path.startsWith("/dashboard")) return "سياراتي";
  if (path.startsWith("/auctions/")) return "المزاد";
  return "الصفحة التي طلبتها";
}

export function LoginForm() {
  const { dict, locale } = useLocale();
  const router = useRouter();
  const searchParams = useSearchParams();
  const { signInPresentation } = useAuth();
  const nextPath = safeNextPath(searchParams.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (email.trim().toLowerCase() === PRESENTATION_ACCOUNT.email) {
        const presentationResult = await signInPresentation(email, password);
        if (!presentationResult.ok) {
          setError(presentationResult.message ?? dict.auth.genericError);
          return;
        }
        router.push("/dashboard");
        router.refresh();
        return;
      }
      const client = createClientOptional();
      if (!client) {
        setError("البريد الإلكتروني أو كلمة المرور غير صحيحة.");
        return;
      }
      const result = await authService.signIn(client, email, password, locale);
      if (!result.ok) {
        setError(result.message);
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
      {nextPath !== "/" ? (
        <AuthMessage type="info">
          بعد الدخول بنكمل معك إلى {nextPathLabel(nextPath)}.
        </AuthMessage>
      ) : null}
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
        <div className="flex items-center justify-between gap-2">
          <Label htmlFor="password">{dict.auth.password}</Label>
          <Link
            href="/reset-password"
            className="text-xs font-semibold text-primary hover:underline"
          >
            {dict.auth.forgotPassword}
          </Link>
        </div>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          dir="ltr"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </div>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? dict.common.loading : dict.auth.loginSubmit}
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {dict.auth.noAccount}{" "}
        <Link href={nextPath === "/" ? "/register" : `/register?next=${encodeURIComponent(nextPath)}`} className="font-bold text-primary hover:underline">
          {dict.auth.registerLink}
        </Link>
      </p>
    </form>
  );
}
