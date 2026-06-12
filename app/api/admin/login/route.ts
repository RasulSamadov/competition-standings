import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  checkCredentials,
  createSessionToken,
  SESSION_COOKIE,
  SESSION_MAX_AGE_S,
} from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const schema = z.object({
  user: z.string().min(1).max(80),
  pass: z.string().min(1).max(200),
});

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Yararsız sorğu." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "İstifadəçi adı və şifrə tələb olunur." }, { status: 400 });
  }
  const { user, pass } = parsed.data;
  if (!checkCredentials(user, pass)) {
    return NextResponse.json({ error: "İstifadəçi adı və ya şifrə yanlışdır." }, { status: 401 });
  }
  const token = await createSessionToken(user);
  const res = NextResponse.json({ user });
  res.cookies.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_S,
  });
  return res;
}
