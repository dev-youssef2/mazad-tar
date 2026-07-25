import { createBrowserClient } from "@supabase/ssr";
import { assertSupabaseConfigured, supabaseEnv } from "./env";

export function createClient() {
  assertSupabaseConfigured();
  return createBrowserClient(supabaseEnv.url, supabaseEnv.anonKey);
}

/** Soft client for optional UI — returns null if env missing. */
export function createClientOptional() {
  if (!supabaseEnv.url || !supabaseEnv.anonKey) return null;
  return createBrowserClient(supabaseEnv.url, supabaseEnv.anonKey);
}
