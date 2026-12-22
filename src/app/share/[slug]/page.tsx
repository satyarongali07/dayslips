import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, Check } from "lucide-react";
import { DayslipMark } from "@/components/MotionPrimitives";
import { BarcodeStrip, DailySlipCard } from "@/components/ReceiptCard";
import { getOrCompileDailySlip, getUserChallengeProgress } from "@/lib/data";
import {
  getActiveShareLinkBySlug,
  getPublicChallengeBySlug,
  getPublicGridBySlug,
  getUserById,
  listGridsByUser,
} from "@/lib/db";
import { computeGamification } from "@/lib/gamification";
import { daysInMonth, formatIsoDate, getTodayIso, MONTH_SHORT } from "@/lib/palette";
import { buildPeriodReceiptData } from "@/lib/receipt";

export default async function ShareSlugPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  // 1. Check revocable receipt share links first
  const shareLink = await getActiveShareLinkBySlug(slug);
  if (shareLink && shareLink.kind === "receipt") {
    const owner = await getUserById(shareLink.user_id);
    if (!owner) notFound();
    const fullSlip = await getOrCompileDailySlip(owner, shareLink.target_id);
    // Strip private journal answers & private day notes before public rendering
    const publicSlip = {
      ...fullSlip,
      journalAnswer: "",
      todayGrids: fullSlip.todayGrids.map((g) => ({ ...g, note: "" })),
    };

    return (
      <div className="min-h-screen max-w-[960px] mx-auto px-5 sm:px-8 py-6 pb-14 flex flex-col gap-8">
        <header className="flex items-center justify-between gap-4 pb-4 border-b border-[#DFD5C5]">
          <Link href="/">
            <DayslipMark subtitle="shared daily receipt" />
          </Link>
          <Link href="/signup" className="desk-btn-primary text-[13px] px-5 py-2">
            <span>Make your own</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </header>
        <main className="flex flex-col items-center gap-4">
          <p className="text-[12px] font-medium text-[#6E655E]">
            Shared by {owner.name} · Private notes and email are never shown.
          </p>
          <DailySlipCard slip={publicSlip} themeId="library_card" />
        </main>
      </div>
    );
  }

  // 2. Check public shared challenges
  const challenge = await getPublicChallengeBySlug(slug);
  if (challenge) {
    const owner = await getUserById(challenge.user_id);
    const todayIso = getTodayIso(owner?.timezone);
    const grids = await listGridsByUser(challenge.user_id);
    const cp = (await getUserChallengeProgress(challenge.user_id, grids, todayIso)).find(
      (c) => c.challenge.id === challenge.id
    );
    if (!cp) notFound();

    return (
      <div className="min-h-screen max-w-[780px] mx-auto px-5 sm:px-8 py-6 pb-14 flex flex-col gap-8">
        <header className="flex items-center justify-between gap-4 pb-4 border-b border-[#DFD5C5]">
          <Link href="/">
            <DayslipMark subtitle="shared challenge" />
          </Link>
          <Link href="/signup" className="desk-btn-primary text-[13px] px-5 py-2">
            <span>Start yours</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </header>

        <main className="flex justify-center">
          <article
            className={`sticky-note-card note-tilt-left w-full max-w-lg border ${
              cp.completed
                ? "bg-[#D8EFE0] border-[#BAE1C8]"
                : "bg-[#FFF3B0] border-[#F6E284]"
            }`}
          >
            <div
              className={`relative h-6 w-full flex items-center justify-center ${
                cp.completed ? "bg-[#BAE1C8]" : "bg-[#F6E284]"
              }`}
            >
              <div className="washi-tape-strip w-24 h-6 -mt-5 rounded-[2px]" />
            </div>
            <div className="ruled-lines p-7 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-receipt-mono font-bold uppercase text-[#5D544A]">
                  <Award className="w-4 h-4 text-[#C99E48]" aria-hidden="true" />
                  {owner ? `${owner.name}'s challenge` : "Dayslip challenge"}
                </span>
                {cp.completed && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#2E9E6B] text-white text-[11px] font-semibold">
                    <Check className="w-3 h-3" /> Completed
                  </span>
                )}
              </div>
              <h1 className="font-hand-title text-[40px] leading-none text-[#231F20]">
                {cp.challenge.name}
              </h1>
              {cp.challenge.description && (
                <p className="text-[14px] text-[#5D544A]">{cp.challenge.description}</p>
              )}
              <div className="h-3 w-full rounded-full bg-[#FFFDF8] border border-[#C9BFAE] overflow-hidden">
                <div
                  className="h-full"
                  style={{
                    width: `${cp.percent}%`,
                    backgroundColor: cp.completed ? "#2E9E6B" : "#C85A32",
                  }}
                />
              </div>
              <div className="flex items-center justify-between font-receipt-mono text-[13px] font-bold text-[#231F20] tabular-nums">
                <span>
                  {cp.currentValue} / {cp.targetValue} {cp.challenge.unit}
                </span>
                <span>{cp.percent}%</span>
              </div>
              <p className="text-[12px] text-[#6E655E]">
                {cp.challenge.start_date} → {cp.challenge.end_date} · Linked to {cp.gridName}
              </p>
            </div>
          </article>
        </main>
      </div>
    );
  }

  // 3. Public Year-in-Squares Grid (never exposes private entry notes or email)
  const grid = await getPublicGridBySlug(slug);
  if (!grid) notFound();

  const owner = await getUserById(grid.user_id);
  const todayIso = getTodayIso(owner?.timezone);
  const activeDates = grid.entries.map((e) => e.date);
  const gam = computeGamification(activeDates, todayIso);
  const entryMap = new Map(grid.entries.map((e) => [e.date, e.legend_id]));
  const legendMap = new Map(grid.legend.map((l) => [l.id, l]));

  const receipt = buildPeriodReceiptData({
    title: "YEARLY RECEIPT",
    period: "year",
    todayIso,
    grids: [
      {
        id: grid.id,
        name: grid.name,
        year: grid.year,
        shape: grid.shape,
        legend: grid.legend.map((l) => ({ id: l.id, label: l.label, color: l.color })),
        entries: grid.entries.map((e) => ({
          date: e.date,
          legendId: e.legend_id,
          note: "",
        })),
      },
    ],
    allActiveDates: activeDates,
  });

  return (
    <div className="min-h-screen max-w-[1280px] mx-auto px-5 sm:px-8 py-6 pb-14 flex flex-col gap-8">
      <header className="flex items-center justify-between gap-4 pb-4 border-b border-[#DFD5C5]">
        <Link href="/">
          <DayslipMark subtitle="shared desk grid" />
        </Link>
        <Link href="/signup" className="desk-btn-primary text-[13px] px-5 py-2">
          <span>Make your own</span>
          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </header>

      <main className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <section className="lg:col-span-8 relative ruled-paper-sheet rounded-[2px] border border-[#C9BFAE] shadow-[0_8px_22px_-6px_rgba(35,31,32,0.10)] p-5 sm:p-6 pt-7">
          <div className="washi-tape-sage w-24 h-6 absolute -top-3 left-8 -rotate-3 rounded-[2px]" />
          <div className="washi-tape-strip w-24 h-6 absolute -top-3 right-8 rotate-2 rounded-[2px]" />

          <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-4 border-b border-[#DFD5C5]">
            <div className="min-w-0">
              <h1 className="font-pompiere text-[38px] font-bold leading-none text-[#231F20] truncate">
                {grid.name} — {grid.year}
              </h1>
              <p className="text-[12px] text-[#6E655E] mt-1 tabular-nums">
                {owner ? `by ${owner.name} · ` : ""}
                {gam.currentStreak} day streak · private notes hidden
              </p>
            </div>
            <span className="font-receipt-mono text-[12px] font-bold px-3 py-1 rounded-full bg-[#FFF3B0] border border-[#F6E284] text-[#231F20] tabular-nums shrink-0">
              {grid.entries.length} {grid.entries.length === 1 ? "day" : "days"} inked
            </span>
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {grid.legend.map((l) => (
              <span
                key={l.id}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold border border-[#DFD5C5] bg-[#FFFDF8] text-[#231F20]"
              >
                <span
                  className="w-3 h-3 shrink-0"
                  style={{
                    backgroundColor: l.color,
                    borderRadius: grid.shape === "round" ? "999px" : "2px",
                  }}
                />
                {l.label}
              </span>
            ))}
          </div>

          <div className="overflow-x-auto pb-2">
            <div className="min-w-[540px] space-y-1">
              {MONTH_SHORT.map((mon, mIdx) => {
                const maxDays = daysInMonth(grid.year, mIdx);
                return (
                  <div
                    key={mon}
                    className="grid gap-1 items-center"
                    style={{ gridTemplateColumns: "38px repeat(31, minmax(0, 1fr))" }}
                  >
                    <span className="text-[11px] font-semibold text-[#6E655E]">{mon}</span>
                    {Array.from({ length: 31 }, (_, dIdx) => {
                      const day = dIdx + 1;
                      if (day > maxDays) return <span key={day} className="aspect-square" />;
                      const iso = formatIsoDate(grid.year, mIdx, day);
                      const legId = entryMap.get(iso);
                      const leg = legId ? legendMap.get(legId) : undefined;
                      return (
                        <span
                          key={day}
                          title={leg ? `${iso} · ${leg.label}` : iso}
                          className="aspect-square block"
                          style={{
                            backgroundColor: leg?.color ?? "#EFE7DA",
                            borderRadius: grid.shape === "round" ? "999px" : "2px",
                          }}
                        />
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <aside className="lg:col-span-4 w-full">
          <article className="bg-white border border-[#DFD5C5] shadow-[0_14px_28px_-6px_rgba(35,31,32,0.16)] receipt-edge-bottom p-5 flex flex-col gap-4 font-receipt-mono">
            <header className="text-center pb-3 border-b-2 border-dashed border-[#D8D1C7]">
              <p className="text-[11px] tracking-[0.16em] uppercase text-[#6E655E]">
                DAYSLIP ARCHIVE
              </p>
              <h2 className="font-receipt-title text-[22px] text-[#231F20] mt-1">
                {receipt.title}
              </h2>
              <p className="text-[11px] text-[#6E655E] mt-1">{receipt.rangeLabel}</p>
            </header>

            <div className="space-y-2 text-[12px] text-[#231F20]">
              {receipt.tallies.length === 0 ? (
                <p className="text-[#6E655E] text-center py-3">No days inked yet.</p>
              ) : (
                receipt.tallies.map((t) => (
                  <div
                    key={`${t.color}-${t.label}`}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3 h-3 rounded-[2px] border border-[#231F20]/40 shrink-0"
                        style={{ backgroundColor: t.color }}
                      />
                      <span className="truncate">{t.label}</span>
                    </span>
                    <span className="font-bold tabular-nums shrink-0">
                      {t.count}x · {t.percent}%
                    </span>
                  </div>
                ))
              )}
            </div>

            <div className="pt-3 border-t border-dashed border-[#D8D1C7] space-y-1 text-[12px] font-bold text-[#231F20] tabular-nums">
              <div className="flex justify-between">
                <span>DAYS INKED</span>
                <span>{receipt.daysColoured}</span>
              </div>
              <div className="flex justify-between">
                <span>BEST STREAK</span>
                <span>
                  {receipt.longestStreak} {receipt.longestStreak === 1 ? "DAY" : "DAYS"}
                </span>
              </div>
            </div>

            <BarcodeStrip
              bars={receipt.barcodeBars}
              code={receipt.barcodeCode}
              color="#231F20"
            />
          </article>
        </aside>
      </main>
    </div>
  );
}
