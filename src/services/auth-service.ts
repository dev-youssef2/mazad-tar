import type { AppSupabaseClient } from "@/lib/supabase/types";
import { userFacingError } from "@/lib/errors/user-facing-error";

export type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
};

export type AuthResult =
  | { ok: true; message?: string }
  | { ok: false; message: string };

function mapAuthError(
  message: string,
  locale: "ar" | "en" = "ar",
  code?: string,
): string {
  const m = (message || "").toLowerCase();
  const c = (code || "").toLowerCase();

  if (
    c === "over_email_send_rate_limit" ||
    m.includes("email rate limit") ||
    m.includes("over_email_send_rate_limit")
  ) {
    return locale === "ar"
      ? "تم تجاوز حد إرسال البريد من Supabase. للتطوير: عطّل Confirm email من Authentication → Providers → Email، أو انتظر ساعة وحاول ببريد آخر."
      : "Supabase email send rate limit hit. For local dev: disable Confirm email under Authentication → Providers → Email, or wait and try another address.";
  }

  if (m.includes("invalid login") || m.includes("invalid credentials")) {
    return locale === "ar"
      ? "البريد أو كلمة المرور غير صحيحة."
      : "Invalid email or password.";
  }
  if (
    m.includes("already registered") ||
    m.includes("user already") ||
    c === "user_already_exists"
  ) {
    return locale === "ar"
      ? "هذا البريد مسجّل مسبقًا."
      : "Email already registered.";
  }
  if (m.includes("password should") || m.includes("weak password")) {
    return locale === "ar"
      ? "كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل."
      : "Weak password. Use at least 6 characters.";
  }
  if (c === "over_request_rate_limit" || m.includes("request rate limit")) {
    return locale === "ar"
      ? "طلبات كثيرة جدًا. انتظر دقيقة ثم حاول."
      : "Too many requests. Wait a minute and try again.";
  }
  if (m.includes("signup is disabled") || m.includes("signups not allowed")) {
    return locale === "ar"
      ? "التسجيل معطّل في إعدادات Supabase."
      : "Signups are disabled in Supabase settings.";
  }
  // Do not map bare "security" — matches unrelated messages incorrectly
  return locale === "ar"
    ? userFacingError(message, "تعذر إتمام طلبك الآن. حاول مرة ثانية.")
    : message || "Something went wrong.";
}

export const authService = {
  async signUp(
    client: AppSupabaseClient,
    input: SignUpInput,
    options?: { emailRedirectTo?: string; locale?: "ar" | "en" },
  ): Promise<AuthResult> {
    const locale = options?.locale ?? "ar";
    const { data, error } = await client.auth.signUp({
      email: input.email.trim(),
      password: input.password,
      options: {
        data: { full_name: input.fullName.trim() },
        emailRedirectTo: options?.emailRedirectTo,
      },
    });
    if (error) {
      return {
        ok: false,
        message: mapAuthError(error.message, locale, error.code),
      };
    }
    // Fake success when email already exists (identities empty) — be honest
    if (data.user && (data.user.identities?.length ?? 0) === 0) {
      return {
        ok: false,
        message:
          locale === "ar"
            ? "هذا البريد مسجّل مسبقًا. سجّل الدخول بدلًا من إنشاء حساب."
            : "This email is already registered. Sign in instead.",
      };
    }
    if (data.user && !data.session) {
      return {
        ok: true,
        message:
          locale === "ar"
            ? "تم إنشاء الحساب. إن كان تأكيد البريد مفعّلًا، راجع صندوق الوارد."
            : "Account created. If email confirmation is on, check your inbox.",
      };
    }
    return { ok: true };
  },

  async signIn(
    client: AppSupabaseClient,
    email: string,
    password: string,
    locale: "ar" | "en" = "ar",
  ): Promise<AuthResult> {
    const { error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      return {
        ok: false,
        message: mapAuthError(error.message, locale, error.code),
      };
    }
    return { ok: true };
  },

  async signOut(client: AppSupabaseClient): Promise<AuthResult> {
    const { error } = await client.auth.signOut();
    if (error) return { ok: false, message: userFacingError(error, "تعذر تسجيل الخروج الآن. حاول مرة ثانية.") };
    return { ok: true };
  },

  async resetPassword(
    client: AppSupabaseClient,
    email: string,
    redirectTo: string,
    locale: "ar" | "en" = "ar",
  ): Promise<AuthResult> {
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo,
    });
    if (error) {
      return {
        ok: false,
        message: mapAuthError(error.message, locale, error.code),
      };
    }
    return {
      ok: true,
      message:
        locale === "ar"
          ? "إن وُجد الحساب، ستصلك رسالة لإعادة التعيين."
          : "If the account exists, a reset email was sent.",
    };
  },

  async updatePassword(
    client: AppSupabaseClient,
    password: string,
    locale: "ar" | "en" = "ar",
  ): Promise<AuthResult> {
    const { error } = await client.auth.updateUser({ password });
    if (error) {
      return {
        ok: false,
        message: mapAuthError(error.message, locale, error.code),
      };
    }
    return {
      ok: true,
      message:
        locale === "ar" ? "تم تحديث كلمة المرور." : "Password updated.",
    };
  },

  async getSession(client: AppSupabaseClient) {
    const { data, error } = await client.auth.getSession();
    if (error) throw new Error(userFacingError(error, "تعذر التحقق من جلسة الدخول الآن."));
    return data.session;
  },

  async getUser(client: AppSupabaseClient) {
    const { data, error } = await client.auth.getUser();
    if (error) throw new Error(userFacingError(error, "تعذر تحميل بيانات الحساب الآن."));
    return data.user;
  },
};
