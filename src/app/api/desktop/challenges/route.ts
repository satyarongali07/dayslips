import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserFromBearerHeader } from "@/lib/auth";
import { getUserChallengeProgress } from "@/lib/data";
import { createChallenge, deleteChallenge, getGridById, listGridsByUser } from "@/lib/db";
import { getTodayIso } from "@/lib/palette";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const createSchema = z.object({
  name: z.string().trim().min(1).max(64),
  description: z.string().max(200).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetValue: z.number().finite().positive().max(1_000_000),
  unit: z.string().max(16).optional(),
  mode: z.enum(["days", "streak", "sum"]).optional(),
  gridId: z.string().nullable().optional(),
});

const deleteSchema = z.object({
  id: z.string().min(1),
});

export async function GET(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const todayIso = getTodayIso(user.timezone);
  const grids = await listGridsByUser(user.id);
  const challenges = (await getUserChallengeProgress(user.id, grids, todayIso)).map((c) => ({
    id: c.challenge.id,
    name: c.challenge.name,
    description: c.challenge.description,
    gridName: c.gridName,
    currentValue: c.currentValue,
    targetValue: c.targetValue,
    unit: c.challenge.unit,
    percent: c.percent,
    completed: c.completed,
    daysRemaining: c.daysRemaining,
    status: c.status,
  }));

  return NextResponse.json({ challenges }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid challenge payload." },
      { status: 400 }
    );
  }

  let verifiedGridId: string | null = null;
  if (parsed.data.gridId) {
    const g = await getGridById(parsed.data.gridId);
    if (!g || g.user_id !== user.id) {
      return NextResponse.json({ error: "Linked grid not found." }, { status: 404 });
    }
    verifiedGridId = g.id;
  }

  const ch = await createChallenge({
    userId: user.id,
    name: parsed.data.name,
    description: parsed.data.description,
    startDate: parsed.data.startDate,
    endDate: parsed.data.endDate,
    targetValue: parsed.data.targetValue,
    unit: parsed.data.unit,
    mode: parsed.data.mode ?? "days",
    gridId: verifiedGridId,
  });

  return NextResponse.json(
    { ok: true, challenge: ch },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}

export async function DELETE(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = deleteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Challenge id required." }, { status: 400 });
  }

  const deleted = await deleteChallenge(parsed.data.id, user.id);
  if (!deleted) return NextResponse.json({ error: "Challenge not found." }, { status: 404 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
