import type { ChallengeMode } from "./palette";

export interface ChallengeRecord {
  id: string;
  user_id: string;
  name: string;
  description: string;
  start_date: string;
  end_date: string;
  target_value: number;
  unit: string;
  mode: ChallengeMode;
  grid_id: string | null;
  is_public: number;
  share_slug: string;
  created_at: string;
}

export interface ChallengeEntrySource {
  gridId: string;
  date: string;
  value: number | null;
}

export interface ChallengeProgress {
  challenge: ChallengeRecord;
  gridName: string;
  currentValue: number;
  targetValue: number;
  percent: number;
  completed: boolean;
  daysRemaining: number;
  status: "active" | "completed" | "ended";
}

function parseIsoUtc(iso: string): number {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, (m ?? 1) - 1, d ?? 1);
}

function diffDays(later: string, earlier: string): number {
  return Math.round((parseIsoUtc(later) - parseIsoUtc(earlier)) / 86_400_000);
}

/**
 * Single source of truth for challenge progress.
 * Derives progress directly from linked grid_entries without duplicating tracking data.
 */
export function computeChallengeProgress(
  challenge: ChallengeRecord,
  entries: ChallengeEntrySource[],
  gridNameMap: Map<string, string>,
  todayIso: string
): ChallengeProgress {
  const scoped = entries.filter((e) => {
    if (challenge.grid_id && e.gridId !== challenge.grid_id) return false;
    return e.date >= challenge.start_date && e.date <= challenge.end_date;
  });

  const uniqueDates = Array.from(new Set(scoped.map((e) => e.date))).sort();

  let currentValue = 0;
  if (challenge.mode === "days") {
    currentValue = uniqueDates.length;
  } else if (challenge.mode === "streak") {
    let best = 0;
    let run = 0;
    for (let i = 0; i < uniqueDates.length; i++) {
      if (i > 0 && diffDays(uniqueDates[i], uniqueDates[i - 1]) === 1) {
        run += 1;
      } else {
        run = 1;
      }
      if (run > best) best = run;
    }
    currentValue = best;
  } else {
    let sum = 0;
    for (const e of scoped) {
      sum += typeof e.value === "number" && Number.isFinite(e.value) && e.value > 0 ? e.value : 1;
    }
    currentValue = Math.round(sum * 100) / 100;
  }

  const target = Math.max(1, challenge.target_value);
  const percent = Math.min(100, Math.round((currentValue / target) * 100));
  const completed = currentValue >= target;
  const daysRemaining = Math.max(0, diffDays(challenge.end_date, todayIso));
  const status: ChallengeProgress["status"] = completed
    ? "completed"
    : todayIso > challenge.end_date
      ? "ended"
      : "active";

  const gridName = challenge.grid_id
    ? gridNameMap.get(challenge.grid_id) ?? "Linked grid"
    : "All active grids";

  return {
    challenge,
    gridName,
    currentValue,
    targetValue: target,
    percent,
    completed,
    daysRemaining,
    status,
  };
}
