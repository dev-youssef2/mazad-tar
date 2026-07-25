function normalizeSupabaseUrl(raw: string): string {
  return raw
    .trim()
    .replace(/\/rest\/v1\/?$/i, "")
    .replace(/\/+$/, "");
}

export const supabaseEnv = {
  url: normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL ?? ""),
  /** Browser / RLS key (publishable or classic anon JWT) */
  anonKey: (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim(),
  /**
   * Server-only secret (service role). Never use in client components.
   * Prefer SUPABASE_SERVICE_ROLE_KEY; never prefix with NEXT_PUBLIC_.
   */
  serviceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim(),
} as const;

export function isSupabaseConfigured(): boolean {
  return Boolean(
    supabaseEnv.url &&
      supabaseEnv.anonKey &&
      !supabaseEnv.url.includes("YOUR_") &&
      supabaseEnv.anonKey.length > 10,
  );
}

export function hasServiceRole(): boolean {
  return Boolean(supabaseEnv.serviceRoleKey && supabaseEnv.serviceRoleKey.length > 10);
}

export function assertSupabaseConfigured(): void {
  if (!isSupabaseConfigured()) {
    throw new Error(
      "Supabase غير مُعدّ. أضف NEXT_PUBLIC_SUPABASE_URL و NEXT_PUBLIC_SUPABASE_ANON_KEY في .env.local",
    );
  }
}
