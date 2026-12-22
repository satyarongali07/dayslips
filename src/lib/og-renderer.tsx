import fs from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og";
import type { GamificationState } from "./gamification";
import { WIDGET_THEMES, type WidgetSize, type WidgetThemeId } from "./palette";
import type { DailySlipModel, PeriodReceiptModel } from "./receipt";
import { convertPngToThermal1Bit, THERMAL_WIDTH } from "./thermal";

type OgFont = {
  name: string;
  data: Buffer;
  weight: 400 | 700;
  style: "normal";
};

const g = globalThis as unknown as { __dayslipFonts?: OgFont[] };

function loadFonts(): OgFont[] {
  if (g.__dayslipFonts) return g.__dayslipFonts;
  const fontsDir = path.join(process.cwd(), "public", "fonts");
  const fonts: OgFont[] = [];
  const tryLoad = (file: string, name: string, weight: 400 | 700) => {
    const p = path.join(fontsDir, file);
    if (fs.existsSync(p)) {
      fonts.push({ name, data: fs.readFileSync(p), weight, style: "normal" });
    }
  };
  tryLoad("SpecialElite.woff", "Special Elite", 400);
  tryLoad("CourierPrime-Regular.woff", "Courier Prime", 400);
  tryLoad("CourierPrime-Bold.woff", "Courier Prime", 700);
  g.__dayslipFonts = fonts;
  return fonts;
}

function getDimensions(kind: "daily_slip" | "period_receipt" | "year_grid" | "streak_card", size: WidgetSize, thermal: boolean) {
  if (thermal) {
    if (kind === "daily_slip") return { width: THERMAL_WIDTH, height: 820 };
    if (kind === "period_receipt") return { width: THERMAL_WIDTH, height: 640 };
    if (kind === "streak_card") return { width: THERMAL_WIDTH, height: 320 };
    return { width: THERMAL_WIDTH, height: 380 };
  }
  const scale = size === "sm" ? 0.85 : size === "lg" ? 1.15 : 1;
  if (kind === "daily_slip") return { width: Math.round(420 * scale), height: Math.round(780 * scale) };
  if (kind === "period_receipt") return { width: Math.round(420 * scale), height: Math.round(620 * scale) };
  if (kind === "streak_card") return { width: Math.round(420 * scale), height: Math.round(250 * scale) };
  return { width: Math.round(640 * scale), height: Math.round(360 * scale) };
}

async function finalize(res: ImageResponse, thermal: boolean): Promise<Buffer> {
  const arr = await res.arrayBuffer();
  const buf = Buffer.from(arr);
  return thermal ? convertPngToThermal1Bit(buf) : buf;
}

