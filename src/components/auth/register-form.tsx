"use client";

import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale } from "@/i18n/context";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AuthMessage } from "@/components/auth/auth-message";

const REGISTRATION_MESSAGE =
  "المنصة حاليًا في المرحلة التجريبية، وستتاح خدمة إنشاء الحسابات الجديدة قريبًا.";

export function RegisterForm() {
  const { dict } = useLocale();
  const searchParams = useSearchParams();
  const rawNextPath = searchParams.get("next");
  const nextPath =
    rawNextPath?.startsWith("/") && !rawNextPath.startsWith("//")
      ? rawNextPath
      : "/";
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitted, setSubmitted] = useState(false);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSubmitted(true);
  }

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-md space-y-4">
      <AuthMessage type={submitted ? "success" : "info"}>
        {REGISTRATION_MESSAGE}
      </AuthMessage>
      <div className="space-y-2">
        <Label htmlFor="fullName">{dict.auth.fullName}</Label>
        <Input
          id="fullName"
          required
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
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
          onChange={(event) => setEmail(event.target.value)}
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
          onChange={(event) => setPassword(event.target.value)}
        />
        <p className="text-xs text-muted-foreground">
          {dict.auth.passwordHint}
        </p>
      </div>
      <Button type="submit" className="w-full">
        إرسال طلب التسجيل
      </Button>
      <p className="text-center text-sm text-muted-foreground">
        {dict.auth.hasAccount}{" "}
        <Link
          href={
            nextPath === "/"
              ? "/login"
              : `/login?next=${encodeURIComponent(nextPath)}`
          }
          className="font-bold text-primary hover:underline"
        >
          {dict.auth.loginLink}
        </Link>
      </p>
    </form>
  );
}
