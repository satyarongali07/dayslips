import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword } from "@/lib/auth";
import {
  clearDayEntryChecked,
  closeDb,
  createDesktopToken,
  createGrid,
  createUser,
  hasIdempotencyKey,
  initDb,
  recordIdempotencyKey,
  revokeDesktopTokenByRaw,
  setDayEntryChecked,
  verifyDesktopToken,
} from "@/lib/db";

describe("desktop sync, idempotency, conflict detection & token expiry", () => {
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "dayslip-dsync-"));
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

  it("detects conflicts via baseUpdatedAt and allows explicit force override", async () => {
    const hash = await hashPassword("Dayslip#2026!");
    const user = await createUser({ name: "Sync User", email: "sync@test.local", passwordHash: hash, timezone: "UTC" });
    const grid = await createGrid({
      userId: user.id,
      name: "Reading",
      year: 2026,
      shape: "square",
      legend: [
        { label: "Deep", color: "#00C48C" },
        { label: "Light", color: "#FFC530" },
      ],
    });

    const r1 = await setDayEntryChecked({
      gridId: grid.id,
      userId: user.id,
      date: "2026-12-21",
      legendId: grid.legend[0].id,
      note: "Server edit",
      value: 20,
    });
    expect(r1.status).toBe("ok");

    const rConflict = await setDayEntryChecked({
      gridId: grid.id,
      userId: user.id,
      date: "2026-12-21",
      legendId: grid.legend[1].id,
      note: "Offline edit",
      value: 30,
      baseUpdatedAt: "2020-01-01T00:00:00.000Z",
    });
    expect(rConflict.status).toBe("conflict");
    if (rConflict.status === "conflict") {
      expect(rConflict.serverEntry?.note).toBe("Server edit");
      expect(rConflict.serverEntry?.value).toBe(20);
    }

    const rForce = await setDayEntryChecked({
      gridId: grid.id,
      userId: user.id,
      date: "2026-12-21",
      legendId: grid.legend[1].id,
      note: "Kept local",
      value: 30,
      baseUpdatedAt: "2020-01-01T00:00:00.000Z",
      force: true,
    });
    expect(rForce.status).toBe("ok");

    const uConflict = await clearDayEntryChecked({
      gridId: grid.id,
      userId: user.id,
      date: "2026-12-21",
      baseUpdatedAt: "2020-01-01T00:00:00.000Z",
    });
    expect(uConflict.status).toBe("conflict");

    const uOk = await clearDayEntryChecked({
      gridId: grid.id,
      userId: user.id,
      date: "2026-12-21",
      baseUpdatedAt: rForce.status === "ok" ? rForce.entry?.updated_at : undefined,
    });
    expect(uOk.status).toBe("ok");
  });

  it("tracks idempotency keys per user and enforces token expiry & raw revocation", async () => {
    const hash = await hashPassword("Dayslip#2026!");
    const u1 = await createUser({ name: "U1", email: "u1@dsync.local", passwordHash: hash, timezone: "UTC" });
    const u2 = await createUser({ name: "U2", email: "u2@dsync.local", passwordHash: hash, timezone: "UTC" });

    expect(await hasIdempotencyKey(u1.id, "idem-1")).toBe(false);
    await recordIdempotencyKey(u1.id, "idem-1");
    expect(await hasIdempotencyKey(u1.id, "idem-1")).toBe(true);
    expect(await hasIdempotencyKey(u2.id, "idem-1")).toBe(false);

    const expired = await createDesktopToken(u1.id, "Old-PC", -1);
    expect(await verifyDesktopToken(expired.token)).toBeNull();

    const valid = await createDesktopToken(u1.id, "New-PC", 30);
    expect((await verifyDesktopToken(valid.token))?.id).toBe(u1.id);
    expect(await revokeDesktopTokenByRaw(valid.token)).toBe(true);
    expect(await verifyDesktopToken(valid.token)).toBeNull();
  });
});
