import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { compilePeriodReceipt, getOrCompileDailySlip } from "@/lib/data";
import { renderDailySlipPng, renderPeriodReceiptPng } from "@/lib/og-renderer";
import type { WidgetPeriod, WidgetThemeId } from "@/lib/palette";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_THEMES = new Set<WidgetThemeId>([
  "library_card",
  "pastel_pixels",
  "midnight",
  "thermal_bw",
  "sticky_yellow",
  "sticky_pink",
  "sticky_mint",
  "sticky_sky",
]);

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const mode = url.searchParams.get("mode") === "period" ? "period" : "daily";
  const date = url.searchParams.get("date") ?? undefined;
  const periodParam = url.searchParams.get("period");
  const period: WidgetPeriod =
    periodParam === "month" || periodParam === "year" ? periodParam : "week";
  const rawTheme = (url.searchParams.get("theme") ?? "library_card") as WidgetThemeId;
  const theme: WidgetThemeId = VALID_THEMES.has(rawTheme) ? rawTheme : "library_card";
  const forceThermal = url.searchParams.get("thermal") === "1";
  const gridId = url.searchParams.get("gridId") || null;

  let png: Buffer;
  let filename: string;

  if (mode === "period") {
    const receipt = await compilePeriodReceipt(user, period, gridId);
    png = await renderPeriodReceiptPng(receipt, theme, "md", forceThermal);
    filename = `dayslip-${period}${forceThermal ? "-thermal-384" : ""}.png`;
  } else {
    const slip = await getOrCompileDailySlip(user, date);
    png = await renderDailySlipPng(slip, theme, "md", forceThermal);
    filename = `dayslip-${slip.date}${forceThermal ? "-thermal-384" : ""}.png`;
  }

  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
