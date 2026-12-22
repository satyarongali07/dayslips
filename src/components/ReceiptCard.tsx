"use client";

import { Check } from "lucide-react";
import { WIDGET_THEMES, type WidgetThemeId } from "@/lib/palette";
import type { DailySlipModel, PeriodReceiptModel } from "@/lib/receipt";

export function BarcodeStrip({
  bars,
  code,
  color,
}: {
  bars: { x: number; w: number }[];
  code: string;
  color: string;
}) {
  return (
    <div className="flex flex-col items-center pt-2 gap-1">
      <svg
        viewBox="0 0 344 34"
        className="w-full max-w-[220px] h-7"
        aria-hidden="true"
      >
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={0} width={b.w} height={34} fill={color} />
        ))}
      </svg>
      <div
        className="font-receipt-mono text-[11px] font-bold tracking-[0.14em] tabular-nums opacity-80"
        style={{ color }}
      >
        {code}
      </div>
    </div>
  );
}

export function DailySlipCard({
  slip,
  themeId,
  journalValue,
  onJournalChange,
  onSaveJournal,
  saveStatus,
  saving,
}: {
  slip: DailySlipModel;
  themeId: WidgetThemeId;
  journalValue?: string;
  onJournalChange?: (val: string) => void;
  onSaveJournal?: () => void;
  saveStatus?: string;
  saving?: boolean;
}) {
  const theme = WIDGET_THEMES[themeId];
  const thermal = themeId === "thermal_bw";
  const ruleColor =
    themeId === "midnight" ? "rgba(245,239,230,0.28)" : "rgba(110,101,94,0.34)";

  return (
    <div
      className="w-full max-w-[396px] mx-auto receipt-paper-shadow relative"
      style={{
        ["--slip-bg" as string]: theme.surface,
        ["--journal-rule" as string]: ruleColor,
      }}
    >
      {/* Top Washi Tape */}
      <div className="washi-tape-strip w-24 h-5 mx-auto -mb-2.5 relative z-20 -rotate-1 rounded-[2px]" />

      {/* Serrated Top Edge */}
      <div className="receipt-serrated-top w-full" />

      {/* Paper Body */}
      <article
        className="px-6 py-6 font-receipt-mono flex flex-col gap-4 border-x transition-colors duration-200"
        style={{
          backgroundColor: theme.surface,
          color: theme.ink,
          borderColor:
            themeId === "midnight" ? "rgba(245,239,230,0.18)" : "rgba(216,209,199,0.65)",
        }}
      >
        {/* Header */}
        <header
          className="text-center pb-3.5"
          style={{ borderBottom: `2px dashed ${ruleColor}` }}
        >
          <p className="text-[11px] tracking-[0.16em] uppercase opacity-75">
            DAYSLIP LIBRARY PRESS
          </p>
          <h2 className="font-receipt-title text-[22px] tracking-wide leading-tight mt-1">
            {slip.title}
          </h2>
          <div
            className="flex items-center justify-between gap-2 text-[11px] mt-2 tabular-nums"
            style={{ color: theme.muted }}
          >
            <span>SLIP No. {String(slip.number).padStart(3, "0")}</span>
            <span className="truncate">{slip.weather || slip.weekday}</span>
          </div>
          <div
            className="inline-block border-2 px-2.5 py-0.5 rounded-[2px] -rotate-3 mt-2.5 text-[11px] font-bold tracking-[0.08em] uppercase tabular-nums"
            style={{
              borderColor: theme.stampColor,
              color: theme.stampColor,
            }}
          >
            DATE DUE · {slip.stampDate}
          </div>
        </header>

        {/* Today's Grids */}
        <section
          className="flex flex-col gap-2 pb-3.5"
          style={{ borderBottom: `1px dashed ${ruleColor}` }}
        >
          <div
            className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wide"
            style={{ color: theme.muted }}
          >
            <span>
              GRID ENTRY ({slip.completedCount}/{slip.totalGrids} · {slip.completionPercent}%)
            </span>
            <span>INK</span>
          </div>

          <div className="space-y-2">
            {slip.todayGrids.map((g) => (
              <div key={g.gridId} className="space-y-0.5">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3.5 h-3.5 rounded-[2px] shrink-0 border"
                      style={{
                        borderColor: theme.ink,
                        backgroundColor: g.done
                          ? thermal
                            ? "#231F20"
                            : g.color
                          : "transparent",
                      }}
                    />
                    <span className="truncate">{g.gridName}</span>
                  </span>
                  <span className="font-bold shrink-0 tabular-nums">
                    {g.label}
                    {g.done && g.value !== null && g.value > 0
                      ? ` (${g.value}${g.unit ? ` ${g.unit}` : ""})`
                      : ""}
                  </span>
                </div>
                {g.note && (
                  <p className="pl-5 text-[11px] italic" style={{ color: theme.muted }}>
                    &ldquo;{g.note}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>

          {slip.recordedSummary && (
            <p className="text-[11px] font-bold pt-1" style={{ color: theme.muted }}>
              LOGGED: {slip.recordedSummary}
            </p>
          )}
        </section>

        {/* Challenge Progress */}
        {slip.challenges.length > 0 && (
          <section
            className="flex flex-col gap-1.5 pb-3.5"
            style={{ borderBottom: `1px dashed ${ruleColor}` }}
          >
            <div
              className="text-[10px] font-bold uppercase tracking-wide"
              style={{ color: theme.muted }}
            >
              CHALLENGES
            </div>
            {slip.challenges.map((ch) => (
              <div
                key={ch.name}
                className="flex items-center justify-between gap-2 text-[11px] tabular-nums"
              >
                <span className="truncate">{ch.name}</span>
                <span className="font-bold shrink-0">
                  {ch.currentValue}/{ch.targetValue} {ch.unit} ({ch.percent}%)
                </span>
              </div>
            ))}
          </section>
        )}

        {/* Streak & 7-Day Strip */}
        <section
          className="flex items-center justify-between gap-3 pb-3.5"
          style={{ borderBottom: `1px dashed ${ruleColor}` }}
        >
          <div>
            <div className="text-[12px] font-bold tabular-nums">
              STREAK: {slip.streak} {slip.streak === 1 ? "DAY" : "DAYS"}
            </div>
            <div className="text-[11px] tabular-nums" style={{ color: theme.muted }}>
              LVL {slip.level} · {slip.xpInLevel}/{slip.xpForNextLevel} XP
            </div>
          </div>
          <div className="flex items-center gap-1">
            {slip.miniWeek.map((d, idx) => (
              <span
                key={d.date}
                title={d.date}
                className="w-4 h-4 rounded-[2px] border"
                style={{
                  borderColor: idx === slip.miniWeek.length - 1 ? theme.ink : ruleColor,
                  backgroundColor: d.color
                    ? thermal
                      ? "#231F20"
                      : d.color
                    : theme.emptyCell,
                }}
              />
            ))}
          </div>
        </section>

        {/* Borrowed Quote */}
        <section
          className="pb-3.5 text-center"
          style={{ borderBottom: `1px dashed ${ruleColor}` }}
        >
          <blockquote className="font-receipt-title text-[14px] leading-[1.5]">
            &ldquo;{slip.quote}&rdquo;
          </blockquote>
          <p
            className="text-[10px] font-bold mt-2 tracking-wider uppercase"
            style={{ color: theme.muted }}
          >
            {slip.authorCall}
          </p>
        </section>

        {/* What It's For */}
        <section
          className="pb-3.5"
          style={{ borderBottom: `1px dashed ${ruleColor}` }}
        >
          <h3 className="text-[11px] font-bold tracking-wider uppercase mb-1 opacity-80">
            WHAT IT&apos;S FOR
          </h3>
          <p className="text-[12px] leading-relaxed">{slip.forText}</p>
        </section>

        {/* Interactive Lined Journal Prompt */}
        <section className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[11px] font-bold tracking-wider uppercase">
              WRITE BEFORE YOU RETURN IT
            </h3>
            {saveStatus && (
              <span className="text-[11px] font-sans font-semibold opacity-75">
                {saveStatus}
              </span>
            )}
          </div>
          <p className="text-[12px] leading-relaxed" style={{ color: theme.muted }}>
            {slip.prompt}
          </p>

          {onJournalChange ? (
            <>
              <textarea
                rows={3}
                maxLength={600}
                value={journalValue ?? ""}
                onChange={(e) => onJournalChange(e.target.value)}
                aria-label="Write before you return it journal prompt"
                placeholder="Write a few lines here…"
                className="journal-ruled-textarea w-full bg-transparent border-0 p-0 font-handwritten text-[19px] focus:outline-none resize-none"
                style={{ color: theme.ink }}
              />
              {onSaveJournal && (
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={onSaveJournal}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] bg-[#A64420] text-white font-sans text-[12px] font-semibold hover:bg-[#C85A32] stamp-press cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{saving ? "Saving…" : "Save Note"}</span>
                  </button>
                </div>
              )}
            </>
          ) : slip.journalAnswer ? (
            <p className="font-handwritten text-[18px] leading-snug">{slip.journalAnswer}</p>
          ) : (
            <div className="space-y-5 pt-2">
              <div className="border-b" style={{ borderColor: ruleColor }} />
              <div className="border-b" style={{ borderColor: ruleColor }} />
              <div className="border-b" style={{ borderColor: ruleColor }} />
            </div>
          )}
        </section>

        {/* Barcode */}
        <div style={{ borderTop: `1px dashed ${ruleColor}` }} className="pt-2">
          <BarcodeStrip bars={slip.barcodeBars} code={slip.barcodeCode} color={theme.ink} />
        </div>
      </article>

      {/* Serrated Bottom Edge */}
      <div className="receipt-serrated-bottom w-full" />
    </div>
  );
}

export function PeriodReceiptCard({
  receipt,
  themeId,
}: {
  receipt: PeriodReceiptModel;
  themeId: WidgetThemeId;
}) {
  const theme = WIDGET_THEMES[themeId];
  const thermal = themeId === "thermal_bw";
  const ruleColor =
    themeId === "midnight" ? "rgba(245,239,230,0.28)" : "rgba(110,101,94,0.34)";

  return (
    <div
      className="w-full max-w-[396px] mx-auto receipt-paper-shadow relative"
      style={{
        ["--slip-bg" as string]: theme.surface,
        ["--journal-rule" as string]: ruleColor,
      }}
    >
      <div className="washi-tape-strip w-24 h-5 mx-auto -mb-2.5 relative z-20 rotate-1 rounded-[2px]" />
      <div className="receipt-serrated-top w-full" />

      <article
        className="px-6 py-6 font-receipt-mono flex flex-col gap-4 border-x transition-colors duration-200"
        style={{
          backgroundColor: theme.surface,
          color: theme.ink,
          borderColor:
            themeId === "midnight" ? "rgba(245,239,230,0.18)" : "rgba(216,209,199,0.65)",
        }}
      >
        <header
          className="text-center pb-3.5"
          style={{ borderBottom: `2px dashed ${ruleColor}` }}
        >
          <p className="text-[11px] tracking-[0.16em] uppercase opacity-75">
            SUMMARY RECEIPT
          </p>
          <h2 className="font-receipt-title text-[22px] tracking-wide mt-1">
            {receipt.title}
          </h2>
          <p
            className="text-[11px] font-bold mt-1.5 tabular-nums"
            style={{ color: theme.muted }}
          >
            {receipt.gridName.toUpperCase()} · {receipt.rangeLabel}
          </p>
        </header>

        <div
          className="grid grid-cols-3 text-center pb-3.5 tabular-nums"
          style={{ borderBottom: `1px dashed ${ruleColor}` }}
        >
          <div>
            <div className="text-[10px] font-bold uppercase" style={{ color: theme.muted }}>
              COLOURED
            </div>
            <div className="text-[20px] font-bold">{receipt.daysColoured}d</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase" style={{ color: theme.muted }}>
              RATE
            </div>
            <div className="text-[20px] font-bold">{receipt.completionRate}%</div>
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase" style={{ color: theme.muted }}>
              STREAK
            </div>
            <div className="text-[20px] font-bold">{receipt.streak}d</div>
          </div>
        </div>

        <div className="space-y-3">
          <div
            className="flex justify-between text-[10px] font-bold uppercase tracking-wide"
            style={{ color: theme.muted }}
          >
            <span>COLOUR / LABEL</span>
            <span>QTY · SHARE</span>
          </div>

          {receipt.tallies.length === 0 ? (
            <p className="text-[12px] py-4 text-center" style={{ color: theme.muted }}>
              Colour a few days on your grid to see your colour receipt tally.
            </p>
          ) : (
            receipt.tallies.map((t, idx) => (
              <div key={`${t.color}-${t.label}-${idx}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[12px]">
                  <span className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-3 h-3 rounded-[2px] border shrink-0"
                      style={{
                        borderColor: theme.ink,
                        backgroundColor: thermal ? "#231F20" : t.color,
                      }}
                    />
                    <span className="truncate">{t.label}</span>
                  </span>
                  <span className="font-bold tabular-nums shrink-0">
                    {t.count}x · {t.percent}%
                  </span>
                </div>
                <div
                  className="h-2.5 w-full rounded-[2px] overflow-hidden"
                  style={{
                    backgroundColor: theme.emptyCell,
                  }}
                >
                  <div
                    className="h-full w-full xp-bar-fill"
                    style={{
                      transform: `scaleX(${Math.max(0.04, t.percent / 100)})`,
                      backgroundColor: thermal ? "#231F20" : t.color,
                    }}
                  />
                </div>
              </div>
            ))
          )}
        </div>

        <div
          className="pt-3.5 pb-1"
          style={{ borderTop: `1px dashed ${ruleColor}` }}
        >
          <div className="text-[11px] font-bold mb-2 tabular-nums">
            TOP: {receipt.topLabel.toUpperCase()} · LVL {receipt.level} · {receipt.totalXp} XP
          </div>
          <div className="flex flex-wrap gap-1">
            {receipt.pixelStrip.map((p) => (
              <span
                key={p.date}
                title={p.date}
                className="w-3.5 h-3.5 rounded-[2px] border"
                style={{
                  borderColor: ruleColor,
                  backgroundColor: p.color
                    ? thermal
                      ? "#231F20"
                      : p.color
                    : theme.emptyCell,
                }}
              />
            ))}
          </div>
        </div>

        <div style={{ borderTop: `1px dashed ${ruleColor}` }} className="pt-2">
          <BarcodeStrip
            bars={receipt.barcodeBars}
            code={receipt.barcodeCode}
            color={theme.ink}
          />
        </div>
      </article>

      <div className="receipt-serrated-bottom w-full" />
    </div>
  );
}