export async function renderDailySlipPng(
  slip: DailySlipModel,
  themeId: WidgetThemeId,
  size: WidgetSize = "md",
  forceThermal = false
): Promise<Buffer> {
  const thermal = forceThermal || themeId === "thermal_bw";
  const theme = WIDGET_THEMES[thermal ? "thermal_bw" : themeId];
  const { width, height } = getDimensions("daily_slip", size, thermal);
  const fonts = loadFonts();
  const barWidth = width - 48;

  const res = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: theme.surface,
          color: theme.ink,
          padding: theme.isSticky && !thermal ? "34px 20px 20px 20px" : 20,
          border:
            theme.isSticky && !thermal
              ? "2px solid rgba(31,33,71,0.22)"
              : `4px solid ${theme.border}`,
          fontFamily: "Courier Prime",
          position: "relative",
        }}
      >
        {theme.isSticky && !thermal && theme.headerBand ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 24,
              backgroundColor: theme.headerBand,
            }}
          />
        ) : null}
        {/* Title Header */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            borderBottom: `3px solid ${theme.border}`,
            paddingBottom: 10,
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontFamily: "Special Elite",
              fontSize: width < 400 ? 25 : 28,
              letterSpacing: 1,
            }}
          >
            {slip.title}
          </div>
          <div
            style={{
              width: "100%",
              height: 1,
              backgroundColor: theme.border,
              marginTop: 6,
            }}
          />
        </div>

        {/* Slip number & due stamp */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 17, fontWeight: 700 }}>
              {`SLIP No. ${String(slip.number).padStart(3, "0")}`}
            </div>
            <div style={{ fontSize: 14, color: theme.muted, marginTop: 2 }}>
              {slip.weekday}
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              border: `3px solid ${theme.stampColor}`,
              padding: "4px 10px",
              transform: "rotate(5deg)",
            }}
          >
            <div style={{ fontSize: 11, fontWeight: 700, color: theme.stampColor }}>
              DATE DUE
            </div>
            <div
              style={{
                fontFamily: "Special Elite",
                fontSize: 18,
                color: theme.stampColor,
              }}
            >
              {slip.stampDate}
            </div>
          </div>
        </div>

        {/* Today's Grids Result */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderTop: `2px solid ${theme.border}`,
            paddingTop: 10,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              marginBottom: 8,
            }}
          >
            <div style={{ fontSize: 15, fontWeight: 700 }}>TODAY&apos;S GRIDS</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: theme.muted }}>
              {`${slip.completedCount}/${slip.totalGrids} · ${slip.completionPercent}%`}
            </div>
          </div>
          {slip.weather ? (
            <div style={{ fontSize: 14, marginBottom: 8, color: theme.muted }}>
              {slip.weather}
            </div>
          ) : null}
          {slip.todayGrids.slice(0, 5).map((g) => (
            <div
              key={g.gridId}
              style={{
                display: "flex",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 6,
              }}
            >
              <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
                <div
                  style={{
                    width: 14,
                    height: 14,
                    marginRight: 8,
                    backgroundColor: g.done ? (thermal ? "#000000" : g.color) : "#FFFFFF",
                    border: `2px solid ${theme.ink}`,
                  }}
                />
                <div style={{ fontSize: 15 }}>{g.gridName.slice(0, 18)}</div>
              </div>
              <div style={{ fontSize: 14, fontWeight: 700 }}>
                {g.done && g.value !== null && g.value > 0
                  ? `${g.label.slice(0, 10)} (${g.value})`
                  : g.label.slice(0, 16)}
              </div>
            </div>
          ))}
          {slip.recordedSummary ? (
            <div style={{ fontSize: 12, color: theme.muted, marginTop: 2 }}>
              {`LOGGED: ${slip.recordedSummary.slice(0, 40)}`}
            </div>
          ) : null}
        </div>

        {/* Streak & Mini Week */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: `2px dashed ${theme.border}`,
            borderBottom: `2px solid ${theme.border}`,
            paddingTop: 10,
            paddingBottom: 10,
            marginBottom: 14,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 15, fontWeight: 700 }}>
              {`STREAK: ${slip.streak} ${slip.streak === 1 ? "DAY" : "DAYS"}`}
            </div>
            <div style={{ fontSize: 13, color: theme.muted, marginTop: 2 }}>
              {`LVL ${slip.level} · ${slip.xpInLevel}/${slip.xpForNextLevel} XP`}
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "row", gap: 4 }}>
            {slip.miniWeek.map((d) => (
              <div
                key={d.date}
                style={{
                  width: 18,
                  height: 18,
                  border: `2px solid ${theme.ink}`,
                  backgroundColor: d.color
                    ? thermal
                      ? "#000000"
                      : d.color
                    : theme.emptyCell,
                  borderRadius: 3,
                }}
              />
            ))}
          </div>
        </div>

        {/* Borrowed Line */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontFamily: "Special Elite",
              fontSize: width < 400 ? 19 : 21,
              lineHeight: 1.32,
              marginBottom: 8,
            }}
          >
            {`“${slip.quote}”`}
          </div>
          <div style={{ fontSize: 12, color: theme.muted, fontWeight: 700 }}>
            {slip.authorCall}
          </div>
        </div>

        {/* What it's for */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderTop: `2px dashed ${theme.border}`,
            paddingTop: 10,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
            WHAT IT&apos;S FOR
          </div>
          <div style={{ fontSize: 15, lineHeight: 1.35 }}>{slip.forText}</div>
        </div>

        {/* Journal Prompt */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderTop: `2px dashed ${theme.border}`,
            paddingTop: 10,
            marginBottom: 14,
            flexGrow: 1,
          }}
        >
          <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>
            WRITE BEFORE YOU RETURN IT
          </div>
          <div style={{ fontSize: 15, lineHeight: 1.35, marginBottom: 8 }}>
            {slip.prompt}
          </div>
          {slip.journalAnswer ? (
            <div style={{ fontSize: 14, color: theme.muted, lineHeight: 1.35 }}>
              {slip.journalAnswer.slice(0, 120)}
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 12 }}>
              <div style={{ width: "100%", height: 1, backgroundColor: theme.ink }} />
              <div style={{ width: "100%", height: 1, backgroundColor: theme.ink }} />
              <div style={{ width: "100%", height: 1, backgroundColor: theme.ink }} />
            </div>
          )}
        </div>

        {/* Barcode Footer */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            marginTop: "auto",
          }}
        >
          <div
            style={{
              display: "flex",
              position: "relative",
              width: barWidth,
              height: 30,
              overflow: "hidden",
            }}
          >
            {slip.barcodeBars
              .filter((b) => b.x < barWidth)
              .map((b, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: b.x,
                    top: 0,
                    width: Math.min(b.w, barWidth - b.x),
                    height: 30,
                    backgroundColor: theme.ink,
                  }}
                />
              ))}
          </div>
          <div style={{ fontSize: 12, marginTop: 6, fontWeight: 700 }}>
            {slip.barcodeCode}
          </div>
        </div>
      </div>
    ),
    { width, height, fonts }
  );

  return finalize(res, thermal);
}

