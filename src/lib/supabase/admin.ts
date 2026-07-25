import { createClient } from "@supabase/supabase-js";
import {
  assertSupabaseConfigured,
  hasServiceRole,
  supabaseEnv,
} from "./env";

/**
 * Server-only Supabase client with service role (bypasses RLS).
 * Use only in trusted server routes / scripts — never import from client components.
 */
export function createAdminClient() {
  assertSupabaseConfigured();
  if (!hasServiceRole()) {
    throw new Error(
      "SUPABASE_SERVICE_ROLE_KEY غير موجود. أضفه في .env.local (بدون NEXT_PUBLIC_).",
    );
  }
  return createClient(supabaseEnv.url, supabaseEnv.serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
