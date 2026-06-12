import { NextResponse } from "next/server";
import { readState, storageMode } from "@/lib/store";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// Public read of the whole tournament. The monitor and admin both poll this.
export async function GET() {
  const state = await readState();
  return NextResponse.json(
    { ...state, _storage: storageMode() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