export async function renderPeriodReceiptPng(
  receipt: PeriodReceiptModel,
  themeId: WidgetThemeId,
  size: WidgetSize = "md",
  forceThermal = false
): Promise<Buffer> {
  const thermal = forceThermal || themeId === "thermal_bw";
  const theme = WIDGET_THEMES[thermal ? "thermal_bw" : themeId];
  const { width, height } = getDimensions("period_receipt", size, thermal);
  const fonts = loadFonts();
  const barWidth = width - 48;

  const res = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: theme.surface,
          color: theme.ink,
          padding: theme.isSticky && !thermal ? "34px 20px 20px 20px" : 20,
          border:
            theme.isSticky && !thermal
              ? "2px solid rgba(31,33,71,0.22)"
              : `4px solid ${theme.border}`,
          fontFamily: "Courier Prime",
          position: "relative",
        }}
      >
        {theme.isSticky && !thermal && theme.headerBand ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 24,
              backgroundColor: theme.headerBand,
            }}
          />
        ) : null}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            borderBottom: `3px solid ${theme.border}`,
            paddingBottom: 10,
            marginBottom: 12,
          }}
        >
          <div style={{ fontFamily: "Special Elite", fontSize: 25 }}>
            {receipt.title}
          </div>
          <div style={{ fontSize: 13, color: theme.muted, marginTop: 4 }}>
            {`${receipt.gridName.toUpperCase()} · ${receipt.rangeLabel}`}
          </div>
        </div>

        {/* Summary KPI row */}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            marginBottom: 14,
            borderBottom: `2px dashed ${theme.border}`,
            paddingBottom: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 11, color: theme.muted }}>COLOURED</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{`${receipt.daysColoured}d`}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <div style={{ fontSize: 11, color: theme.muted }}>RATE</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{`${receipt.completionRate}%`}</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <div style={{ fontSize: 11, color: theme.muted }}>STREAK</div>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{`${receipt.streak}d`}</div>
          </div>
        </div>

        {/* Colour Tallies */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            marginBottom: 14,
            flexGrow: 1,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 8,
              color: theme.muted,
            }}
          >
            <div>COLOUR / LABEL</div>
            <div>QTY · SHARE</div>
          </div>
          {receipt.tallies.length === 0 ? (
            <div style={{ fontSize: 14, color: theme.muted, marginTop: 12 }}>
              No days coloured in this period yet.
            </div>
          ) : (
            receipt.tallies.slice(0, 6).map((t, idx) => (
              <div
                key={`${t.color}-${t.label}-${idx}`}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  marginBottom: 10,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 4,
                  }}
                >
                  <div style={{ display: "flex", flexDirection: "row", alignItems: "center" }}>
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        marginRight: 8,
                        backgroundColor: thermal ? "#000000" : t.color,
                        border: `1.5px solid ${theme.ink}`,
                      }}
                    />
                    <div style={{ fontSize: 15 }}>{t.label.slice(0, 18)}</div>
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>
                    {`${t.count}x · ${t.percent}%`}
                  </div>
                </div>
                <div
                  style={{
                    display: "flex",
                    width: "100%",
                    height: 8,
                    backgroundColor: thermal ? "#FFFFFF" : theme.emptyCell,
                    border: `1px solid ${theme.ink}`,
                  }}
                >
                  <div
                    style={{
                      width: `${Math.max(4, t.percent)}%`,
                      height: "100%",
                      backgroundColor: thermal ? "#000000" : t.color,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        {/* Pixel strip */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            borderTop: `2px dashed ${theme.border}`,
            paddingTop: 10,
            marginBottom: 12,
          }}
        >
          <div style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
            {`TOP COLOUR: ${receipt.topLabel.toUpperCase()} · LVL ${receipt.level} · ${receipt.totalXp} XP`}
          </div>
          <div style={{ display: "flex", flexDirection: "row", flexWrap: "wrap", gap: 3 }}>
            {receipt.pixelStrip.map((p) => (
              <div
                key={p.date}
                style={{
                  width: 14,
                  height: 14,
                  border: `1px solid ${theme.ink}`,
                  backgroundColor: p.color
                    ? thermal
                      ? "#000000"
                      : p.color
                    : theme.emptyCell,
                }}
              />
            ))}
          </div>
        </div>

        {/* Barcode */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div
            style={{
              display: "flex",
              position: "relative",
              width: barWidth,
              height: 28,
              overflow: "hidden",
            }}
          >
            {receipt.barcodeBars
              .filter((b) => b.x < barWidth)
              .map((b, i) => (
                <div
                  key={i}
                  style={{
                    position: "absolute",
                    left: b.x,
                    top: 0,
                    width: Math.min(b.w, barWidth - b.x),
                    height: 28,
                    backgroundColor: theme.ink,
                  }}
                />
              ))}
          </div>
          <div style={{ fontSize: 11, marginTop: 6, fontWeight: 700 }}>
            {receipt.barcodeCode}
          </div>
        </div>
      </div>
    ),
    { width, height, fonts }
  );

  return finalize(res, thermal);
}

