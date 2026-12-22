import crypto from "node:crypto";
import { addDaysIso, computeGamification, type BadgeMilestone } from "./gamification";
import { isLeapYear, type WidgetPeriod } from "./palette";

export interface GridEntryItem {
  gridId: string;
  gridName: string;
  label: string;
  color: string;
  note: string;
  value?: number | null;
  unit?: string;
  date: string;
}

export interface GridSummaryInput {
  id: string;
  name: string;
  year: number;
  shape: "square" | "round";
  unit?: string;
  legend: { id: string; label: string; color: string }[];
  entries: { date: string; legendId: string; note: string; value?: number | null }[];
}

export interface SlipChallengeItem {
  name: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  percent: number;
  completed: boolean;
}

export interface BarcodeBar {
  x: number;
  w: number;
}

export function computeBarcodeBars(seed: string, width = 344): BarcodeBar[] {
  const digest = crypto.createHash("sha1").update(seed).digest();
  const bits = Array.from(digest)
    .map((b) => b.toString(2).padStart(8, "0"))
    .join("");
  const bars: BarcodeBar[] = [];
  let cx = 0;
  let i = 0;
  while (cx < width) {
    const bw = bits[i % bits.length] === "0" ? 2 : 4;
    if (i % 2 === 0) {
      bars.push({ x: cx, w: Math.min(bw, width - cx) });
    }
    cx += bw;
    i += 1;
  }
  return bars;
}

export function computeTitleMarks(title: string): string {
  const upper = title.trim().toUpperCase();
  const words = (upper.match(/[A-Z0-9]+/g) ?? []).filter(
    (w) => w !== "THE" && w !== "A" && w !== "AN"
  );
  const picked = words.length > 0 ? words.slice(0, 3) : ["S"];
  return `${picked.map((w) => w[0]).join(".")}.`;
}

export function formatDayShort(dateIso: string): { weekday: string; stampDate: string; dotDate: string } {
  const [y, m, d] = dateIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
  const weekday = dt.toLocaleDateString("en-US", { weekday: "long", timeZone: "UTC" }).toUpperCase();
  const dayStr = String(d ?? 1).padStart(2, "0");
  const monthAbbr = dt.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase();
  const monthNum = String(m ?? 1).padStart(2, "0");
  return {
    weekday,
    stampDate: `${dayStr} ${monthAbbr}`,
    dotDate: `${dayStr}.${monthNum}.${y}`,
  };
}

export interface DailySlipModel {
  title: string;
  marks: string;
  number: number;
  date: string;
  weekday: string;
  stampDate: string;
  dotDate: string;
  weather: string;
  todayGrids: {
    gridId: string;
    gridName: string;
    label: string;
    color: string;
    note: string;
    value: number | null;
    unit: string;
    done: boolean;
  }[];
  completedCount: number;
  totalGrids: number;
  completionPercent: number;
  recordedSummary: string;
  challenges: SlipChallengeItem[];
  miniWeek: { date: string; dayLetter: string; color: string | null }[];
  streak: number;
  longestStreak: number;
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
  xpToday: number;
  unlockedBadges: BadgeMilestone[];
  nextBadge: BadgeMilestone | null;
  quote: string;
  book: string;
  author: string;
  authorCall: string;
  forText: string;
  prompt: string;
  journalAnswer: string;
  barcodeCode: string;
  barcodeBars: BarcodeBar[];
}

export interface BuildDailySlipInput {
  title: string;
  slipNumber: number;
  dateIso: string;
  todayIso: string;
  weather: string;
  quote: string;
  book: string;
  author: string;
  forText: string;
  prompt: string;
  journalAnswer: string;
  grids: GridSummaryInput[];
  allActiveDates: string[];
  challenges?: SlipChallengeItem[];
  completedChallengesCount?: number;
}

