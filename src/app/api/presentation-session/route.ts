import { NextRequest, NextResponse } from "next/server";
import {
  PRESENTATION_ACCOUNT,
  PRESENTATION_COOKIE,
  PRESENTATION_COOKIE_VALUE,
  isPresentationSession,
} from "@/lib/presentation-account";

export async function GET(request: NextRequest) {
  return NextResponse.json({
    authenticated: isPresentationSession(
      request.cookies.get(PRESENTATION_COOKIE)?.value,
    ),
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    password?: string;
  } | null;
  const valid =
    body?.email?.trim().toLowerCase() === PRESENTATION_ACCOUNT.email &&
    body?.password === PRESENTATION_ACCOUNT.password;

  if (!valid) {
    return NextResponse.json(
      { message: "البريد الإلكتروني أو كلمة المرور غير صحيحة." },
      { status: 401 },
    );
  }

  const response = NextResponse.json({ authenticated: true });
  response.cookies.set(PRESENTATION_COOKIE, PRESENTATION_COOKIE_VALUE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}

export async function DELETE() {
  const response = NextResponse.json({ authenticated: false });
  response.cookies.set(PRESENTATION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return response;
}
