import { describe, expect, it } from "vitest";
import { addDaysIso, BADGE_MILESTONES, computeGamification } from "@/lib/gamification";

describe("computeGamification", () => {
  it("handles empty history", () => {
    const g = computeGamification([], "2026-12-20");
    expect(g.activeDaysCount).toBe(0);
    expect(g.currentStreak).toBe(0);
    expect(g.longestStreak).toBe(0);
    expect(g.todayDone).toBe(false);
    expect(g.level).toBe(1);
    expect(g.totalXp).toBe(0);
    expect(g.unlockedBadges).toHaveLength(0);
    expect(g.nextBadge?.code).toBe("spark");
  });

  it("keeps streak alive when yesterday is coloured but today is not", () => {
    const g = computeGamification(
      ["2026-12-17", "2026-12-18", "2026-12-19"],
      "2026-12-20"
    );
    expect(g.todayDone).toBe(false);
    expect(g.currentStreak).toBe(3);
    expect(g.longestStreak).toBe(3);
    expect(g.unlockedBadges.map((b) => b.code)).toEqual(["spark"]);
    expect(g.totalXp).toBe(3 * 10 + 15);
  });

  it("breaks current streak after a missed day while keeping longestStreak and badge", () => {
    const g = computeGamification(
      [
        "2026-12-01",
        "2026-12-02",
        "2026-12-03",
        "2026-12-04",
        "2026-12-05",
        "2026-12-06",
        "2026-12-07",
        "2026-12-20",
      ],
      "2026-12-20"
    );
    expect(g.currentStreak).toBe(1);
    expect(g.longestStreak).toBe(7);
    expect(g.todayDone).toBe(true);
    expect(g.unlockedBadges.map((b) => b.code)).toEqual(["spark", "on_fire"]);
    expect(g.nextBadge?.code).toBe("two_weeks");
  });

  it("deduplicates repeated dates and ignores future dates", () => {
    const g = computeGamification(
      ["2026-12-19", "2026-12-19", "2026-12-20", "2026-12-25"],
      "2026-12-20"
    );
    expect(g.activeDaysCount).toBe(2);
    expect(g.currentStreak).toBe(2);
  });

  it("unlocks all 7 milestone badges and levels up accurately at 150 XP boundaries", () => {
    // 12 non-consecutive days = 120 XP (still level 1)
    const sparse12 = Array.from({ length: 12 }, (_, i) =>
      addDaysIso("2026-01-01", i * 3)
    );
    const g1 = computeGamification(sparse12, "2026-12-20");
    expect(g1.totalXp).toBe(120);
    expect(g1.level).toBe(1);
    expect(g1.xpInLevel).toBe(120);

    // 15 non-consecutive days = 150 XP (exact level 2 boundary)
    const sparse15 = Array.from({ length: 15 }, (_, i) =>
      addDaysIso("2026-01-01", i * 3)
    );
    const g2 = computeGamification(sparse15, "2026-12-20");
    expect(g2.totalXp).toBe(150);
    expect(g2.level).toBe(2);
    expect(g2.xpInLevel).toBe(0);

    // Full 365-day consecutive streak unlocks every badge
    const yearDates = Array.from({ length: 365 }, (_, i) =>
      addDaysIso("2026-12-20", -i)
    );
    const gFull = computeGamification(yearDates, "2026-12-20");
    expect(gFull.currentStreak).toBe(365);
    expect(gFull.todayDone).toBe(true);
    expect(gFull.unlockedBadges).toHaveLength(BADGE_MILESTONES.length);
    expect(gFull.nextBadge).toBeNull();
    expect(gFull.daysToNextBadge).toBe(0);
  });
});