export function buildDailySlipData(input: BuildDailySlipInput): DailySlipModel {
  const title = (input.title || "THE DAILY ISSUE").trim().toUpperCase().slice(0, 28);
  const marks = computeTitleMarks(title);
  const { weekday, stampDate, dotDate } = formatDayShort(input.dateIso);
  const gamification = computeGamification(
    input.allActiveDates,
    input.todayIso,
    input.completedChallengesCount ?? 0
  );

  const todayGrids = input.grids.map((g) => {
    const entry = g.entries.find((e) => e.date === input.dateIso);
    const legend = entry ? g.legend.find((l) => l.id === entry.legendId) : undefined;
    const val = typeof entry?.value === "number" && Number.isFinite(entry.value) ? entry.value : null;
    return {
      gridId: g.id,
      gridName: g.name,
      label: legend?.label ?? "Not coloured yet",
      color: legend?.color ?? "#E9E3DB",
      note: entry?.note ?? "",
      value: val,
      unit: g.unit ?? "",
      done: Boolean(entry && legend),
    };
  });

  const completedCount = todayGrids.filter((g) => g.done).length;
  const totalGrids = todayGrids.length;
  const completionPercent = totalGrids > 0 ? Math.round((completedCount / totalGrids) * 100) : 0;

  const recordedParts = todayGrids
    .filter((g) => g.done && g.value !== null && g.value > 0)
    .map((g) => `${g.value}${g.unit ? ` ${g.unit}` : ""} ${g.gridName}`);
  const recordedSummary = recordedParts.slice(0, 3).join(" · ");

  const primaryGrid = input.grids[0];
  const dayLetters = ["S", "M", "T", "W", "T", "F", "S"];
  const miniWeek = Array.from({ length: 7 }, (_, i) => {
    const date = addDaysIso(input.dateIso, i - 6);
    const [y, m, d] = date.split("-").map(Number);
    const dt = new Date(Date.UTC(y, (m ?? 1) - 1, d ?? 1));
    let color: string | null = null;
    if (primaryGrid) {
      const e = primaryGrid.entries.find((en) => en.date === date);
      if (e) {
        color = primaryGrid.legend.find((l) => l.id === e.legendId)?.color ?? null;
      }
    }
    if (!color) {
      for (const g of input.grids) {
        const e = g.entries.find((en) => en.date === date);
        if (e) {
          color = g.legend.find((l) => l.id === e.legendId)?.color ?? null;
          if (color) break;
        }
      }
    }
    return {
      date,
      dayLetter: dayLetters[dt.getUTCDay()],
      color,
    };
  });

  const authorParts = input.author.trim().split(/\s+/).filter(Boolean);
  const who =
    authorParts.length === 0
      ? "?"
      : authorParts.length === 1
        ? authorParts[0].toUpperCase()
        : `${authorParts[authorParts.length - 1].toUpperCase()}, ${authorParts[0][0].toUpperCase()}.`;
  const authorCall = `${who} · ${input.book.toUpperCase()}`;

  const seed = `${marks}${input.slipNumber}${input.dateIso}`;
  const barcodeCode = `${marks} ${String(input.slipNumber).padStart(4, "0")}  ·  ${dotDate}`;

  return {
    title,
    marks,
    number: input.slipNumber,
    date: input.dateIso,
    weekday,
    stampDate,
    dotDate,
    weather: input.weather,
    todayGrids,
    completedCount,
    totalGrids,
    completionPercent,
    recordedSummary,
    challenges: (input.challenges ?? []).slice(0, 3),
    miniWeek,
    streak: gamification.currentStreak,
    longestStreak: gamification.longestStreak,
    level: gamification.level,
    xpInLevel: gamification.xpInLevel,
    xpForNextLevel: gamification.xpForNextLevel,
    xpToday: completedCount > 0 ? 10 : 0,
    unlockedBadges: gamification.unlockedBadges,
    nextBadge: gamification.nextBadge,
    quote: input.quote,
    book: input.book,
    author: input.author,
    authorCall,
    forText: input.forText,
    prompt: input.prompt,
    journalAnswer: input.journalAnswer,
    barcodeCode,
    barcodeBars: computeBarcodeBars(seed),
  };
}

export interface PeriodColourTally {
  label: string;
  color: string;
  count: number;
  percent: number;
}

export interface PeriodReceiptModel {
  title: string;
  gridName: string;
  period: WidgetPeriod;
  rangeLabel: string;
  startDate: string;
  endDate: string;
  totalDaysInPeriod: number;
  daysColoured: number;
  completionRate: number;
  tallies: PeriodColourTally[];
  topLabel: string;
  topColor: string;
  streak: number;
  longestStreak: number;
  level: number;
  totalXp: number;
  badgesCount: number;
  pixelStrip: { date: string; color: string | null }[];
  barcodeCode: string;
  barcodeBars: BarcodeBar[];
}

export interface BuildPeriodReceiptInput {
  title: string;
  period: WidgetPeriod;
  todayIso: string;
  grids: GridSummaryInput[];
  selectedGridId?: string | null;
  allActiveDates: string[];
  completedChallengesCount?: number;
}

