"use server";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import {
  compilePeriodReceipt,
  getOrCompileDailySlip,
  getUserChallengeProgress,
} from "@/lib/data";
import {
  clearDayEntry,
  createChallenge,
  createGrid,
  createShareLink,
  createWidget,
  deleteChallenge,
  deleteGrid,
  deleteWidget,
  listAllActiveDates,
  listGridsByUser,
  revokeShareLink,
  saveSlipJournalAnswer,
  setDayEntry,
  updateChallengePublic,
  updateGrid,
  updateUserProfile,
} from "@/lib/db";
import { computeGamification, type BadgeMilestone } from "@/lib/gamification";
import { renderDailySlipPng, renderPeriodReceiptPng } from "@/lib/og-renderer";
import {
  getTodayIso,
  type ChallengeMode,
  type HandwritingFontId,
  type MeasurementType,
  type WidgetKind,
  type WidgetPeriod,
  type WidgetSize,
  type WidgetThemeId,
} from "@/lib/palette";
import { saveToMorningSlipsInbox } from "@/lib/thermal";

const legendItemSchema = z.object({
  id: z.string().optional(),
  label: z.string().trim().min(1).max(24),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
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

export async function createGridAction(input: {
  name: string;
  description?: string;
  icon?: string;
  year: number;
  shape: "square" | "round";
  measurementType?: MeasurementType;
  unit?: string;
  dailyTarget?: number | null;
  legend: { label: string; color: string }[];
}) {
  const user = await requireUser();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Give your grid a name.").max(48),
      description: z.string().trim().max(160).optional(),
      icon: z.string().trim().max(32).optional(),
      year: z.number().int().min(2020).max(2035),
      shape: z.enum(["square", "round"]),
      measurementType: measurementEnum.optional(),
      unit: z.string().trim().max(16).optional(),
      dailyTarget: z.number().finite().min(0).max(1_000_000).nullable().optional(),
      legend: z.array(legendItemSchema).min(2).max(7),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid grid." };
  }

  const grid = await createGrid({
    userId: user.id,
    name: parsed.data.name,
    description: parsed.data.description,
    icon: parsed.data.icon,
    year: parsed.data.year,
    shape: parsed.data.shape,
    measurementType: parsed.data.measurementType,
    unit: parsed.data.unit,
    dailyTarget: parsed.data.dailyTarget,
    legend: parsed.data.legend,
  });
  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  return { grid };
}

export async function updateGridAction(
  gridId: string,
  input: {
    name?: string;
    description?: string;
    icon?: string;
    shape?: "square" | "round";
    measurementType?: MeasurementType;
    unit?: string;
    dailyTarget?: number | null;
    isActive?: boolean;
    isPublic?: boolean;
    legend?: { id?: string; label: string; color: string }[];
  }
) {
  const user = await requireUser();
  const grid = await updateGrid(gridId, user.id, input);
  if (!grid) return { error: "Grid not found." };
  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  revalidatePath(`/share/${grid.share_slug}`);
  return { grid };
}

export async function deleteGridAction(gridId: string) {
  const user = await requireUser();
  const ok = await deleteGrid(gridId, user.id);
  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  return { ok };
}

export async function setDayEntryAction(input: {
  gridId: string;
  date: string;
  legendId: string;
  note?: string;
  value?: number | null;
}): Promise<{
  ok: boolean;
  error?: string;
  gamification?: ReturnType<typeof computeGamification>;
  newlyUnlocked?: BadgeMilestone | null;
}> {
  const user = await requireUser();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
    return { ok: false, error: "Invalid date." };
  }

  const todayIso = getTodayIso(user.timezone);
  const beforeGrids = await listGridsByUser(user.id);
  const beforeChallenges = await getUserChallengeProgress(user.id, beforeGrids, todayIso);
  const beforeCompleted = beforeChallenges.filter((c) => c.completed).length;
  const before = computeGamification(await listAllActiveDates(user.id), todayIso, beforeCompleted);

  const ok = await setDayEntry(
    input.gridId,
    user.id,
    input.date,
    input.legendId,
    input.note ?? "",
    input.value ?? null
  );
  if (!ok) return { ok: false, error: "Could not save entry." };

  const afterGrids = await listGridsByUser(user.id);
  const afterChallenges = await getUserChallengeProgress(user.id, afterGrids, todayIso);
  const afterCompleted = afterChallenges.filter((c) => c.completed).length;
  const after = computeGamification(await listAllActiveDates(user.id), todayIso, afterCompleted);
  const beforeCodes = new Set(before.unlockedBadges.map((b) => b.code));
  const newlyUnlocked =
    after.unlockedBadges.find((b) => !beforeCodes.has(b.code)) ?? null;

  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  revalidatePath("/journals/widgets");

  return { ok: true, gamification: after, newlyUnlocked };
}

