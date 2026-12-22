import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserFromBearerHeader } from "@/lib/auth";
import { getUserChallengeProgress } from "@/lib/data";
import {
  clearDayEntryChecked,
  hasIdempotencyKey,
  listAllActiveDates,
  listGridsByUser,
  recordIdempotencyKey,
  setDayEntryChecked,
} from "@/lib/db";
import { computeGamification } from "@/lib/gamification";
import { getTodayIso } from "@/lib/palette";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const itemSchema = z.object({
  idempotencyKey: z.string().min(1).max(128).optional(),
  action: z.enum(["set", "clear"]).optional(),
  gridId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  legendId: z.string().min(1).optional(),
  note: z.string().max(280).optional(),
  value: z.number().finite().min(0).max(1_000_000).nullable().optional(),
  baseUpdatedAt: z.string().nullable().optional(),
  force: z.boolean().optional(),
});

const batchSchema = z.object({
  items: z.array(itemSchema).min(1).max(100),
});

export async function POST(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = batchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid check-in payload." },
      { status: 400 }
    );
  }

  let saved = 0;
  let cleared = 0;
  let duplicates = 0;
  let rejected = 0;
  const conflicts: Array<{
    idempotencyKey: string | null;
    gridId: string;
    date: string;
    action: "set" | "clear";
    localLegendId: string | null;
    localNote: string;
    localValue: number | null;
    serverEntry: {
      legendId: string;
      note: string;
      value: number | null;
      updatedAt: string;
    } | null;
  }> = [];

  for (const item of parsed.data.items) {
    const action = item.action ?? "set";
    if (item.idempotencyKey && (await hasIdempotencyKey(user.id, item.idempotencyKey))) {
      duplicates += 1;
      continue;
    }

    if (action === "clear") {
      const res = await clearDayEntryChecked({
        gridId: item.gridId,
        userId: user.id,
        date: item.date,
        baseUpdatedAt: item.baseUpdatedAt,
        force: item.force,
      });
      if (res.status === "ok") {
        cleared += 1;
        if (item.idempotencyKey) await recordIdempotencyKey(user.id, item.idempotencyKey);
      } else if (res.status === "conflict") {
        conflicts.push({
          idempotencyKey: item.idempotencyKey ?? null,
          gridId: item.gridId,
          date: item.date,
          action: "clear",
          localLegendId: null,
          localNote: "",
          localValue: null,
          serverEntry: res.serverEntry
            ? {
                legendId: res.serverEntry.legend_id,
                note: res.serverEntry.note,
                value: res.serverEntry.value,
                updatedAt: res.serverEntry.updated_at,
              }
            : null,
        });
      } else {
        rejected += 1;
      }
    } else {
      if (!item.legendId) {
        rejected += 1;
        continue;
      }
      const res = await setDayEntryChecked({
        gridId: item.gridId,
        userId: user.id,
        date: item.date,
        legendId: item.legendId,
        note: item.note ?? "",
        value: item.value ?? null,
        baseUpdatedAt: item.baseUpdatedAt,
        force: item.force,
      });
      if (res.status === "ok") {
        saved += 1;
        if (item.idempotencyKey) await recordIdempotencyKey(user.id, item.idempotencyKey);
      } else if (res.status === "conflict") {
        conflicts.push({
          idempotencyKey: item.idempotencyKey ?? null,
          gridId: item.gridId,
          date: item.date,
          action: "set",
          localLegendId: item.legendId,
          localNote: item.note ?? "",
          localValue: item.value ?? null,
          serverEntry: res.serverEntry
            ? {
                legendId: res.serverEntry.legend_id,
                note: res.serverEntry.note,
                value: res.serverEntry.value,
                updatedAt: res.serverEntry.updated_at,
              }
            : null,
        });
      } else {
        rejected += 1;
      }
    }
  }

  const todayIso = getTodayIso(user.timezone);
  const grids = await listGridsByUser(user.id);
  const challenges = await getUserChallengeProgress(user.id, grids, todayIso);
  const completed = challenges.filter((c) => c.completed).length;
  const gamification = computeGamification(
    await listAllActiveDates(user.id),
    todayIso,
    completed
  );

  return NextResponse.json(
    { ok: true, saved, cleared, duplicates, rejected, conflicts, gamification },
    { headers: { "Cache-Control": "no-store" } }
  );
}
