import { describe, expect, it } from "vitest";
import {
  buildDailySlipData,
  buildPeriodReceiptData,
  computeBarcodeBars,
  computeTitleMarks,
  type GridSummaryInput,
} from "@/lib/receipt";

const sampleGrids: GridSummaryInput[] = [
  {
    id: "g1",
    name: "Daily Mood",
    year: 2026,
    shape: "square",
    legend: [
      { id: "l1", label: "Radiant", color: "#00C48C" },
      { id: "l2", label: "Calm", color: "#2F5BFF" },
    ],
    entries: [
      { date: "2026-12-18", legendId: "l1", note: "Great walk" },
      { date: "2026-12-19", legendId: "l2", note: "" },
      { date: "2026-12-20", legendId: "l1", note: "Shipped Dayslip" },
    ],
  },
  {
    id: "g2",
    name: "Focus",
    year: 2026,
    shape: "square",
    legend: [{ id: "f1", label: "All in", color: "#FF2E88" }],
    entries: [{ date: "2026-12-20", legendId: "f1", note: "" }],
  },
];

describe("receipt compiler", () => {
  it("compiles a daily slip directly from today's grid colours", () => {
    const slip = buildDailySlipData({
      title: "The Daily Issue",
      slipNumber: 7,
      dateIso: "2026-12-20",
      todayIso: "2026-12-20",
      weather: "Mumbai, 22 to 31°C, clear",
      quote: "How we spend our days is, of course, how we spend our lives.",
      book: "The Writing Life",
      author: "Annie Dillard",
      forText: "When a small day feels disposable.",
      prompt: "Which hour deserves your attention?",
      journalAnswer: "Morning deep work.",
      grids: sampleGrids,
      allActiveDates: ["2026-12-18", "2026-12-19", "2026-12-20"],
    });

    expect(slip.marks).toBe("D.I.");
    expect(slip.completedCount).toBe(2);
    expect(slip.totalGrids).toBe(2);
    expect(slip.streak).toBe(3);
    expect(slip.authorCall).toBe("DILLARD, A. · THE WRITING LIFE");
    expect(slip.todayGrids[0].label).toBe("Radiant");
    expect(slip.todayGrids[0].note).toBe("Shipped Dayslip");
    expect(slip.miniWeek).toHaveLength(7);
  });

  it("tallies period colours and percentages accurately for week, month, and year", () => {
    const wk = buildPeriodReceiptData({
      title: "Weekly Receipt",
      period: "week",
      todayIso: "2026-12-20",
      grids: [sampleGrids[0]],
      selectedGridId: "g1",
      allActiveDates: ["2026-12-18", "2026-12-19", "2026-12-20"],
    });

    expect(wk.daysColoured).toBe(3);
    expect(wk.tallies[0]).toMatchObject({ label: "Radiant", count: 2, percent: 67 });
    expect(wk.tallies[1]).toMatchObject({ label: "Calm", count: 1, percent: 33 });
    expect(wk.topLabel).toBe("Radiant");

    const mo = buildPeriodReceiptData({
      title: "Monthly Receipt",
      period: "month",
      todayIso: "2026-12-20",
      grids: sampleGrids,
      allActiveDates: ["2026-12-18", "2026-12-19", "2026-12-20"],
    });
    expect(mo.rangeLabel).toBe("DECEMBER 2026");
    expect(mo.daysColoured).toBe(3);
    expect(mo.pixelStrip).toHaveLength(28);

    const yr = buildPeriodReceiptData({
      title: "Yearly Receipt",
      period: "year",
      todayIso: "2026-12-20",
      grids: sampleGrids,
      allActiveDates: ["2026-12-18", "2026-12-19", "2026-12-20"],
    });
    expect(yr.rangeLabel).toBe("YEAR 2026");
    expect(yr.totalDaysInPeriod).toBe(365);
    expect(yr.pixelStrip).toHaveLength(30);
  });

  it("handles empty grid entries gracefully and computes title marks", () => {
    const empty = buildPeriodReceiptData({
      title: "My Desk Slip",
      period: "week",
      todayIso: "2026-12-20",
      grids: [],
      allActiveDates: [],
    });
    expect(empty.daysColoured).toBe(0);
    expect(empty.completionRate).toBe(0);
    expect(empty.tallies).toHaveLength(0);
    expect(empty.topLabel).toBe("No entries yet");

    expect(computeTitleMarks("The Daily Issue")).toBe("D.I.");
    expect(computeTitleMarks("A Morning Desk Note")).toBe("M.D.N.");
    expect(computeTitleMarks("")).toBe("S.");
  });

  it("produces deterministic SHA-1 barcode bars", () => {
    const a = computeBarcodeBars("DI72026-12-20");
    const b = computeBarcodeBars("DI72026-12-20");
    expect(a.length).toBeGreaterThan(10);
    expect(a).toEqual(b);
  });
});