export async function clearDayEntryAction(gridId: string, date: string) {
  const user = await requireUser();
  const ok = await clearDayEntry(gridId, user.id, date);
  const todayIso = getTodayIso(user.timezone);
  const grids = await listGridsByUser(user.id);
  const completed = (await getUserChallengeProgress(user.id, grids, todayIso)).filter(
    (c) => c.completed
  ).length;
  const gamification = computeGamification(await listAllActiveDates(user.id), todayIso, completed);
  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  return { ok, gamification };
}

// --- Challenges ---

export async function createChallengeAction(input: {
  name: string;
  description?: string;
  startDate: string;
  endDate: string;
  targetValue: number;
  unit?: string;
  mode: ChallengeMode;
  gridId: string | null;
}) {
  const user = await requireUser();
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Give your challenge a name.").max(64),
      description: z.string().trim().max(200).optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      endDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      targetValue: z.number().finite().min(1).max(1_000_000),
      unit: z.string().trim().max(16).optional(),
      mode: z.enum(["streak", "days", "sum"]),
      gridId: z.string().nullable(),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid challenge." };
  }
  if (parsed.data.endDate < parsed.data.startDate) {
    return { error: "End date must be on or after the start date." };
  }

  // Ensure linked grid belongs to this user
  if (parsed.data.gridId) {
    const owned = (await listGridsByUser(user.id)).some((g) => g.id === parsed.data.gridId);
    if (!owned) return { error: "Selected grid was not found." };
  }

  const challenge = await createChallenge({
    userId: user.id,
    ...parsed.data,
  });
  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  return { challenge };
}

export async function toggleChallengePublicAction(id: string, isPublic: boolean) {
  const user = await requireUser();
  const updated = await updateChallengePublic(id, user.id, isPublic);
  if (!updated) return { error: "Challenge not found." };
  revalidatePath("/journals/challenges");
  revalidatePath(`/share/${updated.share_slug}`);
  return { challenge: updated };
}

export async function deleteChallengeAction(id: string) {
  const user = await requireUser();
  const ok = await deleteChallenge(id, user.id);
  revalidatePath("/journals");
  revalidatePath("/journals/challenges");
  revalidatePath("/journals/receipts");
  return { ok };
}

// --- Receipts, Sharing & Thermal ---

export async function saveJournalAnswerAction(date: string, answer: string) {
  const user = await requireUser();
  await getOrCompileDailySlip(user, date);
  const ok = await saveSlipJournalAnswer(user.id, date, answer);
  revalidatePath("/journals/receipts");
  return { ok };
}

export async function createReceiptShareLinkAction(date: string) {
  const user = await requireUser();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return { ok: false, error: "Invalid date." };
  }
  await getOrCompileDailySlip(user, date);
  const link = await createShareLink({
    userId: user.id,
    kind: "receipt",
    targetId: date,
    includeNotes: false,
  });
  revalidatePath("/journals/receipts");
  return { ok: true, slug: link.share_slug, id: link.id };
}

export async function revokeShareLinkAction(slugOrId: string) {
  const user = await requireUser();
  const ok = await revokeShareLink(slugOrId, user.id);
  revalidatePath("/journals/receipts");
  revalidatePath("/journals/challenges");
  return { ok };
}

