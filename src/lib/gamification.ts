export interface BadgeMilestone {
  days: number;
  code: string;
  name: string;
  icon: string;
}

export const BADGE_MILESTONES: BadgeMilestone[] = [
  { days: 3, code: "spark", name: "spark", icon: "✨" },
  { days: 7, code: "on_fire", name: "on fire", icon: "🔥" },
  { days: 14, code: "two_weeks", name: "two weeks strong", icon: "⚡" },
  { days: 30, code: "month_maker", name: "month maker", icon: "🌟" },
  { days: 60, code: "unstoppable", name: "unstoppable", icon: "🚀" },
  { days: 100, code: "century", name: "century club", icon: "💎" },
  { days: 365, code: "full_year", name: "full year legend", icon: "👑" },
];

export const XP_PER_DAY = 10;
export const XP_PER_BADGE = 15;
export const XP_PER_CHALLENGE = 50;
export const XP_PER_LEVEL = 150;

export interface GamificationState {
  activeDaysCount: number;
  currentStreak: number;
  longestStreak: number;
  todayDone: boolean;
  weeklyActiveDays: number;
  weeklyConsistency: number;
  monthlyActiveDays: number;
  completedChallengesCount: number;
  unlockedBadges: BadgeMilestone[];
  nextBadge: BadgeMilestone | null;
  daysToNextBadge: number;
  totalXp: number;
  level: number;
  xpInLevel: number;
  xpForNextLevel: number;
}

function parseIsoUtc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

function diffDays(laterIso: string, earlierIso: string): number {
  return Math.round((parseIsoUtc(laterIso) - parseIsoUtc(earlierIso)) / 86_400_000);
}

export function addDaysIso(iso: string, delta: number): string {
  const ms = parseIsoUtc(iso) + delta * 86_400_000;
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function computeGamification(
  activeDates: string[],
  todayIso: string,
  completedChallengesCount = 0
): GamificationState {
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  const uniqueSorted = Array.from(
    new Set(activeDates.filter((d) => dateRegex.test(d) && d <= todayIso))
  ).sort();

  const dateSet = new Set(uniqueSorted);
  const todayDone = dateSet.has(todayIso);

  let longestStreak = 0;
  let running = 0;
  for (let i = 0; i < uniqueSorted.length; i++) {
    if (i > 0 && diffDays(uniqueSorted[i], uniqueSorted[i - 1]) === 1) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > longestStreak) longestStreak = running;
  }

  let currentStreak = 0;
  const anchor = todayDone
    ? todayIso
    : dateSet.has(addDaysIso(todayIso, -1))
      ? addDaysIso(todayIso, -1)
      : null;

  if (anchor) {
    let cursor = anchor;
    while (dateSet.has(cursor)) {
      currentStreak += 1;
      cursor = addDaysIso(cursor, -1);
    }
  }

  const weekStart = addDaysIso(todayIso, -6);
  const weeklyActiveDays = uniqueSorted.filter((d) => d >= weekStart && d <= todayIso).length;
  const weeklyConsistency = Math.round((weeklyActiveDays / 7) * 100);
  const monthPrefix = todayIso.slice(0, 7);
  const monthlyActiveDays = uniqueSorted.filter((d) => d.startsWith(monthPrefix)).length;

  const unlockedBadges = BADGE_MILESTONES.filter((b) => longestStreak >= b.days);
  const nextBadge = BADGE_MILESTONES.find((b) => longestStreak < b.days) ?? null;
  const daysToNextBadge = nextBadge ? Math.max(1, nextBadge.days - currentStreak) : 0;

  const safeChallenges = Math.max(0, Math.floor(completedChallengesCount));
  const totalXp =
    uniqueSorted.length * XP_PER_DAY +
    unlockedBadges.length * XP_PER_BADGE +
    safeChallenges * XP_PER_CHALLENGE;
  const level = Math.floor(totalXp / XP_PER_LEVEL) + 1;
  const xpInLevel = totalXp % XP_PER_LEVEL;

  return {
    activeDaysCount: uniqueSorted.length,
    currentStreak,
    longestStreak,
    todayDone,
    weeklyActiveDays,
    weeklyConsistency,
    monthlyActiveDays,
    completedChallengesCount: safeChallenges,
    unlockedBadges,
    nextBadge,
    daysToNextBadge,
    totalXp,
    level,
    xpInLevel,
    xpForNextLevel: XP_PER_LEVEL,
  };
}
