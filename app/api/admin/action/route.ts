import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { parseAction } from "@/lib/actions";
import { applyAction, EngineError } from "@/lib/engine";
import { mutate } from "@/lib/store";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Single authenticated endpoint that runs any admin action through the reducer.
export async function POST(req: NextRequest) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json({ error: "İcazə yoxdur." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Yararsız sorğu." }, { status: 400 });
  }

  let action;
  try {
    action = parseAction(body);
  } catch (err) {
    const msg = err instanceof z.ZodError ? "Əməliyyat formatı yanlışdır." : "Yararsız əməliyyat.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }

  try {
    const next = await mutate((state) => applyAction(state, action));
    return NextResponse.json(next, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof EngineError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Daxili xəta." }, { status: 500 });
  }
}