export function buildPeriodReceiptData(input: BuildPeriodReceiptInput): PeriodReceiptModel {
  const targetGrids =
    input.selectedGridId && input.grids.some((g) => g.id === input.selectedGridId)
      ? input.grids.filter((g) => g.id === input.selectedGridId)
      : input.grids;

  const gridName =
    targetGrids.length === 1 ? targetGrids[0].name : `All Grids (${targetGrids.length})`;

  const [y, m] = input.todayIso.split("-").map(Number);
  let startDate: string;
  let endDate: string;
  let totalDaysInPeriod: number;
  let rangeLabel: string;

  if (input.period === "week") {
    startDate = addDaysIso(input.todayIso, -6);
    endDate = input.todayIso;
    totalDaysInPeriod = 7;
    rangeLabel = `LAST 7 DAYS (${startDate.slice(5)} TO ${endDate.slice(5)})`;
  } else if (input.period === "month") {
    const monthStr = String(m).padStart(2, "0");
    startDate = `${y}-${monthStr}-01`;
    const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
    endDate = `${y}-${monthStr}-${String(lastDay).padStart(2, "0")}`;
    totalDaysInPeriod = lastDay;
    const monthName = new Date(Date.UTC(y, m - 1, 1))
      .toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" })
      .toUpperCase();
    rangeLabel = monthName;
  } else {
    startDate = `${y}-01-01`;
    endDate = `${y}-12-31`;
    totalDaysInPeriod = isLeapYear(y) ? 366 : 365;
    rangeLabel = `YEAR ${y}`;
  }

  const countMap = new Map<string, { label: string; color: string; count: number }>();
  const distinctColouredDates = new Set<string>();
  const dayColorMap = new Map<string, string>();
  let totalEntries = 0;

  for (const g of targetGrids) {
    const legendMap = new Map(g.legend.map((l) => [l.id, l]));
    for (const e of g.entries) {
      if (e.date < startDate || e.date > endDate) continue;
      const leg = legendMap.get(e.legendId);
      if (!leg) continue;
      totalEntries += 1;
      distinctColouredDates.add(e.date);
      if (!dayColorMap.has(e.date)) {
        dayColorMap.set(e.date, leg.color);
      }
      const key = `${leg.color}|${leg.label.toLowerCase()}`;
      const existing = countMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        countMap.set(key, { label: leg.label, color: leg.color, count: 1 });
      }
    }
  }

  const denom = Math.max(1, totalEntries);
  const tallies: PeriodColourTally[] = Array.from(countMap.values())
    .sort((a, b) => b.count - a.count)
    .map((t) => ({
      ...t,
      percent: Math.round((t.count / denom) * 100),
    }));

  const daysColoured = distinctColouredDates.size;
  const elapsedDays =
    input.period === "week"
      ? 7
      : Math.max(
          1,
          Math.min(
            totalDaysInPeriod,
            Math.round(
              (Date.UTC(
                Number(input.todayIso.slice(0, 4)),
                Number(input.todayIso.slice(5, 7)) - 1,
                Number(input.todayIso.slice(8, 10))
              ) -
                Date.UTC(
                  Number(startDate.slice(0, 4)),
                  Number(startDate.slice(5, 7)) - 1,
                  Number(startDate.slice(8, 10))
                )) /
                86_400_000
            ) + 1
          )
        );
  const completionRate = Math.min(100, Math.round((daysColoured / elapsedDays) * 100));

  const stripCount = input.period === "week" ? 7 : input.period === "month" ? 28 : 30;
  const pixelStrip = Array.from({ length: stripCount }, (_, i) => {
    const d = addDaysIso(input.todayIso, i - (stripCount - 1));
    return { date: d, color: dayColorMap.get(d) ?? null };
  });

  const gam = computeGamification(
    input.allActiveDates,
    input.todayIso,
    input.completedChallengesCount ?? 0
  );
  const title = (input.title || "DAYSLIP RECEIPT").trim().toUpperCase().slice(0, 28);
  const marks = computeTitleMarks(title);
  const seed = `${marks}:${input.period}:${startDate}:${daysColoured}`;
  const barcodeCode = `${marks} ${input.period.toUpperCase()}  ·  ${daysColoured}/${elapsedDays} DAYS`;

  return {
    title,
    gridName,
    period: input.period,
    rangeLabel,
    startDate,
    endDate,
    totalDaysInPeriod,
    daysColoured,
    completionRate,
    tallies,
    topLabel: tallies[0]?.label ?? "No entries yet",
    topColor: tallies[0]?.color ?? "#E9E3DB",
    streak: gam.currentStreak,
    longestStreak: gam.longestStreak,
    level: gam.level,
    totalXp: gam.totalXp,
    badgesCount: gam.unlockedBadges.length,
    pixelStrip,
    barcodeCode,
    barcodeBars: computeBarcodeBars(seed),
  };
}