export async function renderStreakCardPng(
  userName: string,
  gam: GamificationState,
  miniWeek: { date: string; dayLetter: string; color: string | null }[],
  themeId: WidgetThemeId,
  size: WidgetSize = "md",
  forceThermal = false
): Promise<Buffer> {
  const thermal = forceThermal || themeId === "thermal_bw";
  const theme = WIDGET_THEMES[thermal ? "thermal_bw" : themeId];
  const { width, height } = getDimensions("streak_card", size, thermal);
  const fonts = loadFonts();
  const xpPct = Math.min(100, Math.round((gam.xpInLevel / gam.xpForNextLevel) * 100));

  const res = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: theme.surface,
          color: theme.ink,
          padding: theme.isSticky && !thermal ? "38px 24px 24px 24px" : 24,
          border:
            theme.isSticky && !thermal
              ? "2px solid rgba(31,33,71,0.22)"
              : `4px solid ${theme.border}`,
          fontFamily: "Courier Prime",
          position: "relative",
        }}
      >
        {theme.isSticky && !thermal && theme.headerBand ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 24,
              backgroundColor: theme.headerBand,
            }}
          />
        ) : null}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 13, color: theme.muted }}>
              {`${userName.toUpperCase()} · DAYSLIP`}
            </div>
            <div style={{ fontFamily: "Special Elite", fontSize: 32, marginTop: 2 }}>
              {`${gam.currentStreak} ${gam.currentStreak === 1 ? "DAY" : "DAYS"} STREAK`}
            </div>
          </div>
          <div
            style={{
              backgroundColor: theme.ink,
              color: theme.surface,
              padding: "6px 12px",
              borderRadius: 999,
              fontSize: 14,
              fontWeight: 700,
            }}
          >
            {`LVL ${gam.level}`}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "row",
              justifyContent: "space-between",
              fontSize: 12,
              fontWeight: 700,
              marginBottom: 6,
            }}
          >
            <div>XP PROGRESS</div>
            <div>{`${gam.xpInLevel}/${gam.xpForNextLevel} XP`}</div>
          </div>
          <div
            style={{
              display: "flex",
              width: "100%",
              height: 14,
              backgroundColor: theme.emptyCell,
              border: `2px solid ${theme.ink}`,
            }}
          >
            <div
              style={{
                width: `${Math.max(4, xpPct)}%`,
                height: "100%",
                backgroundColor: thermal ? "#000000" : theme.accent,
              }}
            />
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", flexDirection: "row", gap: 6 }}>
            {miniWeek.map((d) => (
              <div
                key={d.date}
                style={{
                  display: "flex",
                  width: 34,
                  height: 34,
                  alignItems: "center",
                  justifyContent: "center",
                  border: `2px solid ${theme.ink}`,
                  backgroundColor: d.color
                    ? thermal
                      ? "#000000"
                      : d.color
                    : theme.emptyCell,
                  color: d.color ? "#FFFFFF" : theme.muted,
                  fontSize: 12,
                  fontWeight: 700,
                  borderRadius: 6,
                }}
              >
                {d.dayLetter}
              </div>
            ))}
          </div>
          <div style={{ fontSize: 12, fontWeight: 700, color: theme.muted }}>
            {`${gam.unlockedBadges.length}/7 BADGES`}
          </div>
        </div>
      </div>
    ),
    { width, height, fonts }
  );

  return finalize(res, thermal);
}

