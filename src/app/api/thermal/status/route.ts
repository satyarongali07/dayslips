import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const root = path.join(os.homedir(), "MorningSlips");
  const inboxDir = path.join(root, "inbox");
  const printedDir = path.join(root, "printed");
  const watcherInstalled = fs.existsSync(path.join(root, "watch.py"));

  const listPngs = (dir: string) => {
    try {
      if (!fs.existsSync(dir)) return [];
      return fs
        .readdirSync(dir)
        .filter((n) => n.toLowerCase().endsWith(".png") && !n.startsWith("."))
        .sort()
        .reverse()
        .slice(0, 6);
    } catch {
      return [];
    }
  };

  const inboxFiles = listPngs(inboxDir);
  const printedFiles = listPngs(printedDir);

  return NextResponse.json(
    {
      watcherInstalled,
      inboxDir,
      inboxCount: inboxFiles.length,
      inboxFiles,
      printedFiles,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}
