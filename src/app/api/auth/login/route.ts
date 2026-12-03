import { NextResponse } from "next/server";
import { createSessionToken, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const expectedPassword = process.env.APP_PASSWORD;
    if (!expectedPassword) {
      return NextResponse.json(
        {
          message:
            "APP_PASSWORD belum dikonfigurasi di environment variables (.env.local / Vercel).",
        },
        { status: 503 }
      );
    }

    const body = await request.json();
    const password = String(body?.password ?? "");

    if (!password || password !== expectedPassword) {
      return NextResponse.json(
        { message: "Password salah. Silakan coba lagi." },
        { status: 401 }
      );
    }

    const { token, maxAgeSeconds } = await createSessionToken();
    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      secure: process.env.NODE_ENV === "production",
      maxAge: maxAgeSeconds,
    });

    return response;
  } catch {
    return NextResponse.json(
      { message: "Gagal memproses login." },
      { status: 400 }
    );
  }
}
