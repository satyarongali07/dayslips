import { NextResponse } from "next/server";
import { z } from "zod";
import { getUserFromBearerHeader } from "@/lib/auth";
import { createGrid, deleteGrid, listGridsByUser, updateGrid } from "@/lib/db";
import { getTodayIso } from "@/lib/palette";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const legendItemSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(32),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/),
});

const measurementEnum = z.enum([
  "completion",
  "hours",
  "minutes",
  "pages",
  "glasses",
  "steps",
  "mood",
  "custom",
]);

const createSchema = z.object({
  name: z.string().trim().min(1).max(48),
  description: z.string().max(160).optional(),
  icon: z.string().max(24).optional(),
  year: z.number().int().min(2000).max(2100).optional(),
  shape: z.enum(["square", "round"]).optional(),
  measurementType: measurementEnum.optional(),
  unit: z.string().max(16).optional(),
  dailyTarget: z.number().finite().positive().max(1_000_000).nullable().optional(),
  legend: z.array(legendItemSchema).min(1).max(8).optional(),
});

const patchSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(48).optional(),
  description: z.string().max(160).optional(),
  shape: z.enum(["square", "round"]).optional(),
  measurementType: measurementEnum.optional(),
  unit: z.string().max(16).optional(),
  dailyTarget: z.number().finite().positive().max(1_000_000).nullable().optional(),
  isActive: z.boolean().optional(),
  legend: z.array(legendItemSchema).min(1).max(8).optional(),
});

const deleteSchema = z.object({
  id: z.string().min(1),
});

export async function GET(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const grids = (await listGridsByUser(user.id)).map((g) => ({
    id: g.id,
    name: g.name,
    description: g.description,
    icon: g.icon,
    year: g.year,
    shape: g.shape,
    measurementType: g.measurement_type,
    unit: g.unit,
    dailyTarget: g.daily_target,
    isActive: g.is_active !== 0,
    legend: g.legend.map((l) => ({ id: l.id, label: l.label, color: l.color })),
    entriesCount: g.entries.length,
  }));

  return NextResponse.json({ grids }, { headers: { "Cache-Control": "no-store" } });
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
      { error: parsed.error.issues[0]?.message ?? "Invalid grid payload." },
      { status: 400 }
    );
  }

  const todayIso = getTodayIso(user.timezone);
  const year = parsed.data.year ?? (Number(todayIso.slice(0, 4)) || new Date().getUTCFullYear());
  const legend = parsed.data.legend ?? [
    { label: "Done", color: "#00C48C" },
    { label: "Light", color: "#FFC530" },
    { label: "Rest", color: "#A4B0BE" },
  ];

  const created = await createGrid({
    userId: user.id,
    name: parsed.data.name,
    description: parsed.data.description,
    icon: parsed.data.icon,
    year,
    shape: parsed.data.shape ?? "square",
    measurementType: parsed.data.measurementType ?? "completion",
    unit: parsed.data.unit,
    dailyTarget: parsed.data.dailyTarget,
    legend,
  });

  return NextResponse.json(
    {
      ok: true,
      grid: {
        id: created.id,
        name: created.name,
        description: created.description,
        year: created.year,
        shape: created.shape,
        measurementType: created.measurement_type,
        unit: created.unit,
        dailyTarget: created.daily_target,
        isActive: created.is_active !== 0,
        legend: created.legend.map((l) => ({ id: l.id, label: l.label, color: l.color })),
      },
    },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}

export async function PATCH(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid update payload." },
      { status: 400 }
    );
  }

  const updated = await updateGrid(parsed.data.id, user.id, {
    name: parsed.data.name,
    description: parsed.data.description,
    shape: parsed.data.shape,
    measurementType: parsed.data.measurementType,
    unit: parsed.data.unit,
    dailyTarget: parsed.data.dailyTarget,
    isActive: parsed.data.isActive,
    legend: parsed.data.legend,
  });
  if (!updated) {
    return NextResponse.json({ error: "Grid not found." }, { status: 404 });
  }

  return NextResponse.json(
    {
      ok: true,
      grid: {
        id: updated.id,
        name: updated.name,
        description: updated.description,
        year: updated.year,
        shape: updated.shape,
        measurementType: updated.measurement_type,
        unit: updated.unit,
        dailyTarget: updated.daily_target,
        isActive: updated.is_active !== 0,
        legend: updated.legend.map((l) => ({ id: l.id, label: l.label, color: l.color })),
      },
    },
    { headers: { "Cache-Control": "no-store" } }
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
    return NextResponse.json({ error: "Grid id required." }, { status: 400 });
  }

  const deleted = await deleteGrid(parsed.data.id, user.id);
  if (!deleted) {
    return NextResponse.json({ error: "Grid not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
