import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth";
import {
  closeDb,
  createChallenge,
  createDesktopToken,
  createGrid,
  createShareLink,
  createUser,
  getActiveShareLinkBySlug,
  getPublicChallengeBySlug,
  initDb,
  listChallengesByUser,
  revokeDesktopToken,
  revokeShareLink,
  setDayEntry,
  verifyDesktopToken,
} from "@/lib/db";
import { computeGamification, XP_PER_CHALLENGE } from "@/lib/gamification";
import { isLeapYear } from "@/lib/palette";
import { checkRateLimit, resetRateLimitStore } from "@/lib/rate-limit";
import { buildPeriodReceiptData } from "@/lib/receipt";

describe("security, tokens, sharing & leap years", () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dayslip-sec-"));
    process.env.DAYSLIP_DATA_DIR = tmpDir;
    delete process.env.DATABASE_URL;
    await closeDb();
    await initDb();
  });

  afterAll(async () => {
    await closeDb();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    delete process.env.DAYSLIP_DATA_DIR;
  });

  it("enforces sliding-window rate limiting and resets cleanly", () => {
    resetRateLimitStore();
    expect(checkRateLimit("login:a", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("login:a", 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit("login:a", 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(checkRateLimit("login:b", 2, 60_000).allowed).toBe(true);
    resetRateLimitStore();
    expect(checkRateLimit("login:a", 2, 60_000).allowed).toBe(true);
  });

  it("isolates users, hashes/revokes desktop tokens, and revokes share links", async () => {
    const hash = await hashPassword("Dayslip#2026!");
    const alice = await createUser({ name: "Alice", email: "alice@sec.local", passwordHash: hash, timezone: "UTC" });
    const bob = await createUser({ name: "Bob", email: "bob@sec.local", passwordHash: hash, timezone: "UTC" });

    const dt = await createDesktopToken(alice.id, "Alice-PC");
    expect(dt.token.startsWith("ds_")).toBe(true);
    expect((await verifyDesktopToken(dt.token))?.id).toBe(alice.id);
    expect(await verifyDesktopToken("ds_invalid")).toBeNull();
    expect(await revokeDesktopToken(dt.id, bob.id)).toBe(false);
    expect(await revokeDesktopToken(dt.id, alice.id)).toBe(true);
    expect(await verifyDesktopToken(dt.token)).toBeNull();

    const aliceGrid = await createGrid({
      userId: alice.id,
      name: "Alice Secret",
      year: 2026,
      shape: "square",
      legend: [{ label: "Done", color: "#00C48C" }],
    });
    expect(await setDayEntry(aliceGrid.id, bob.id, "2026-12-20", aliceGrid.legend[0].id, "Spoofed")).toBe(false);
    expect(await setDayEntry(aliceGrid.id, alice.id, "2026-12-20", aliceGrid.legend[0].id, "Legit", 2.5)).toBe(true);

    const ch = await createChallenge({
      userId: alice.id,
      name: "30 Day Code",
      gridId: aliceGrid.id,
      mode: "days",
      targetValue: 30,
      unit: "days",
      startDate: "2026-12-01",
      endDate: "2026-12-30",
    });
    expect(await listChallengesByUser(bob.id)).toHaveLength(0);
    expect(await getPublicChallengeBySlug(ch.share_slug)).toBeNull();

    const link = await createShareLink({ userId: alice.id, kind: "receipt", targetId: "2026-12-20" });
    expect((await getActiveShareLinkBySlug(link.share_slug))?.target_id).toBe("2026-12-20");
    expect(await revokeShareLink(link.id, bob.id)).toBe(false);
    expect(await revokeShareLink(link.id, alice.id)).toBe(true);
    expect(await getActiveShareLinkBySlug(link.share_slug)).toBeNull();
  });

  it("handles leap year 2024 (366 days) vs 2026 (365 days) and challenge XP rewards", () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2026)).toBe(false);

    const leap = buildPeriodReceiptData({
      title: "Leap Receipt",
      period: "year",
      todayIso: "2024-06-15",
      grids: [],
      allActiveDates: [],
    });
    expect(leap.totalDaysInPeriod).toBe(366);

    const normal = buildPeriodReceiptData({
      title: "Normal Receipt",
      period: "year",
      todayIso: "2026-06-15",
      grids: [],
      allActiveDates: [],
    });
    expect(normal.totalDaysInPeriod).toBe(365);

    const base = computeGamification(["2026-12-20"], "2026-12-20", 0);
    const withChallenge = computeGamification(["2026-12-20"], "2026-12-20", 2);
    expect(withChallenge.totalXp - base.totalXp).toBe(2 * XP_PER_CHALLENGE);
  });
});
