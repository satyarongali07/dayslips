import { NextResponse } from "next/server";
import { getWindowsReleaseInfo } from "@/lib/release";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getWindowsReleaseInfo(), {
    headers: { "Cache-Control": "no-store" },
  });
}
