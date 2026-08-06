import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { isSupabaseConfigured, supabaseEnv } from "./env";
import {
  PRESENTATION_COOKIE,
  isPresentationSession,
} from "@/lib/presentation-account";

function redirectToLogin(request: NextRequest, nextPath: string) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  url.searchParams.set("next", nextPath);
  return NextResponse.redirect(url);
}

function redirectHome(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}

/**
 * Refresh auth session + protect private shells:
 * - /dashboard/*  → must be logged in
 * - /admin/*      → must be logged in AND profiles.is_admin
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const path = request.nextUrl.pathname;
  const isAdminRoute = path === "/admin" || path.startsWith("/admin/");
  const isDashboardRoute =
    path === "/dashboard" || path.startsWith("/dashboard/");
  const hasPresentationSession = isPresentationSession(
    request.cookies.get(PRESENTATION_COOKIE)?.value,
  );

  if ((isDashboardRoute || isAdminRoute) && hasPresentationSession) {
    return supabaseResponse;
  }

  if (!isSupabaseConfigured()) {
    return supabaseResponse;
  }

  const supabase = createServerClient(
    supabaseEnv.url,
    supabaseEnv.anonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if ((isAdminRoute || isDashboardRoute) && !user) {
    return redirectToLogin(request, path);
  }

  if (isAdminRoute && user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("is_admin, status")
      .eq("id", user.id)
      .maybeSingle();

    const allowed =
      profile?.is_admin === true && profile?.status === "active";

    if (!allowed) {
      return redirectHome(request);
    }
  }

  return supabaseResponse;
}
