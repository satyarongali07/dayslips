import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getWidgetByToken } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function escapeSingleQuotedPs(val: string): string {
  return val.replace(/'/g, "''");
}

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { token } = await context.params;
  const widget = await getWidgetByToken(token);
  if (!widget || widget.user_id !== user.id) {
    return NextResponse.json({ error: "Widget not found" }, { status: 404 });
  }

  const origin = new URL(req.url).origin;
  const widgetUrl = `${origin}/w/${widget.token}.png`;
  const appUrl = `${origin}/journals`;
  const safeName =
    widget.name.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 32) || "widget";

  // Reuse the canonical desktop-widget/DayslipWidget.ps1 template and inject
  // this widget's URL, AppUrl, and WidgetName defaults so both stay 100% synced.
  const templatePath = path.join(
    process.cwd(),
    "desktop-widget",
    "DayslipWidget.ps1"
  );
  const template = fs.readFileSync(templatePath, "utf8");

  const personalized = template.replace(
    /param\([\s\S]*?\)\r?\n/,
    `# Generated for ${user.name.replace(/[\r\n]+/g, " ")} (${widget.name.replace(/[\r\n]+/g, " ")})
param(
    [string]$WidgetUrl = '${escapeSingleQuotedPs(widgetUrl)}',
    [string]$AppUrl = '${escapeSingleQuotedPs(appUrl)}',
    [string]$WidgetName = '${escapeSingleQuotedPs(widget.name)}',
    [int]$RefreshSeconds = 60
)\n`
  );

  return new NextResponse(personalized, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Content-Disposition": `attachment; filename="DayslipWidget-${safeName}.ps1"`,
      "Cache-Control": "no-store",
    },
  });
}
