import { NextResponse } from "next/server";
import { compilePeriodReceipt, getOrCompileDailySlip } from "@/lib/data";
import { getGridById, getUserById, getWidgetByToken, listAllActiveDates } from "@/lib/db";
import { computeGamification } from "@/lib/gamification";
import {
  renderDailySlipPng,
  renderPeriodReceiptPng,
  renderStreakCardPng,
  renderYearGridPng,
} from "@/lib/og-renderer";
import { getTodayIso } from "@/lib/palette";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  context: { params: Promise<{ token: string }> }
) {
  const { token: raw } = await context.params;
  const wantsJson = raw.endsWith(".json");
  const wantsPng = raw.endsWith(".png");
  const token = raw.replace(/\.(png|json)$/i, "");

  const widget = await getWidgetByToken(token);
  if (!widget) {
    return NextResponse.json({ error: "Widget not found" }, { status: 404 });
  }

  const user = await getUserById(widget.user_id);
  if (!user) {
    return NextResponse.json({ error: "Owner not found" }, { status: 404 });
  }

  const url = new URL(req.url);
  const forceThermal = url.searchParams.get("thermal") === "1";

  if (wantsJson) {
    if (widget.kind === "daily_slip") {
      const slip = await getOrCompileDailySlip(user);
      const safeSlip = {
        ...slip,
        journalAnswer: "",
        todayGrids: slip.todayGrids.map((g) => ({ ...g, note: "" })),
      };
      return NextResponse.json(
        { kind: widget.kind, theme: widget.theme, size: widget.size, data: safeSlip },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    if (widget.kind === "period_receipt") {
      const receipt = await compilePeriodReceipt(user, widget.period, widget.grid_id);
      return NextResponse.json(
        { kind: widget.kind, theme: widget.theme, size: widget.size, data: receipt },
        { headers: { "Cache-Control": "no-store" } }
      );
    }
    const todayIso = getTodayIso(user.timezone);
    const gam = computeGamification(await listAllActiveDates(user.id), todayIso);
    const grid = widget.grid_id ? await getGridById(widget.grid_id) : null;
    return NextResponse.json(
      {
        kind: widget.kind,
        theme: widget.theme,
        size: widget.size,
        gamification: gam,
        grid: grid
          ? {
              name: grid.name,
              year: grid.year,
              entriesCount: grid.entries.length,
            }
          : null,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!wantsPng && !wantsJson) {
    return NextResponse.json(
      { error: "Append .png or .json to the widget token." },
      { status: 400 }
    );
  }

  let png: Buffer;
  if (widget.kind === "daily_slip") {
    const slip = await getOrCompileDailySlip(user);
    png = await renderDailySlipPng(slip, widget.theme, widget.size, forceThermal);
  } else if (widget.kind === "period_receipt") {
    const receipt = await compilePeriodReceipt(user, widget.period, widget.grid_id);
    png = await renderPeriodReceiptPng(receipt, widget.theme, widget.size, forceThermal);
  } else if (widget.kind === "streak_card") {
    const slip = await getOrCompileDailySlip(user);
    const todayIso = getTodayIso(user.timezone);
    const gam = computeGamification(await listAllActiveDates(user.id), todayIso);
    png = await renderStreakCardPng(
      user.name,
      gam,
      slip.miniWeek,
      widget.theme,
      widget.size,
      forceThermal
    );
  } else {
    const grid = widget.grid_id ? await getGridById(widget.grid_id) : null;
    const entriesMap = new Map<string, string>();
    if (grid) {
      const legMap = new Map(grid.legend.map((l) => [l.id, l.color]));
      for (const e of grid.entries) {
        const c = legMap.get(e.legend_id);
        if (c) entriesMap.set(e.date, c);
      }
    }
    png = await renderYearGridPng(
      grid?.name ?? widget.name,
      grid?.year ?? new Date().getFullYear(),
      entriesMap,
      widget.theme,
      widget.size,
      forceThermal
    );
  }

  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "no-store",
    },
  });
}
