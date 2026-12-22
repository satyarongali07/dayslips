import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyPassword } from "@/lib/auth";
import { createDesktopToken, getUserByEmail, revokeDesktopTokenByRaw } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1).max(72),
  deviceName: z.string().trim().max(64).optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid email and password." }, { status: 400 });
  }

  const { email, password, deviceName } = parsed.data;
  const rl = checkRateLimit(`desktop-auth:${email.toLowerCase()}`, 15, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many attempts. Retry in ${rl.retryAfterSeconds}s.` },
      { status: 429 }
    );
  }

  const user = await getUserByEmail(email);
  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return NextResponse.json({ error: "Invalid email or password." }, { status: 401 });
  }

  const { id, token, expiresAt } = await createDesktopToken(user.id, deviceName || "Windows Desktop");
  return NextResponse.json(
    {
      tokenId: id,
      token,
      expiresAt,
      user: {
        id: user.id,
        name: user.name,
        slipTitle: user.slip_title,
        city: user.city,
        timezone: user.timezone,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE(req: Request) {
  const header = req.headers.get("authorization") || req.headers.get("Authorization") || "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const revoked = await revokeDesktopTokenByRaw(match[1].trim());
  return NextResponse.json(
    { ok: true, revoked },
    { headers: { "Cache-Control": "no-store" } }
  );
}
