import fs from "node:fs";
import { NextResponse } from "next/server";
import { getInstallerFilePath, INSTALLER_FILENAME } from "@/lib/release";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const filePath = getInstallerFilePath();
  if (!fs.existsSync(filePath)) {
    return NextResponse.json(
      { error: "Windows installer has not been built yet." },
      { status: 404 }
    );
  }

  const buf = fs.readFileSync(filePath);
  return new NextResponse(new Uint8Array(buf), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.microsoft.portable-executable",
      "Content-Disposition": `attachment; filename="${INSTALLER_FILENAME}"`,
      "Content-Length": String(buf.length),
      "Cache-Control": "public, max-age=3600",
    },
  });
}
