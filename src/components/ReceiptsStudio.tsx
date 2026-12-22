"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, Globe, Image as ImageIcon, Inbox, Palette, Printer, RotateCcw } from "lucide-react";
import {
  createReceiptShareLinkAction,
  reprintThermalFileAction,
  revokeShareLinkAction,
  saveJournalAnswerAction,
  sendSlipToThermalInboxAction,
} from "@/app/journals/actions";
import { addDaysIso } from "@/lib/gamification";
import { ReceiptFeed } from "@/components/MotionPrimitives";
import {
  WIDGET_THEME_LIST,
  type WidgetPeriod,
  type WidgetThemeId,
} from "@/lib/palette";
import type { DailySlipModel, PeriodReceiptModel } from "@/lib/receipt";
import { playTapSound } from "@/lib/sound";
import { DailySlipCard, PeriodReceiptCard } from "./ReceiptCard";

interface ReceiptsStudioProps {
  slip: DailySlipModel;
  periodReceipts: Record<WidgetPeriod, PeriodReceiptModel>;
  grids: { id: string; name: string }[];
  selectedDate: string;
  selectedGridId: string | null;
}

export function ReceiptsStudio({
  slip,
  periodReceipts,
  grids,
  selectedDate,
  selectedGridId,
}: ReceiptsStudioProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"daily" | "period">("daily");
  const [period, setPeriod] = useState<WidgetPeriod>("week");
  const [theme, setTheme] = useState<WidgetThemeId>("thermal_bw");
  const [prevSlipDate, setPrevSlipDate] = useState(slip.date);
  const [journal, setJournal] = useState(slip.journalAnswer);
  const [saveStatus, setSaveStatus] = useState<string>("Saved");

  if (prevSlipDate !== slip.date) {
    setPrevSlipDate(slip.date);
    setJournal(slip.journalAnswer);
    setSaveStatus("Saved");
  }
  const [thermalStatus, setThermalStatus] = useState<{
    ok?: boolean;
    msg?: string;
  } | null>(null);
  const [printerInfo, setPrinterInfo] = useState<{
    watcherInstalled: boolean;
    inboxCount: number;
    printedFiles: string[];
  } | null>(null);
  const [shareInfo, setShareInfo] = useState<{ slug: string; id: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    fetch("/api/thermal/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setPrinterInfo({
            watcherInstalled: Boolean(d.watcherInstalled),
            inboxCount: Number(d.inboxCount ?? 0),
            printedFiles: Array.isArray(d.printedFiles) ? d.printedFiles : [],
          });
        }
      })
      .catch(() => {});
  }, [thermalStatus]);

  const handleShareReceipt = () => {
    startTransition(async () => {
      const res = await createReceiptShareLinkAction(slip.date);
      if (res.ok && res.slug && res.id) {
        setShareInfo({ slug: res.slug, id: res.id });
        navigator.clipboard.writeText(`${window.location.origin}/share/${res.slug}`).catch(() => {});
      }
    });
  };

  const handleRevokeShare = () => {
    if (!shareInfo) return;
    const id = shareInfo.id;
    setShareInfo(null);
    startTransition(async () => {
      await revokeShareLinkAction(id);
    });
  };

  const handleReprint = (filename: string) => {
    startTransition(async () => {
      const res = await reprintThermalFileAction(filename);
      if (res.ok) {
        playTapSound("print");
        setThermalStatus({ ok: true, msg: `Queued reprint: ${res.path}` });
      } else {
        setThermalStatus({ ok: false, msg: res.error ?? "Reprint failed." });
      }
    });
  };

  const todayIsoLocal = new Date().toISOString().slice(0, 10);
  const yesterdayIso = addDaysIso(todayIsoLocal, -1);

  const currentPeriodReceipt = periodReceipts[period];
  const weekSummary = periodReceipts.week;

  const handleSaveJournal = () => {
    setSaveStatus("Saving…");
    startTransition(async () => {
      const res = await saveJournalAnswerAction(slip.date, journal);
      if (res.ok) {
        setSaveStatus(`Saved to Slip No. ${String(slip.number).padStart(3, "0")}`);
      } else {
        setSaveStatus("Could not save");
      }
    });
  };

  const handleThermalInbox = () => {
    setThermalStatus(null);
    startTransition(async () => {
      const res = await sendSlipToThermalInboxAction(slip.date, {
        mode,
        period,
        gridId: selectedGridId,
      });
      if (res.ok) {
        playTapSound("print");
        setThermalStatus({
          ok: true,
          msg: `Sent to thermal inbox: ${res.path}`,
        });
      } else {
        setThermalStatus({ ok: false, msg: res.error ?? "Failed to write slip." });
      }
    });
  };

  const buildDownloadUrl = (forceThermal: boolean) => {
    const params = new URLSearchParams({
      mode,
      date: slip.date,
      period,
      theme: forceThermal ? "thermal_bw" : theme,
      thermal: forceThermal ? "1" : "0",
    });
    if (selectedGridId) params.set("gridId", selectedGridId);
    return `/api/receipt/render?${params.toString()}`;
  };

  return (
    <div className="flex flex-col gap-6">
      {/* RECEIPT STUDIO SUBHEADER + SEGMENTED TOGGLE */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-hand-title text-[40px] sm:text-[44px] text-[#231F20] leading-none">
            RECEIPT STUDIO
          </h1>
          <span className="font-handwritten text-[20px] text-[#6E655E]">
            Compile, style &amp; print 57mm thermal slips
          </span>
        </div>

        <div
          className="inline-flex items-center gap-1 p-1 rounded-[6px] bg-[#EFE7DA] border border-[#C9BFAE]"
          role="tablist"
          aria-label="Receipt mode"
        >
          <button
            role="tab"
            aria-selected={mode === "daily"}
            type="button"
            onClick={() => setMode("daily")}
            className={`px-4 py-1.5 rounded-[4px] text-[13px] font-semibold transition-colors duration-150 cursor-pointer ${
              mode === "daily"
                ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                : "text-[#6E655E] hover:text-[#231F20]"
            }`}
          >
            Daily Result Slip
          </button>
          <button
            role="tab"
            aria-selected={mode === "period"}
            type="button"
            onClick={() => setMode("period")}
            className={`px-4 py-1.5 rounded-[4px] text-[13px] font-semibold transition-colors duration-150 cursor-pointer ${
              mode === "period"
                ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                : "text-[#6E655E] hover:text-[#231F20]"
            }`}
          >
            Weekly / Monthly / Yearly Summary
          </button>
        </div>
      </div>

      {/* STUDIO 2-COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT CONTROLS COLUMN (4 of 12 cols — 2 Stacked Ruled Sticky Notes) */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          {/* 1. MIST SKY STICKY NOTE: SLIP SOURCE & 8-SWATCH PAPER THEME */}
          <article className="sticky-note-card note-tilt-left bg-[#D8EAF8] border border-[#B9D9F2]">
            <div className="relative h-5 bg-[#B9D9F2] w-full flex items-center justify-center">
              <div className="washi-tape-strip w-20 h-5 -mt-4 -rotate-1 rounded-[2px]" />
            </div>

            <div className="ruled-lines p-5 flex flex-col gap-4">
              <header className="flex items-center justify-between">
                <h2 className="font-hand-title text-[28px] leading-none text-[#231F20]">
                  SLIP SOURCE &amp; PAPER THEME
                </h2>
                <Palette className="w-4 h-4 text-[#231F20]" aria-hidden="true" />
              </header>

              {/* Yesterday / Today quick review buttons */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams({ date: yesterdayIso });
                    if (selectedGridId) params.set("gridId", selectedGridId);
                    setMode("daily");
                    router.push(`/journals/receipts?${params.toString()}`);
                  }}
                  className={`px-2.5 py-1 rounded-[4px] border text-[11px] font-semibold cursor-pointer ${
                    selectedDate === yesterdayIso && mode === "daily"
                      ? "bg-[#231F20] text-[#F5EFE6] border-[#231F20]"
                      : "bg-[#FFFDF8] border-[#C9BFAE] text-[#231F20]"
                  }`}
                >
                  Yesterday ({yesterdayIso.slice(5)})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const params = new URLSearchParams({ date: todayIsoLocal });
                    if (selectedGridId) params.set("gridId", selectedGridId);
                    setMode("daily");
                    router.push(`/journals/receipts?${params.toString()}`);
                  }}
                  className={`px-2.5 py-1 rounded-[4px] border text-[11px] font-semibold cursor-pointer ${
                    selectedDate === todayIsoLocal && mode === "daily"
                      ? "bg-[#231F20] text-[#F5EFE6] border-[#231F20]"
                      : "bg-[#FFFDF8] border-[#C9BFAE] text-[#231F20]"
                  }`}
                >
                  Today ({todayIsoLocal.slice(5)})
                </button>
              </div>

              {/* Date & Grid Filter */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Slip Date</span>
                  <input
                    id="slip-date"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => {
                      const params = new URLSearchParams();
                      params.set("date", e.target.value);
                      if (selectedGridId) params.set("gridId", selectedGridId);
                      router.push(`/journals/receipts?${params.toString()}`);
                    }}
                    className="w-full rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[13px] text-[#231F20] tabular-nums focus:border-[#231F20]"
                  />
                </label>

                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Grid Filter</span>
                  <select
                    id="grid-filter"
                    value={selectedGridId ?? ""}
                    onChange={(e) => {
                      const params = new URLSearchParams();
                      params.set("date", selectedDate);
                      if (e.target.value) params.set("gridId", e.target.value);
                      router.push(`/journals/receipts?${params.toString()}`);
                    }}
                    className="w-full rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[13px] text-[#231F20] focus:border-[#231F20]"
                  >
                    <option value="">All Grids ({grids.length})</option>
                    {grids.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Period Segmented Selector (when Summary mode active) */}
              {mode === "period" && (
                <div className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-[#231F20]">
                    Summary Period
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE]">
                    {(["week", "month", "year"] as WidgetPeriod[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPeriod(p)}
                        className={`py-1 rounded-[4px] text-[12px] font-semibold capitalize transition-colors duration-150 cursor-pointer ${
                          period === p
                            ? "bg-[#231F20] text-[#F5EFE6]"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 8-Swatch Visual Theme Picker */}
              <div className="flex flex-col gap-2">
                <span className="text-[12px] font-semibold text-[#231F20]">
                  Paper Theme (8 Presets)
                </span>
                <div
                  className="grid grid-cols-4 gap-2"
                  role="radiogroup"
                  aria-label="Receipt paper themes"
                >
                  {WIDGET_THEME_LIST.map((t) => {
                    const active = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setTheme(t.id)}
                        className={`flex flex-col items-center gap-1 p-1.5 rounded-[4px] bg-[#FFFDF8] text-center stamp-press cursor-pointer ${
                          active
                            ? "border-2 border-[#231F20] shadow-xs"
                            : "border border-[#DFD5C5] hover:border-[#231F20]"
                        }`}
                      >
                        <span
                          className="w-full h-7 rounded-[2px] border flex items-center justify-center overflow-hidden relative"
                          style={{
                            backgroundColor: t.surface,
                            borderColor: t.border,
                            color: t.ink,
                          }}
                        >
                          {t.id === "thermal_bw" && (
                            <span className="font-receipt-mono text-[10px] font-bold">384</span>
                          )}
                          {t.id === "library_card" && (
                            <span className="w-full px-1 flex flex-col gap-1">
                              <span className="h-0.5 bg-[#A64420] w-full block" />
                              <span className="h-0.5 bg-[#3A6EA5] w-full block" />
                            </span>
                          )}
                          {t.id === "pastel_pixels" && (
                            <span className="flex items-center gap-0.5">
                              <span className="w-2 h-2 rounded-[1px] bg-[#E05A47]" />
                              <span className="w-2 h-2 rounded-[1px] bg-[#2E9E6B]" />
                              <span className="w-2 h-2 rounded-[1px] bg-[#F2B830]" />
                            </span>
                          )}
                          {t.id === "midnight" && (
                            <span className="w-3.5 h-0.5 bg-[#F5EFE6]" />
                          )}
                        </span>
                        <span className="text-[10px] font-semibold text-[#231F20] leading-tight">
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </article>

          {/* 2. APRICOT CREAM STICKY NOTE: EXPORT & 57MM PRINT ACTIONS */}
          <article className="sticky-note-card note-tilt-right bg-[#FCE2CE] border border-[#F6CAA9]">
            <div className="relative h-5 bg-[#F6CAA9] w-full flex items-center justify-center">
              <div className="washi-tape-strip w-20 h-5 -mt-4 rotate-2 rounded-[2px]" />
            </div>

            <div className="ruled-lines p-5 flex flex-col gap-3.5">
              <header className="flex items-center justify-between gap-2">
                <h2 className="font-hand-title text-[28px] leading-none text-[#231F20]">
                  EXPORT &amp; 57MM PRINT
                </h2>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFFDF8] border border-[#C9BFAE] text-[11px] font-semibold text-[#231F20] shrink-0">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      printerInfo?.watcherInstalled ? "bg-[#2E9E6B]" : "bg-[#F2B830]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    {printerInfo?.watcherInstalled ? "Watcher Installed" : "Inbox Mode"}
                  </span>
                </span>
              </header>

              <div className="flex flex-col gap-2.5">
                <a
                  href={buildDownloadUrl(false)}
                  download={`dayslip-${mode}-${slip.date}.png`}
                  className="desk-btn-primary w-full px-4 py-2.5 rounded-[6px] text-[13px]"
                >
                  <ImageIcon className="w-4 h-4" aria-hidden="true" />
                  <span>Download Digital PNG</span>
                </a>

                <a
                  href={buildDownloadUrl(true)}
                  download={`dayslip-thermal-384-${slip.date}.png`}
                  className="desk-btn-secondary w-full px-4 py-2 rounded-[6px] text-[13px]"
                >
                  <Printer className="w-4 h-4 text-[#C85A32]" aria-hidden="true" />
                  <span>Download 384px Thermal B&amp;W</span>
                </a>

                <button
                  type="button"
                  disabled={isPending}
                  onClick={handleThermalInbox}
                  className="desk-btn-secondary w-full px-4 py-2 rounded-[6px] text-[13px]"
                >
                  <Inbox className="w-4 h-4 text-[#231F20]" aria-hidden="true" />
                  <span>Send to MorningSlips\inbox</span>
                </button>

                {mode === "daily" && (
                  shareInfo ? (
                    <div className="flex items-center gap-1.5 pt-1">
                      <Link
                        href={`/share/${shareInfo.slug}`}
                        className="flex-1 desk-btn-secondary px-3 py-1.5 rounded-[6px] text-[12px]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open Shared Slip</span>
                      </Link>
                      <button
                        type="button"
                        onClick={handleRevokeShare}
                        className="px-3 py-1.5 rounded-[6px] bg-[#FFFDF8] border border-[#B3261E] text-[#B3261E] text-[12px] font-semibold cursor-pointer"
                      >
                        Revoke
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={handleShareReceipt}
                      className="desk-btn-secondary w-full px-4 py-2 rounded-[6px] text-[12px]"
                    >
                      <Globe className="w-3.5 h-3.5 text-[#2E9E6B]" aria-hidden="true" />
                      <span>Share Receipt Link (notes hidden)</span>
                    </button>
                  )
                )}
              </div>

              {printerInfo && printerInfo.printedFiles.length > 0 && (
                <div className="pt-2 border-t border-[#F6CAA9] space-y-1.5">
                  <p className="text-[11px] font-semibold text-[#231F20]">
                    Recent printed ({printerInfo.inboxCount} queued):
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {printerInfo.printedFiles.slice(0, 3).map((fn) => (
                      <button
                        key={fn}
                        type="button"
                        disabled={isPending}
                        onClick={() => handleReprint(fn)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] text-[10px] font-receipt-mono text-[#231F20] hover:border-[#231F20] cursor-pointer"
                      >
                        <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                        {fn}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {thermalStatus ? (
                <div
                  role="status"
                  className={`rounded-[4px] border px-3 py-2 text-[12px] font-medium flex items-start gap-2 ${
                    thermalStatus.ok
                      ? "border-[#2E9E6B] bg-[#D8EFE0] text-[#231F20]"
                      : "border-[#B3261E] bg-[#FFFDF8] text-[#B3261E]"
                  }`}
                >
                  {thermalStatus.ok && (
                    <Check className="w-4 h-4 shrink-0 mt-0.5 text-[#2E9E6B]" aria-hidden="true" />
                  )}
                  <span className="break-all">{thermalStatus.msg}</span>
                </div>
              ) : (
                <p className="text-[12px] text-[#231F20]/85 leading-relaxed">
                  57mm pocket thermal output (384px width, 1-bit dithered ink).
                </p>
              )}
            </div>
          </article>
        </aside>

        {/* RIGHT SHOWCASE CANVAS (8 of 12 cols) */}
        <section className="lg:col-span-8 flex flex-col xl:flex-row items-center xl:items-start justify-center gap-8 pt-2">
          <ReceiptFeed
            motionKey={`${mode}-${mode === "period" ? period : slip.date}`}
            className="w-full max-w-[396px]"
          >
            {mode === "daily" ? (
              <DailySlipCard
                slip={slip}
                themeId={theme}
                journalValue={journal}
                onJournalChange={(val) => {
                  setJournal(val);
                  setSaveStatus("Unsaved");
                }}
                onSaveJournal={handleSaveJournal}
                saveStatus={saveStatus}
                saving={isPending}
              />
            ) : (
              <PeriodReceiptCard receipt={currentPeriodReceipt} themeId={theme} />
            )}
          </ReceiptFeed>

          {/* Subtle Rotated Weekly Colour Tally Preview Thumbnail (visible in Daily mode) */}
          {mode === "daily" && (
            <div
              className="w-full max-w-[260px] receipt-paper-shadow xl:rotate-[1.6deg] xl:mt-10 shrink-0"
              style={{ ["--slip-bg" as string]: "#FFFFFF" }}
            >
              <div className="washi-tape-strip w-16 h-4 mx-auto -mb-2 relative z-20 rounded-[2px]" />
              <div className="receipt-serrated-top w-full" />
              <div className="bg-white px-4 py-4 text-[#231F20] flex flex-col gap-3 border-x border-[#D8D1C7]/60">
                <div className="text-center border-b border-dashed border-[#D8D1C7] pb-2">
                  <p className="font-receipt-mono text-[10px] text-[#6E655E] uppercase tracking-wider">
                    SUMMARY PREVIEW
                  </p>
                  <h3 className="font-receipt-title text-[14px] text-[#231F20] mt-0.5">
                    WEEKLY COLOUR TALLY
                  </h3>
                </div>

                <div className="flex flex-col gap-2.5 font-receipt-mono text-[11px] tabular-nums">
                  {weekSummary.tallies.length === 0 ? (
                    <p className="text-[#6E655E] text-center py-2">
                      No days coloured this week yet.
                    </p>
                  ) : (
                    weekSummary.tallies.slice(0, 4).map((t, idx) => (
                      <div key={`${t.label}-${idx}`} className="flex flex-col gap-1">
                        <div className="flex justify-between gap-2">
                          <span className="truncate">{t.label}</span>
                          <span className="font-bold shrink-0">{t.percent}%</span>
                        </div>
                        <div className="w-full h-2 bg-[#EFE7DA] rounded-[2px] overflow-hidden">
                          <div
                            className="h-full w-full xp-bar-fill"
                            style={{
                              transform: `scaleX(${Math.max(0.05, t.percent / 100)})`,
                              backgroundColor: t.color,
                            }}
                          />
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPeriod("week");
                    setMode("period");
                  }}
                  className="mt-1 w-full py-1.5 rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] text-[12px] font-semibold text-[#231F20] hover:bg-[#EFE7DA] stamp-press cursor-pointer"
                >
                  Inspect Summary Slip
                </button>
              </div>
              <div className="receipt-serrated-bottom w-full" />
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
