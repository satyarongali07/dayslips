import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword, validatePassword, verifyPassword } from "@/lib/auth";
import {
  clearDayEntry,
  closeDb,
  createGrid,
  createUser,
  createWidget,
  deleteWidget,
  getDatabaseDriver,
  getPublicGridBySlug,
  getSlipByDate,
  getUserByEmail,
  getWidgetByToken,
  initDb,
  listAllActiveDates,
  listGridsByUser,
  listWidgetsByUser,
  saveSlipJournalAnswer,
  setDayEntry,
  toPgSql,
  updateGrid,
  updateUserProfile,
  upsertSlip,
} from "@/lib/db";

function assertPlainObject(val: unknown) {
  expect(val).not.toBeNull();
  expect(typeof val).toBe("object");
  expect(Object.getPrototypeOf(val)).toBe(Object.prototype);
}

describe("db + auth integration", () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dayslip-test-"));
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

  it("translates positional ? placeholders to CockroachDB $N while preserving quoted literals", () => {
    expect(getDatabaseDriver()).toBe("sqlite");
    expect(
      toPgSql("SELECT * FROM users WHERE email = ? AND bio != 'why?' AND city = ?")
    ).toBe("SELECT * FROM users WHERE email = $1 AND bio != 'why?' AND city = $2");
    expect(toPgSql("SELECT 'it''s ?' AS x, id FROM grids WHERE id = ?")).toBe(
      "SELECT 'it''s ?' AS x, id FROM grids WHERE id = $1"
    );
  });

  it("validates 5-rule password constraints and hashes/verifies with bcrypt", async () => {
    expect(validatePassword("short").valid).toBe(false);
    expect(validatePassword("lowercase1!").valid).toBe(false);
    expect(validatePassword("UPPERCASE1!").valid).toBe(false);
    expect(validatePassword("NoNumber!!").valid).toBe(false);
    expect(validatePassword("NoSymbol123").valid).toBe(false);
    expect(validatePassword("A1!a" + "x".repeat(70)).valid).toBe(false);

    const ok = validatePassword("Dayslip#2026!");
    expect(ok.valid).toBe(true);

    const hash = await hashPassword("Dayslip#2026!");
    expect(await verifyPassword("Dayslip#2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword!", hash)).toBe(false);
  });

  it("seeds starter grids & widgets and returns strictly plain objects (RSC-safe)", async () => {
    const hash = await hashPassword("Dayslip#2026!");
    const user = await createUser({
      name: "Integration Tester",
      email: "tester@dayslip.local",
      passwordHash: hash,
      timezone: "Asia/Kolkata",
    });

    assertPlainObject(user);
    expect(user.handwriting_font).toBe("amatic_pompiere");

    const found = await getUserByEmail("TESTER@dayslip.local");
    assertPlainObject(found);
    expect(found?.id).toBe(user.id);

    const grids = await listGridsByUser(user.id);
    expect(grids).toHaveLength(2);
    for (const grid of grids) {
      assertPlainObject(grid);
      for (const leg of grid.legend) assertPlainObject(leg);
    }

    const widgets = await listWidgetsByUser(user.id);
    expect(widgets).toHaveLength(2);
    expect(widgets.some((w) => w.theme === "sticky_yellow")).toBe(true);
    for (const w of widgets) assertPlainObject(w);
  });

  it("handles grid entries, notes, public sharing, slips, profile & widgets lifecycle", async () => {
    const user = (await getUserByEmail("tester@dayslip.local"))!;
    const grid = await createGrid({
      userId: user.id,
      name: "Reading Days",
      year: 2026,
      shape: "round",
      legend: [
        { label: "Read 1h+", color: "#00C48C" },
        { label: "Skimmed", color: "#FFC530" },
      ],
    });
    assertPlainObject(grid);

    // Private by default
    expect(await getPublicGridBySlug(grid.share_slug)).toBeNull();

    // Paint and verify note & active dates
    expect(
      await setDayEntry(grid.id, user.id, "2026-12-20", grid.legend[0].id, "Finished chapter 4")
    ).toBe(true);
    expect(await listAllActiveDates(user.id)).toContain("2026-12-20");

    // Toggle public share ON
    const updated = await updateGrid(grid.id, user.id, { isPublic: true });
    expect(updated?.is_public).toBe(1);
    const pub = await getPublicGridBySlug(grid.share_slug);
    assertPlainObject(pub);
    expect(pub?.entries[0].note).toBe("Finished chapter 4");

    // Clear day entry
    expect(await clearDayEntry(grid.id, user.id, "2026-12-20")).toBe(true);
    expect(await listAllActiveDates(user.id)).not.toContain("2026-12-20");

    // Slip & journal answer
    const slip = await upsertSlip({
      userId: user.id,
      date: "2026-12-20",
      number: 1,
      weather: "Mumbai, 22 to 31°C, clear",
      quote: "Start where you are.",
      book: "Days of Grace",
      author: "Arthur Ashe",
      forText: "When energy is low.",
      prompt: "What small win counts today?",
    });
    assertPlainObject(slip);
    expect(await saveSlipJournalAnswer(user.id, "2026-12-20", "Finished end-to-end tests.")).toBe(
      true
    );
    const reloadedSlip = await getSlipByDate(user.id, "2026-12-20");
    assertPlainObject(reloadedSlip);
    expect(reloadedSlip?.journal_answer).toBe("Finished end-to-end tests.");

    // Profile update persists handwriting_font & slip_title
    const profile = await updateUserProfile(user.id, {
      city: "Mumbai",
      slip_title: "MY DESK SLIP",
      handwriting_font: "calligraffitti",
    });
    assertPlainObject(profile);
    expect(profile?.city).toBe("Mumbai");
    expect(profile?.slip_title).toBe("MY DESK SLIP");
    expect(profile?.handwriting_font).toBe("calligraffitti");

    // Widget CRUD
    const w = await createWidget({
      userId: user.id,
      name: "Desk Streak",
      kind: "streak_card",
      period: "week",
      gridId: grid.id,
      theme: "sticky_mint",
      size: "sm",
    });
    assertPlainObject(w);
    expect((await getWidgetByToken(w.token))?.name).toBe("Desk Streak");
    expect(await deleteWidget(w.id, user.id)).toBe(true);
    expect(await getWidgetByToken(w.token)).toBeNull();
  });
});
