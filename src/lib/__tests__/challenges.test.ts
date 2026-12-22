import { describe, expect, it } from "vitest";
import {
  computeChallengeProgress,
  type ChallengeEntrySource,
  type ChallengeRecord,
} from "@/lib/challenges";

function makeChallenge(overrides: Partial<ChallengeRecord>): ChallengeRecord {
  return {
    id: "c1",
    user_id: "u1",
    name: "Test Challenge",
    description: "",
    grid_id: "g1",
    mode: "days",
    target_value: 5,
    unit: "days",
    start_date: "2026-12-01",
    end_date: "2026-12-31",
    is_public: 0,
    share_slug: "test-ch",
    created_at: "2026-12-01T00:00:00Z",
    ...overrides,
  };
}

const gridNames = new Map<string, string>([
  ["g1", "Coding"],
  ["g2", "Reading"],
]);

describe("computeChallengeProgress", () => {
  it("calculates days mode within the challenge date window", () => {
    const entries: ChallengeEntrySource[] = [
      { gridId: "g1", date: "2026-11-30", value: null }, // before window
      { gridId: "g1", date: "2026-12-01", value: null },
      { gridId: "g1", date: "2026-12-03", value: null },
      { gridId: "g1", date: "2026-12-05", value: null },
      { gridId: "g1", date: "2026-12-05", value: null }, // same date deduped
      { gridId: "g1", date: "2027-01-02", value: null }, // after window
      { gridId: "g2", date: "2026-12-06", value: null }, // different grid ignored
    ];

    const p = computeChallengeProgress(
      makeChallenge({ mode: "days", target_value: 5 }),
      entries,
      gridNames,
      "2026-12-10"
    );
    expect(p.currentValue).toBe(3);
    expect(p.percent).toBe(60);
    expect(p.completed).toBe(false);
    expect(p.status).toBe("active");
    expect(p.daysRemaining).toBe(21);
    expect(p.gridName).toBe("Coding");
  });

  it("calculates streak mode accurately and marks completion", () => {
    const entries: ChallengeEntrySource[] = [
      { gridId: "g1", date: "2026-12-01", value: null },
      { gridId: "g1", date: "2026-12-02", value: null },
      { gridId: "g1", date: "2026-12-04", value: null },
      { gridId: "g1", date: "2026-12-05", value: null },
      { gridId: "g1", date: "2026-12-06", value: null },
      { gridId: "g1", date: "2026-12-07", value: null },
    ];

    const p = computeChallengeProgress(
      makeChallenge({ mode: "streak", target_value: 4, unit: "days" }),
      entries,
      gridNames,
      "2026-12-10"
    );
    expect(p.currentValue).toBe(4);
    expect(p.percent).toBe(100);
    expect(p.completed).toBe(true);
    expect(p.status).toBe("completed");
  });

  it("calculates sum mode across all active grids and flags ended challenges", () => {
    const entries: ChallengeEntrySource[] = [
      { gridId: "g1", date: "2026-12-01", value: 2.5 },
      { gridId: "g1", date: "2026-12-02", value: 3 },
      { gridId: "g2", date: "2026-12-02", value: 1.5 },
      { gridId: "g2", date: "2026-12-03", value: null }, // counts as 1 fallback
    ];

    const p = computeChallengeProgress(
      makeChallenge({ grid_id: null, mode: "sum", target_value: 10, unit: "hrs" }),
      entries,
      gridNames,
      "2027-01-05"
    );
    expect(p.currentValue).toBe(8);
    expect(p.percent).toBe(80);
    expect(p.completed).toBe(false);
    expect(p.status).toBe("ended");
    expect(p.gridName).toBe("All active grids");
  });
});