export async function sendSlipToThermalInboxAction(
  date?: string,
  options?: {
    mode?: "daily" | "period";
    period?: WidgetPeriod;
    gridId?: string | null;
  }
) {
  const user = await requireUser();
  try {
    if (options?.mode === "period") {
      const period: WidgetPeriod =
        options.period === "month" || options.period === "year" ? options.period : "week";
      const receipt = await compilePeriodReceipt(user, period, options.gridId ?? null);
      const png = await renderPeriodReceiptPng(receipt, "thermal_bw", "md", true);
      const todayIso = getTodayIso(user.timezone);
      const savedPath = saveToMorningSlipsInbox(png, `dayslip-${period}-${todayIso}.png`);
      return { ok: true, path: savedPath };
    }

    const slip = await getOrCompileDailySlip(user, date);
    const png = await renderDailySlipPng(slip, "thermal_bw", "md", true);
    const savedPath = saveToMorningSlipsInbox(png, `${slip.date}.png`);
    return { ok: true, path: savedPath };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not write thermal slip.",
    };
  }
}

export async function reprintThermalFileAction(filename: string) {
  await requireUser();
  const baseName = path.basename(filename);
  if (
    !baseName ||
    baseName !== filename ||
    !/^[a-zA-Z0-9._-]+\.png$/i.test(baseName)
  ) {
    return { ok: false, error: "Invalid filename." };
  }
  const printedPath = path.join(os.homedir(), "MorningSlips", "printed", baseName);
  if (!fs.existsSync(printedPath)) {
    return { ok: false, error: "Printed file not found." };
  }
  const buf = fs.readFileSync(printedPath);
  const target = saveToMorningSlipsInbox(buf, `reprint-${Date.now()}-${baseName}`);
  return { ok: true, path: target };
}

export async function toggleSoundAction(soundEnabled: boolean) {
  const user = await requireUser();
  const updated = await updateUserProfile(user.id, {
    sound_enabled: soundEnabled ? 1 : 0,
  });
  revalidatePath("/journals");
  revalidatePath("/journals/settings");
  return { ok: Boolean(updated) };
}

const VALID_HAND_FONTS = new Set<HandwritingFontId>([
  "amatic_pompiere",
  "pompiere",
  "calligraffitti",
  "caveat",
]);

export async function updateProfileAction(input: {
  name: string;
  city: string;
  slipTitle: string;
  goals: string;
  soundEnabled: boolean;
  handwritingFont?: HandwritingFontId;
}) {
  const user = await requireUser();
  const handFont =
    input.handwritingFont && VALID_HAND_FONTS.has(input.handwritingFont)
      ? input.handwritingFont
      : user.handwriting_font || "amatic_pompiere";

  const updated = await updateUserProfile(user.id, {
    name: input.name.trim().slice(0, 60) || user.name,
    city: input.city.trim().slice(0, 60),
    slip_title: input.slipTitle.trim().slice(0, 24).toUpperCase() || "THE DAILY ISSUE",
    goals: input.goals.trim().slice(0, 240),
    sound_enabled: input.soundEnabled ? 1 : 0,
    handwriting_font: handFont,
  });
  revalidatePath("/journals", "layout");
  revalidatePath("/journals/receipts");
  revalidatePath("/journals/settings");
  return { ok: Boolean(updated) };
}

export async function createWidgetAction(input: {
  name: string;
  kind: WidgetKind;
  period: WidgetPeriod;
  gridId: string | null;
  theme: WidgetThemeId;
  size: WidgetSize;
}) {
  const user = await requireUser();
  const parsed = z
    .object({
      name: z.string().trim().min(1, "Give your widget a name.").max(48),
      kind: z.enum(["daily_slip", "period_receipt", "year_grid", "streak_card"]),
      period: z.enum(["week", "month", "year"]),
      gridId: z.string().nullable(),
      theme: z.enum([
        "library_card",
        "pastel_pixels",
        "midnight",
        "thermal_bw",
        "sticky_yellow",
        "sticky_pink",
        "sticky_mint",
        "sticky_sky",
      ]),
      size: z.enum(["sm", "md", "lg"]),
    })
    .safeParse(input);

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Invalid widget config." };
  }

  const widget = await createWidget({
    userId: user.id,
    ...parsed.data,
  });
  revalidatePath("/journals/widgets");
  return { widget };
}

export async function deleteWidgetAction(widgetId: string) {
  const user = await requireUser();
  const ok = await deleteWidget(widgetId, user.id);
  revalidatePath("/journals/widgets");
  return { ok };
}