export async function renderYearGridPng(
  gridName: string,
  year: number,
  entriesMap: Map<string, string>,
  themeId: WidgetThemeId,
  size: WidgetSize = "md",
  forceThermal = false
): Promise<Buffer> {
  const thermal = forceThermal || themeId === "thermal_bw";
  const theme = WIDGET_THEMES[thermal ? "thermal_bw" : themeId];
  const { width, height } = getDimensions("year_grid", size, thermal);
  const fonts = loadFonts();

  const cols = thermal ? 21 : 31;
  const rows = 12;
  const cellSize = Math.floor((width - 48 - (cols - 1) * 3) / cols);

  const res = new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: theme.surface,
          color: theme.ink,
          padding: theme.isSticky && !thermal ? "34px 20px 20px 20px" : 20,
          border:
            theme.isSticky && !thermal
              ? "2px solid rgba(31,33,71,0.22)"
              : `4px solid ${theme.border}`,
          fontFamily: "Courier Prime",
          position: "relative",
        }}
      >
        {theme.isSticky && !thermal && theme.headerBand ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: 24,
              backgroundColor: theme.headerBand,
            }}
          />
        ) : null}
        <div
          style={{
            display: "flex",
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <div style={{ fontFamily: "Special Elite", fontSize: 24 }}>
            {gridName.toUpperCase()}
          </div>
          <div style={{ fontSize: 14, fontWeight: 700, color: theme.muted }}>
            {`${year} · ${entriesMap.size} DAYS`}
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          {Array.from({ length: rows }, (_, m) => (
            <div key={m} style={{ display: "flex", flexDirection: "row", gap: 3 }}>
              {Array.from({ length: cols }, (_, dIdx) => {
                const day = dIdx + 1;
                const iso = `${year}-${String(m + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
                const color = entriesMap.get(iso);
                return (
                  <div
                    key={iso}
                    style={{
                      width: cellSize,
                      height: cellSize,
                      backgroundColor: color
                        ? thermal
                          ? "#000000"
                          : color
                        : theme.emptyCell,
                      border: `1px solid ${thermal ? "#000000" : theme.emptyCell}`,
                      borderRadius: 2,
                    }}
                  />
                );
              })}
            </div>
          ))}
        </div>
      </div>
    ),
    { width, height, fonts }
  );

  return finalize(res, thermal);
}
