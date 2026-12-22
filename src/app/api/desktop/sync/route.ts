import { NextResponse } from "next/server";
import { getUserFromBearerHeader } from "@/lib/auth";
import { getOrCompileDailySlip, getUserChallengeProgress } from "@/lib/data";
import { listAllActiveDates, listGridsByUser } from "@/lib/db";
import { addDaysIso, computeGamification } from "@/lib/gamification";
import { getTodayIso, isLeapYear } from "@/lib/palette";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function computeDayOfYear(iso: string): number {
  const parts = iso.split("-").map(Number);
  const y = parts[0] || 2026;
  const m = (parts[1] || 1) - 1;
  const d = parts[2] || 1;
  const start = Date.UTC(y, 0, 1);
  const cur = Date.UTC(y, m, d);
  return Math.floor((cur - start) / 86_400_000) + 1;
}

export async function GET(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const todayIso = getTodayIso(user.timezone);
  const currentYear = Number(todayIso.slice(0, 4)) || new Date().getUTCFullYear();
  const reqYearRaw = Number(url.searchParams.get("year"));
  const selectedYear =
    Number.isInteger(reqYearRaw) && reqYearRaw >= 2000 && reqYearRaw <= 2100
      ? reqYearRaw
      : currentYear;
  const yearPrefix = `${selectedYear}-`;
  const cutoffIso = addDaysIso(todayIso, -90);

  const allGrids = await listGridsByUser(user.id);
  const activeGrids = allGrids.filter((g) => g.is_active !== 0);
  const challenges = await getUserChallengeProgress(user.id, allGrids, todayIso);
  const completedChallenges = challenges.filter((c) => c.completed).length;
  const gamification = computeGamification(
    await listAllActiveDates(user.id),
    todayIso,
    completedChallenges
  );
  const slip = await getOrCompileDailySlip(user, todayIso);

  const yearsSet = new Set<number>([currentYear, currentYear - 1, selectedYear]);
  const recentActivity: Array<{
    gridId: string;
    gridName: string;
    date: string;
    label: string;
    color: string;
    note: string;
    value: number | null;
    unit: string;
    updatedAt: string;
  }> = [];

  const gridsPayload = activeGrids.map((g) => {
    yearsSet.add(g.year);
    const legMap = new Map(g.legend.map((l) => [l.id, l]));
    const todayEntry = g.entries.find((e) => e.date === todayIso) ?? null;

    for (const e of g.entries) {
      const yr = Number(e.date.slice(0, 4));
      if (Number.isInteger(yr) && yr >= 2000 && yr <= 2100) yearsSet.add(yr);
      const leg = legMap.get(e.legend_id);
      if (leg) {
        recentActivity.push({
          gridId: g.id,
          gridName: g.name,
          date: e.date,
          label: leg.label,
          color: leg.color,
          note: e.note,
          value: e.value,
          unit: g.unit,
          updatedAt: e.updated_at,
        });
      }
    }

    const yearEntries = g.entries
      .filter((e) => e.date.startsWith(yearPrefix))
      .map((e) => ({
        date: e.date,
        legendId: e.legend_id,
        note: e.note,
        value: e.value,
        updatedAt: e.updated_at,
      }));

    const recentEntries = g.entries
      .filter((e) => e.date >= cutoffIso)
      .map((e) => ({
        date: e.date,
        legendId: e.legend_id,
        note: e.note,
        value: e.value,
        updatedAt: e.updated_at,
      }));

    return {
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
      todayEntry: todayEntry
        ? {
            date: todayEntry.date,
            legendId: todayEntry.legend_id,
            note: todayEntry.note,
            value: todayEntry.value,
            updatedAt: todayEntry.updated_at,
          }
        : null,
      entries: yearEntries,
      recentEntries,
    };
  });

  recentActivity.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));

  const doneCount = gridsPayload.filter((g) => g.todayEntry !== null).length;
  const completionPercent =
    gridsPayload.length > 0 ? Math.round((doneCount / gridsPayload.length) * 100) : 0;

  return NextResponse.json(
    {
      syncedAt: new Date().toISOString(),
      todayIso,
      dayOfYear: computeDayOfYear(todayIso),
      daysInYear: isLeapYear(currentYear) ? 366 : 365,
      selectedYear,
      availableYears: Array.from(yearsSet).sort((a, b) => b - a),
      user: {
        id: user.id,
        name: user.name,
        slipTitle: user.slip_title,
        city: user.city,
        timezone: user.timezone,
      },
      summary: {
        doneCount,
        totalGrids: gridsPayload.length,
        completionPercent,
        streak: gamification.currentStreak,
        longestStreak: gamification.longestStreak,
        weeklyConsistency: gamification.weeklyConsistency,
        level: gamification.level,
        xpInLevel: gamification.xpInLevel,
        xpForNextLevel: gamification.xpForNextLevel,
        totalXp: gamification.totalXp,
      },
      grids: gridsPayload,
      challenges: challenges.map((c) => ({
        id: c.challenge.id,
        name: c.challenge.name,
        currentValue: c.currentValue,
        targetValue: c.targetValue,
        unit: c.challenge.unit,
        percent: c.percent,
        completed: c.completed,
        daysRemaining: c.daysRemaining,
        status: c.status,
      })),
      recentActivity: recentActivity.slice(0, 10),
      slip: {
        number: slip.number,
        title: slip.title,
        weather: slip.weather,
        quote: slip.quote,
        author: slip.author,
        book: slip.book,
        prompt: slip.prompt,
        recordedSummary: slip.recordedSummary,
      },
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
