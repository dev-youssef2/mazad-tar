import type { AppSupabaseClient } from "@/lib/supabase/types";

export type SignUpInput = {
  email: string;
  password: string;
  fullName: string;
};

export type AuthResult =
  | { ok: true; message?: string }
  | { ok: false; message: string };

function mapAuthError(message: string, locale: "ar" | "en" = "ar"): string {
  const m = message.toLowerCase();
  if (m.includes("invalid login") || m.includes("invalid credentials")) {
    return locale === "ar"
      ? "البريد أو كلمة المرور غير صحيحة."
      : "Invalid email or password.";
  }
  if (m.includes("already registered") || m.includes("user already")) {
    return locale === "ar"
      ? "هذا البريد مسجّل مسبقًا."
      : "Email already registered.";
  }
  if (m.includes("password")) {
    return locale === "ar"
      ? "كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل."
      : "Weak password. Use at least 6 characters.";
  }
  if (m.includes("rate") || m.includes("security")) {
    return locale === "ar"
      ? "محاولات كثيرة. حاول لاحقًا."
      : "Too many attempts. Try later.";
  }
  return locale === "ar"
    ? message || "حدث خطأ."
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
    if (error) return { ok: false, message: mapAuthError(error.message, locale) };
    if (data.user && !data.session) {
      return {
        ok: true,
        message:
          locale === "ar"
            ? "تم إنشاء الحساب. راجع بريدك إن لزم التفعيل."
            : "Account created. Check email if confirmation is required.",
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
    if (error) return { ok: false, message: mapAuthError(error.message, locale) };
    return { ok: true };
  },

  async signOut(client: AppSupabaseClient): Promise<AuthResult> {
    const { error } = await client.auth.signOut();
    if (error) return { ok: false, message: error.message };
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
    if (error) return { ok: false, message: mapAuthError(error.message, locale) };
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
    if (error) return { ok: false, message: mapAuthError(error.message, locale) };
    return {
      ok: true,
      message:
        locale === "ar" ? "تم تحديث كلمة المرور." : "Password updated.",
    };
  },

  async getSession(client: AppSupabaseClient) {
    const { data, error } = await client.auth.getSession();
    if (error) throw error;
    return data.session;
  },

  async getUser(client: AppSupabaseClient) {
    const { data, error } = await client.auth.getUser();
    if (error) throw error;
    return data.user;
  },
};
