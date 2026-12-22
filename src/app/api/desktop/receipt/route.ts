import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getUserFromBearerHeader } from "@/lib/auth";
import { compilePeriodReceipt, getOrCompileDailySlip } from "@/lib/data";
import { addDaysIso } from "@/lib/gamification";
import { renderDailySlipPng, renderPeriodReceiptPng } from "@/lib/og-renderer";
import { getTodayIso, type WidgetPeriod, type WidgetThemeId } from "@/lib/palette";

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

function computeDayOfYear(iso: string): number {
  const parts = iso.split("-").map(Number);
  const y = parts[0] || 2026;
  const m = (parts[1] || 1) - 1;
  const d = parts[2] || 1;
  return Math.floor((Date.UTC(y, m, d) - Date.UTC(y, 0, 1)) / 86_400_000) + 1;
}

export async function GET(req: Request) {
  const user = await getUserFromBearerHeader(req);
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const url = new URL(req.url);
  const format = url.searchParams.get("format") === "json" ? "json" : "png";
  const mode = url.searchParams.get("mode") === "period" ? "period" : "daily";
  const periodParam = url.searchParams.get("period");
  const period: WidgetPeriod =
    periodParam === "month" || periodParam === "year" ? periodParam : "week";
  const rawTheme = (url.searchParams.get("theme") ?? "library_card") as WidgetThemeId;
  const theme: WidgetThemeId = VALID_THEMES.has(rawTheme) ? rawTheme : "library_card";
  const forceThermal = url.searchParams.get("thermal") === "1";

  const todayIso = getTodayIso(user.timezone);
  const rawDate = url.searchParams.get("date");
  const dateIso =
    rawDate === "yesterday"
      ? addDaysIso(todayIso, -1)
      : rawDate && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)
        ? rawDate
        : todayIso;

  if (format === "json") {
    if (mode === "period") {
      const receipt = await compilePeriodReceipt(user, period, null);
      return NextResponse.json(
        { mode: "period", period, receipt },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    const slip = await getOrCompileDailySlip(user, dateIso);
    return NextResponse.json(
      {
        mode: "daily",
        date: dateIso,
        dayOfYear: computeDayOfYear(dateIso),
        number: slip.number,
        title: slip.title,
        completionPercent: slip.completionPercent,
        completedCount: slip.completedCount,
        totalGrids: slip.totalGrids,
        streak: slip.streak,
        recordedSummary: slip.recordedSummary,
        weather: slip.weather,
        quote: slip.quote,
        author: slip.author,
        todayGrids: slip.todayGrids,
        challenges: slip.challenges,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  const png =
    mode === "period"
      ? await renderPeriodReceiptPng(
          await compilePeriodReceipt(user, period, null),
          theme,
          "md",
          forceThermal
        )
      : await renderDailySlipPng(
          await getOrCompileDailySlip(user, dateIso),
          theme,
          "md",
          forceThermal
        );

  const etag = `"${crypto.createHash("sha256").update(png).digest("hex").slice(0, 32)}"`;
  const ifNoneMatch = req.headers.get("if-none-match");
  if (ifNoneMatch && ifNoneMatch.trim() === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: {
        ETag: etag,
        "Cache-Control": "private, max-age=0, must-revalidate",
      },
    });
  }

  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      ETag: etag,
      "Cache-Control": "private, max-age=0, must-revalidate",
    },
  });
}
