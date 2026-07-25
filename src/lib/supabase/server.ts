import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { assertSupabaseConfigured, supabaseEnv } from "./env";

export async function createClient() {
  assertSupabaseConfigured();
  const cookieStore = await cookies();

  return createServerClient(supabaseEnv.url, supabaseEnv.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          /* Server Component — ignore if middleware will refresh */
        }
      },
    },
  });
}

export async function createClientOptional() {
  if (!supabaseEnv.url || !supabaseEnv.anonKey) return null;
  try {
    return await createClient();
  } catch {
    return null;
  }
}
