"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import {
  ArrowRight,
  Check,
  Grid2x2,
  Palette,
  Pin,
  Printer,
  ReceiptText,
  RefreshCw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { EASE_OUT, PaperReveal } from "@/components/MotionPrimitives";
import { playTapSound } from "@/lib/sound";

const RISO_STATES = [
  { name: "Radiant", hex: "#E05A47", cls: "bg-[#E05A47]" },
  { name: "Solid", hex: "#2E9E6B", cls: "bg-[#2E9E6B]" },
  { name: "Bright", hex: "#F2B830", cls: "bg-[#F2B830]" },
  { name: "Calm", hex: "#3A6EA5", cls: "bg-[#3A6EA5]" },
] as const;

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

const BARCODE_BARS = [
  { x: 2, w: 3 }, { x: 8, w: 1.5 }, { x: 13, w: 4 }, { x: 20, w: 2 },
  { x: 26, w: 1.5 }, { x: 31, w: 5 }, { x: 40, w: 2 }, { x: 45, w: 3 },
  { x: 52, w: 1.5 }, { x: 57, w: 4 }, { x: 65, w: 2 }, { x: 71, w: 3.5 },
  { x: 78, w: 1.5 }, { x: 84, w: 4 }, { x: 92, w: 2 }, { x: 98, w: 3 },
  { x: 105, w: 1.5 }, { x: 110, w: 5 }, { x: 119, w: 2 }, { x: 125, w: 3 },
  { x: 132, w: 1.5 }, { x: 137, w: 4 }, { x: 145, w: 2.5 }, { x: 151, w: 1.5 },
  { x: 156, w: 4.5 }, { x: 164, w: 2 }, { x: 170, w: 3 }, { x: 177, w: 1.5 },
  { x: 182, w: 4 }, { x: 190, w: 2 }, { x: 196, w: 3 }, { x: 203, w: 1.5 },
  { x: 208, w: 4 }, { x: 215, w: 2 },
];

export function HeroDeskFlatLay() {
  const reduced = useReducedMotion();
  const [overrides, setOverrides] = useState<Record<string, number>>({});
  const [lastStamped, setLastStamped] = useState<string | null>(null);

  const todayMoodIdx = overrides["11-20"] ?? 0;
  const todayMood = RISO_STATES[todayMoodIdx];

  const colouredCount = useMemo(() => {
    let count = 0;
    for (let m = 0; m < 12; m++) {
      for (let d = 1; d <= DAYS_IN_MONTH[m]; d++) {
        const key = `${m}-${d}`;
        if (overrides[key] !== undefined) {
          count++;
          continue;
        }
        if (m === 11 && d > 20) continue;
        const seed = (m * 37 + d * 13) % 11;
        if (seed === 0 && !(m === 11 && d >= 7)) continue;
        count++;
      }
    }
    return count;
  }, [overrides]);

  const handleSquareClick = (mIdx: number, d: number) => {
    const key = `${mIdx}-${d}`;
    const defaultIdx = (mIdx * 5 + d * 3) % RISO_STATES.length;
    const current = overrides[key] ?? defaultIdx;
    const next = (current + 1) % RISO_STATES.length;
    setOverrides((prev) => ({ ...prev, [key]: next }));
    setLastStamped(key);
    setTimeout(() => setLastStamped((c) => (c === key ? null : c)), 260);
  };

  return (
    <div className="relative w-full max-w-[1160px] mx-auto pt-3 pb-4 text-left">
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left/Center: Butter Yellow 12x31 Daily Mood Grid Sticky Note */}
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 18, scale: 0.98 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.42, delay: 0.08, ease: EASE_OUT }}
          className="col-span-12 lg:col-span-7 relative z-10"
        >
          <div className="washi-tape-strip w-28 h-6 -rotate-2 mx-auto -mb-3 relative z-20 rounded-[1px]" />
          <div className="bg-[#FFF3B0] sticky-note-card note-tilt-left note-hover-lift border border-[#F6E284]">
            <div className="h-[22px] bg-[#F6E284] px-4 flex items-center justify-between text-[11px] font-receipt-mono uppercase tracking-[0.06em] text-[#231F20]">
              <span>GRID 01 · 2026</span>
              <span className="tabular-nums">{colouredCount} / 365 COLOURED</span>
            </div>

            <div className="p-5 sm:p-6 ruled-lines">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                <div>
                  <h2 className="font-amatic text-[34px] sm:text-[38px] leading-none text-[#231F20] tracking-[0.03em]">
                    DAILY MOOD &amp; ENERGY
                  </h2>
                  <p className="font-pompiere text-[19px] sm:text-[20px] leading-tight text-[#231F20] mt-1">
                    12 months × 31 days — tap any square to stamp ink
                  </p>
                </div>
                <div className="flex items-center gap-2 bg-white/85 border border-[#C9BFAE] rounded-full px-3 py-1 text-[12px] font-medium text-[#231F20]">
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#E05A47] shrink-0" />
                  <span>Radiant</span>
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2E9E6B] ml-1 shrink-0" />
                  <span>Solid</span>
                  <span className="w-2.5 h-2.5 rounded-[2px] bg-[#3A6EA5] ml-1 shrink-0" />
                  <span>Calm</span>
                </div>
              </div>

              {/* 12x31 Year-in-Squares Interactive Grid */}
              <div className="bg-[#FFFDF8]/85 border border-[#DFD5C5] rounded-[4px] p-3.5 sm:p-4 overflow-x-auto">
                <div className="min-w-[420px]">
                  <div className="flex items-center gap-2 mb-2 text-[10px] font-receipt-mono uppercase text-[#6E655E]">
                    <span className="w-7 shrink-0">MO</span>
                    <div className="grid grid-cols-31 gap-[3px] flex-1 text-center tabular-nums">
                      <span>1</span>
                      <span className="col-span-3" />
                      <span>5</span>
                      <span className="col-span-4" />
                      <span>10</span>
                      <span className="col-span-4" />
                      <span>15</span>
                      <span className="col-span-4" />
                      <span>20</span>
                      <span className="col-span-4" />
                      <span>25</span>
                      <span className="col-span-5" />
                      <span>31</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-[3px]">
                    {MONTHS.map((m, mIdx) => (
                      <div key={m} className="flex items-center gap-2">
                        <span className="w-7 text-[10px] font-receipt-mono text-[#6E655E] shrink-0">
                          {m}
                        </span>
                        <div className="grid grid-cols-31 gap-[3px] flex-1">
                          {Array.from({ length: 31 }, (_, idx) => {
                            const d = idx + 1;
                            if (d > DAYS_IN_MONTH[mIdx]) {
                              return <span key={d} className="h-3 rounded-[2px]" />;
                            }
                            const key = `${mIdx}-${d}`;
                            const override = overrides[key];
                            const isFuture = mIdx === 11 && d > 20;
                            const seed = (mIdx * 37 + d * 13) % 11;
                            const isBlank =
                              override === undefined &&
                              (isFuture || (seed === 0 && !(mIdx === 11 && d >= 7)));
                            const colorIdx =
                              override !== undefined
                                ? override
                                : (mIdx * 5 + d * 3) % RISO_STATES.length;
                            const isToday = mIdx === 11 && d === 20;
                            const bursting = lastStamped === key;

                            return (
                              <button
                                key={d}
                                type="button"
                                onClick={() => handleSquareClick(mIdx, d)}
                                aria-label={`${m} ${d}${isBlank ? " empty" : ` ${RISO_STATES[colorIdx].name}`}`}
                                className={`h-3 rounded-[2px] pixel-cell-btn cursor-pointer ${
                                  isBlank
                                    ? "bg-[#EFE7DA] border border-[#DFD5C5]/70"
                                    : RISO_STATES[colorIdx].cls
                                } ${isToday ? "ring-2 ring-[#231F20]" : ""} ${
                                  bursting ? "cell-burst" : ""
                                }`}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-[12px] font-receipt-mono text-[#231F20]">
                <span className="uppercase">
                  TODAY: DEC 20 · {todayMood.name} (+15 XP)
                </span>
                <span className="px-2.5 py-0.5 rounded bg-[#F6E284] font-bold tabular-nums">
                  14 DAY STREAK
                </span>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Center/Right: Overlapped Serrated White Thermal Receipt Slip + Cropped Windows Corner */}
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 22, scale: 0.97 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.46, delay: 0.16, ease: EASE_OUT }}
          className="col-span-12 lg:col-span-5 relative flex flex-col items-center lg:items-start"
        >
          {/* Freshly Printed Thermal Receipt Slip */}
          <div
            className="receipt-paper-shadow w-full max-w-[340px] lg:-ml-8 lg:mt-4 sm:rotate-[1.4deg] z-20"
            style={{ ["--slip-bg" as string]: "#FFFFFF" }}
          >
            <div className="receipt-serrated-top" />
            <div className="bg-white px-6 py-5 font-receipt-mono text-[12px] leading-[1.45] text-[#231F20] border-x border-[#DFD5C5]/60">
              <div className="flex items-start justify-between border-b border-dashed border-[#D8D1C7] pb-3 mb-3">
                <div>
                  <div className="font-receipt-title text-[19px] leading-tight text-[#231F20]">
                    THE DAILY ISSUE
                  </div>
                  <div className="text-[11px] text-[#6E655E] tracking-[0.04em] tabular-nums">
                    SLIP No. 042 · KYOTO DESK
                  </div>
                </div>
                <div className="border-2 border-[#A64420] text-[#A64420] px-2 py-0.5 -rotate-6 text-[10px] font-bold tracking-[0.08em] uppercase tabular-nums shrink-0">
                  DATE DUE
                  <br />
                  20 DEC
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] mb-2 tabular-nums">
                <span>WEATHER: 11°C CLEAR</span>
                <span>LVL 2 · 110 XP</span>
              </div>

              <div className="border-y border-dashed border-[#D8D1C7] py-2.5 my-2.5">
                <div className="flex items-center justify-between font-bold mb-1.5 tabular-nums">
                  <span>TODAY&apos;S GRIDS (3/3 DONE)</span>
                  <span className="text-[#A64420]">STREAK: 14 DAYS</span>
                </div>
                <div className="flex items-center justify-between py-0.5">
                  <span>01. Daily Mood</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-[2px] inline-block transition-colors duration-150"
                      style={{ backgroundColor: todayMood.hex }}
                    />
                    {todayMood.name}
                  </span>
                </div>
                <div className="flex items-center justify-between py-0.5">
                  <span>02. Deep Focus</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#2E9E6B] inline-block" />
                    90m Flow
                  </span>
                </div>
                <div className="flex items-center justify-between py-0.5">
                  <span>03. Reading</span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-[2px] bg-[#F2B830] inline-block" />
                    24 Pages
                  </span>
                </div>
              </div>

              <div className="mb-3">
                <div className="text-[10px] text-[#6E655E] uppercase tracking-[0.06em] mb-1">
                  7-DAY STRIP
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  <span className="h-4 rounded-[2px] bg-[#E05A47]" />
                  <span className="h-4 rounded-[2px] bg-[#2E9E6B]" />
                  <span className="h-4 rounded-[2px] bg-[#E05A47]" />
                  <span className="h-4 rounded-[2px] bg-[#F2B830]" />
                  <span className="h-4 rounded-[2px] bg-[#2E9E6B]" />
                  <span className="h-4 rounded-[2px] bg-[#3A6EA5]" />
                  <span
                    className="h-4 rounded-[2px] ring-1 ring-[#231F20] transition-colors duration-150"
                    style={{ backgroundColor: todayMood.hex }}
                  />
                </div>
              </div>

              <p className="font-receipt-title text-[12px] leading-[1.45] text-[#6E655E] border-l-2 border-[#C9BFAE] pl-2.5 mb-3">
                &ldquo;How we spend our days is, of course, how we spend our lives.&rdquo; — Annie Dillard
              </p>

              <div className="mb-3">
                <div className="text-[10px] font-bold tracking-[0.06em] uppercase text-[#231F20] mb-1">
                  WRITE BEFORE YOU RETURN IT
                </div>
                <div className="font-pompiere text-[17px] leading-[22px] text-[#231F20] border-b border-[#D8D1C7] pb-0.5">
                  Finished chapter four with hojicha.
                </div>
                <div className="h-[20px] border-b border-[#D8D1C7]" />
              </div>

              <div className="pt-1 flex flex-col items-center">
                <svg viewBox="0 0 220 26" className="w-48 h-6 text-[#231F20]" aria-hidden="true">
                  {BARCODE_BARS.map((b, idx) => (
                    <rect key={idx} x={b.x} y={0} width={b.w} height={26} fill="currentColor" />
                  ))}
                </svg>
                <span className="text-[10px] tracking-[0.18em] text-[#6E655E] mt-1 tabular-nums">
                  DAYSLIP-2026-1220-042
                </span>
              </div>
            </div>
            <div className="receipt-serrated-bottom" />
          </div>

          {/* Cropped Windows Desktop Corner with Floating Matcha Sage Widget */}
          <motion.div
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: 0.28, ease: EASE_OUT }}
            className="hidden lg:block w-[270px] rounded-[8px] bg-[#2D353C] border border-[#47515A] p-3 shadow-lg self-end -mt-16 mr-2 z-30 -rotate-[1.5deg]"
          >
            <div className="flex items-center justify-between text-[10px] text-[#D7DEE4] mb-2 font-receipt-mono">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#2E9E6B]" />
                <span>WINDOWS DESKTOP</span>
              </span>
              <span>PINNED</span>
            </div>
            <div className="bg-[#D8EFE0] rounded-[2px] border border-[#BAE1C8] shadow-md">
              <div className="h-[16px] bg-[#BAE1C8] px-2.5 flex items-center justify-between text-[9px] font-receipt-mono uppercase text-[#231F20]">
                <span>DAYSLIP WIDGET</span>
                <span>LIVE</span>
              </div>
              <div className="p-3 ruled-lines flex items-center justify-between">
                <div>
                  <div className="font-amatic text-[24px] leading-none text-[#231F20]">
                    14 DAY STREAK
                  </div>
                  <div className="font-pompiere text-[16px] text-[#231F20]">
                    3/3 grids done today
                  </div>
                </div>
                <div className="w-9 h-9 rounded-full bg-[#C99E48]/30 border border-[#C99E48] flex items-center justify-center font-receipt-mono text-[12px] font-bold text-[#231F20] tabular-nums">
                  14
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}

const WEEK_STATES = [
  { name: "Radiant", hex: "#E05A47", cls: "bg-[#E05A47]" },
  { name: "Solid", hex: "#2E9E6B", cls: "bg-[#2E9E6B]" },
  { name: "Calm", hex: "#3A6EA5", cls: "bg-[#3A6EA5]" },
] as const;

const MILESTONE_COINS = [
  { days: "3d", label: "Spark", unlocked: true },
  { days: "7d", label: "Week", unlocked: true },
  { days: "14d", label: "Fortnight", unlocked: true },
  { days: "30d", label: "Month", unlocked: false },
  { days: "60d", label: "Habit", unlocked: false },
  { days: "100d", label: "Century", unlocked: false },
  { days: "365d", label: "Year", unlocked: false },
];

export function InteractiveReceiptShowcase() {
  const [weekData, setWeekData] = useState([
    { day: "MON", state: 0 },
    { day: "TUE", state: 1 },
    { day: "WED", state: 0 },
    { day: "THU", state: 1 },
    { day: "FRI", state: 2 },
    { day: "SAT", state: 0 },
    { day: "SUN", state: 1 },
  ]);
  const [soundOn, setSoundOn] = useState(false);
  const [taps, setTaps] = useState(0);
  const [burstIdx, setBurstIdx] = useState<number | null>(null);

  const counts = [0, 0, 0];
  weekData.forEach((d) => {
    counts[d.state]++;
  });
  const total = weekData.length;
  const p0 = Math.round((counts[0] / total) * 100);
  const p1 = Math.round((counts[1] / total) * 100);
  const p2 = Math.max(0, 100 - p0 - p1);
  const pcts = [p0, p1, p2];

  const xp = Math.min(150, 110 + (taps % 5) * 10);
  const xpRatio = xp / 150;

  const cycleDay = (idx: number) => {
    setWeekData((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, state: (item.state + 1) % WEEK_STATES.length } : item
      )
    );
    setTaps((n) => n + 1);
    setBurstIdx(idx);
    setTimeout(() => setBurstIdx((c) => (c === idx ? null : c)), 250);
    if (soundOn) playTapSound("paint");
  };

  return (
    <section id="receipts" className="flex flex-col gap-8 scroll-mt-8">
      <PaperReveal inView>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DFD5C5] pb-4">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] uppercase text-[#6E655E] mb-1">
              TRY THE DESK INTERACTION
            </p>
            <h2 className="font-amatic text-[38px] sm:text-[42px] leading-none tracking-[0.02em] text-[#231F20]">
              FROM COLOURS TO STREAKS &amp; RECEIPTS
            </h2>
          </div>
          <span className="text-[13px] font-medium text-[#6E655E]">
            Click any day square below to see the receipt tally update live
          </span>
        </div>
      </PaperReveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Dried Rose 7-day tap bar + Butter Yellow Streak/XP/Coins Note */}
        <div className="lg:col-span-7 flex flex-col gap-6">
          <PaperReveal inView delay={0.05}>
            <div className="bg-[#FBDCE2] sticky-note-card border border-[#F5C3CE]">
              <div className="h-[22px] bg-[#F5C3CE] px-4 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]">
                <span>THIS WEEK · DAILY MOOD</span>
                <button
                  type="button"
                  aria-pressed={soundOn}
                  onClick={() => {
                    const next = !soundOn;
                    setSoundOn(next);
                    if (next) playTapSound("paint");
                  }}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer rounded-sm"
                >
                  {soundOn ? (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{soundOn ? "Sound on" : "Sound off"}</span>
                </button>
              </div>
              <div className="p-5 sm:p-6 ruled-lines">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <div>
                    <h3 className="font-amatic text-[30px] leading-none text-[#231F20]">
                      TAP A DAY TO CYCLE COLOUR
                    </h3>
                    <p className="font-pompiere text-[19px] text-[#231F20]">
                      Radiant → Solid → Calm
                    </p>
                  </div>
                  <span className="text-[12px] font-receipt-mono font-bold text-[#231F20] bg-white/85 px-3 py-1 rounded-full border border-[#F5C3CE] tabular-nums">
                    DEC 14 – DEC 20
                  </span>
                </div>

                <div className="grid grid-cols-7 gap-2 sm:gap-3">
                  {weekData.map((item, idx) => {
                    const st = WEEK_STATES[item.state];
                    return (
                      <button
                        key={item.day}
                        type="button"
                        onClick={() => cycleDay(idx)}
                        aria-label={`${item.day}: ${st.name}, click to cycle`}
                        className="flex flex-col items-center gap-1.5 p-2 rounded-[4px] bg-white/80 border border-[#F5C3CE] hover:border-[#231F20] stamp-press cursor-pointer"
                      >
                        <span className="text-[11px] font-receipt-mono font-bold text-[#231F20]">
                          {item.day}
                        </span>
                        <span
                          className={`w-7 h-7 sm:w-8 sm:h-8 rounded-[3px] shadow-xs transition-colors duration-150 ${st.cls} ${
                            burstIdx === idx ? "cell-burst" : ""
                          }`}
                        />
                        <span className="text-[11px] font-medium text-[#231F20] hidden sm:inline">
                          {st.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </PaperReveal>

          <PaperReveal inView delay={0.1}>
            <div className="bg-[#FFF3B0] sticky-note-card border border-[#F6E284]">
              <div className="h-[22px] bg-[#F6E284] px-4 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]">
                <span>STREAK &amp; MILESTONE COINS</span>
                <span className="tabular-nums">7 BADGES</span>
              </div>
              <div className="p-5 sm:p-6 ruled-lines">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3">
                    <span className="font-amatic text-[36px] sm:text-[38px] leading-none text-[#231F20] tabular-nums">
                      14 DAY STREAK
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#231F20] text-white text-[12px] font-semibold tracking-[0.04em] uppercase tabular-nums">
                      LEVEL 2
                    </span>
                  </div>
                  <div className="text-[13px] font-receipt-mono font-bold text-[#231F20] tabular-nums">
                    {xp} / 150 XP
                  </div>
                </div>

                {/* Composited XP Bar */}
                <div className="w-full h-3 rounded-full bg-white/85 border border-[#F6E284] overflow-hidden mb-6">
                  <div
                    className="h-full w-full bg-[#A64420] rounded-full xp-bar-fill"
                    style={{ transform: `scaleX(${xpRatio})` }}
                  />
                </div>

                {/* 7 Brass/Paper Milestone Coins */}
                <div className="grid grid-cols-7 gap-2 text-center">
                  {MILESTONE_COINS.map((coin) => (
                    <div key={coin.days} className="flex flex-col items-center gap-1">
                      <div
                        className={`w-10 h-10 sm:w-11 sm:h-11 rounded-full flex items-center justify-center font-receipt-mono font-bold text-[12px] text-[#231F20] tabular-nums ${
                          coin.unlocked
                            ? "bg-[#F2B830] border-2 border-[#231F20] shadow-xs"
                            : "bg-white/55 border border-dashed border-[#231F20]"
                        }`}
                      >
                        {coin.days}
                      </div>
                      <span className="text-[11px] font-medium text-[#231F20]">
                        {coin.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </PaperReveal>
        </div>

        {/* Right Column: Live Serrated Weekly Progress Receipt */}
        <PaperReveal inView delay={0.14} className="lg:col-span-5 flex justify-center">
          <div
            className="receipt-paper-shadow w-full max-w-[380px]"
            style={{ ["--slip-bg" as string]: "#FFFFFF" }}
          >
            <div className="receipt-serrated-top" />
            <div className="bg-white px-6 sm:px-7 py-6 font-receipt-mono text-[12px] leading-[1.5] text-[#231F20] border-x border-[#DFD5C5]/60">
              <div className="flex items-start justify-between border-b border-dashed border-[#D8D1C7] pb-3 mb-4 gap-2">
                <div>
                  <div className="font-receipt-title text-[19px] leading-tight text-[#231F20]">
                    WEEKLY PROGRESS RECEIPT
                  </div>
                  <div className="text-[11px] text-[#6E655E] tabular-nums">
                    DEC 14 – DEC 20, 2026 · WK 51
                  </div>
                </div>
                <span className="px-2 py-0.5 border border-[#A64420] text-[#A64420] font-bold text-[11px] tabular-nums shrink-0">
                  100% RATE
                </span>
              </div>

              <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6E655E] mb-2.5">
                COLOUR TALLY
              </div>

              <div className="flex flex-col gap-3 mb-4">
                {WEEK_STATES.map((st, idx) => (
                  <div key={st.name}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="inline-flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-[2px] ${st.cls} inline-block`} />
                        {st.name}
                      </span>
                      <span className="font-bold tabular-nums">{pcts[idx]}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-[#EFE7DA] rounded-[2px] overflow-hidden">
                      <div
                        className={`h-full w-full ${st.cls} xp-bar-fill`}
                        style={{ transform: `scaleX(${Math.max(0.03, pcts[idx] / 100)})` }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="border-t border-dashed border-[#D8D1C7] pt-3 mb-4">
                <div className="text-[10px] text-[#6E655E] uppercase tracking-[0.06em] mb-1.5">
                  7-DAY STRIP
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {weekData.map((d, i) => (
                    <span
                      key={i}
                      className={`h-4 rounded-[2px] transition-colors duration-150 ${WEEK_STATES[d.state].cls}`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] border-t border-dashed border-[#D8D1C7] pt-3 mb-4 tabular-nums">
                <span>TOTAL LOGGED: 7 DAYS</span>
                <span>BEST STREAK: 14D</span>
              </div>

              <div className="flex flex-col items-center">
                <svg viewBox="0 0 220 24" className="w-48 h-5 text-[#231F20]" aria-hidden="true">
                  {BARCODE_BARS.map((b, idx) => (
                    <rect key={idx} x={b.x} y={0} width={b.w} height={24} fill="currentColor" />
                  ))}
                </svg>
                <span className="text-[10px] tracking-[0.16em] text-[#6E655E] mt-1 tabular-nums">
                  WK51-2026-DAYSLIP
                </span>
              </div>
            </div>
            <div className="receipt-serrated-bottom" />
          </div>
        </PaperReveal>
      </div>
    </section>
  );
}

const FONT_CARDS = [
  {
    id: "amatic",
    badge: "01 · AMATIC SC + POMPIERE",
    headingCls: "font-amatic text-[26px] leading-none",
    bodyCls: "font-pompiere text-[18px]",
    heading: "DAILY MOOD",
    note: "Quiet morning, steady focus.",
  },
  {
    id: "pompiere",
    badge: "02 · POMPIERE FINE-LINER",
    headingCls: "font-pompiere text-[24px] leading-tight",
    bodyCls: "font-pompiere text-[18px]",
    heading: "Daily Mood",
    note: "Quiet morning, steady focus.",
  },
  {
    id: "calligraffitti",
    badge: "03 · CALLIGRAFFITTI",
    headingCls: "font-calligraffitti text-[20px] leading-snug",
    bodyCls: "font-calligraffitti text-[14px]",
    heading: "Daily Mood",
    note: "Quiet morning, steady focus.",
  },
  {
    id: "caveat",
    badge: "04 · CAVEAT BRUSH PEN",
    headingCls: "font-caveat text-[24px] leading-tight",
    bodyCls: "font-caveat text-[18px]",
    heading: "Daily Mood",
    note: "Quiet morning, steady focus.",
  },
] as const;

export function CrossDeviceBento({ signedIn }: { signedIn: boolean }) {
  const [desktopNotice, setDesktopNotice] = useState("AUTO-REFRESHES EVERY 60S");
  const [inboxSent, setInboxSent] = useState(false);

  const handleDesktopAction = (msg: string) => {
    setDesktopNotice(msg);
    setTimeout(() => setDesktopNotice("AUTO-REFRESHES EVERY 60S"), 2200);
  };

  return (
    <section id="widgets" className="flex flex-col gap-8 scroll-mt-8">
      <PaperReveal inView>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DFD5C5] pb-4">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] uppercase text-[#6E655E] mb-1">
              DESKTOP, PHONE &amp; 57MM PAPER
            </p>
            <h2 className="font-amatic text-[38px] sm:text-[42px] leading-none tracking-[0.02em] text-[#231F20]">
              YOUR PROGRESS, RIGHT WHERE YOU LOOK
            </h2>
          </div>
          <Link
            href={signedIn ? "/journals/widgets" : "/signup"}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#A64420] hover:underline"
          >
            <span>Open Widget Studio</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </PaperReveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Wide Mist Sky Windows Laptop Mockup */}
        <PaperReveal inView delay={0.05} className="lg:col-span-7 flex">
          <div className="bg-[#D8EAF8] sticky-note-card border border-[#B9D9F2] flex flex-col w-full">
            <div className="h-[22px] bg-[#B9D9F2] px-4 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]">
              <span>WINDOWS LAPTOP DESKTOP</span>
              <span>1-CLICK .PS1 FLOATING WIDGET</span>
            </div>
            <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-4">
              <div className="relative rounded-[6px] bg-[#2B343B] border border-[#445059] p-4 sm:p-5 min-h-[300px] flex flex-col justify-between overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-receipt-mono text-[#D5DDE3]">
                  <span>DESKTOP · TOP-RIGHT PIN</span>
                  <span className="text-[#F6E284]">{desktopNotice}</span>
                </div>

                <div className="flex flex-wrap items-start justify-end gap-4 my-4">
                  {/* Context Menu */}
                  <div className="bg-white rounded-[4px] border border-[#C9BFAE] shadow-lg py-1.5 w-48 text-[12px] font-medium text-[#231F20]">
                    <button
                      type="button"
                      onClick={() => handleDesktopAction("REFRESHED SLIP NOW")}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF3B0] flex items-center gap-2 transition-colors duration-150 cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Refresh Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDesktopAction("PINNED ON TOP")}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF3B0] flex items-center gap-2 transition-colors duration-150 cursor-pointer"
                    >
                      <Pin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Pin on Top</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDesktopAction("SENT TO THERMAL INBOX")}
                      className="w-full px-3 py-1.5 text-left hover:bg-[#FFF3B0] flex items-center gap-2 transition-colors duration-150 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Print to Thermal Inbox</span>
                    </button>
                  </div>

                  {/* Floating Butter Yellow Sticky Widget */}
                  <div className="w-60 bg-[#FFF3B0] rounded-[2px] border border-[#F6E284] shadow-xl">
                    <div className="h-[18px] bg-[#F6E284] px-3 flex items-center justify-between text-[10px] font-receipt-mono font-bold text-[#231F20]">
                      <span>DAYSLIP</span>
                      <span>DEC 20</span>
                    </div>
                    <div className="p-3.5 ruled-lines">
                      <div className="font-amatic text-[26px] leading-none text-[#231F20] mb-1">
                        14 DAY STREAK
                      </div>
                      <div className="text-[12px] font-receipt-mono text-[#231F20] mb-2.5">
                        Mood: Radiant · 3/3 done
                      </div>
                      <div className="grid grid-cols-7 gap-1">
                        <span className="h-3.5 rounded-[2px] bg-[#E05A47]" />
                        <span className="h-3.5 rounded-[2px] bg-[#2E9E6B]" />
                        <span className="h-3.5 rounded-[2px] bg-[#E05A47]" />
                        <span className="h-3.5 rounded-[2px] bg-[#F2B830]" />
                        <span className="h-3.5 rounded-[2px] bg-[#2E9E6B]" />
                        <span className="h-3.5 rounded-[2px] bg-[#3A6EA5]" />
                        <span className="h-3.5 rounded-[2px] bg-[#E05A47]" />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="h-7 rounded-[3px] bg-[#1E252B] px-3 flex items-center justify-between text-[11px] font-receipt-mono text-[#C8D2DA]">
                  <span>WIN 11 · POWERSHELL WPF WIDGET</span>
                  <span className="tabular-nums">08:42 AM</span>
                </div>
              </div>

              <p className="text-[14px] text-[#231F20] leading-relaxed">
                Download a single <span className="font-receipt-mono font-bold">.ps1</span> script
                or copy the PowerShell one-liner — your sticky note floats cleanly over your
                wallpaper with no browser window.
              </p>
            </div>
          </div>
        </PaperReveal>

        {/* Right Column: Matcha Phone Mockup + 57mm Thermal Card */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <PaperReveal inView delay={0.1}>
            <div className="bg-[#D8EFE0] sticky-note-card border border-[#BAE1C8]">
              <div className="h-[22px] bg-[#BAE1C8] px-4 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]">
                <span>PHONE HOME SCREEN</span>
                <span>KWGT · SCRIPTABLE</span>
              </div>
              <div className="p-5 flex flex-col sm:flex-row items-center gap-5">
                <div className="w-36 shrink-0 rounded-[16px] bg-[#231F20] p-2 shadow-md">
                  <div className="rounded-[10px] bg-[#F5EFE6] p-2.5 flex flex-col gap-2">
                    <div className="text-[9px] font-receipt-mono text-[#6E655E] flex justify-between tabular-nums">
                      <span>9:41</span>
                      <span>5G</span>
                    </div>
                    <div className="bg-[#FFF3B0] rounded-[2px] border border-[#F6E284] p-2">
                      <div className="font-amatic text-[17px] leading-none text-[#231F20]">
                        DAILY SLIP
                      </div>
                      <div className="text-[9px] font-receipt-mono text-[#231F20] mt-0.5 tabular-nums">
                        14d streak · Lvl 2
                      </div>
                      <div className="grid grid-cols-7 gap-[2px] mt-1.5">
                        <span className="h-2 rounded-[1px] bg-[#E05A47]" />
                        <span className="h-2 rounded-[1px] bg-[#2E9E6B]" />
                        <span className="h-2 rounded-[1px] bg-[#E05A47]" />
                        <span className="h-2 rounded-[1px] bg-[#F2B830]" />
                        <span className="h-2 rounded-[1px] bg-[#2E9E6B]" />
                        <span className="h-2 rounded-[1px] bg-[#3A6EA5]" />
                        <span className="h-2 rounded-[1px] bg-[#E05A47]" />
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 pt-1">
                      <span className="h-5 rounded-[4px] bg-[#DFD5C5]" />
                      <span className="h-5 rounded-[4px] bg-[#DFD5C5]" />
                      <span className="h-5 rounded-[4px] bg-[#DFD5C5]" />
                      <span className="h-5 rounded-[4px] bg-[#DFD5C5]" />
                    </div>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="font-amatic text-[28px] leading-none text-[#231F20]">
                    ANDROID &amp; IPHONE
                  </h3>
                  <p className="text-[13px] leading-[1.45] text-[#231F20]">
                    Copy your live PNG/JSON feed for KWGT or paste our ready-to-run Scriptable
                    snippet on iOS.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#BAE1C8] text-[11px] font-receipt-mono font-bold text-[#231F20]">
                      KWGT JSON
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-white border border-[#BAE1C8] text-[11px] font-receipt-mono font-bold text-[#231F20]">
                      Scriptable JS
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </PaperReveal>

          <PaperReveal inView delay={0.16}>
            <div className="bg-white sticky-note-card border border-[#C9BFAE] p-5 flex items-center justify-between gap-4">
              <div className="flex flex-col gap-2 min-w-0">
                <div className="inline-flex items-center gap-1.5 text-[11px] font-receipt-mono font-bold text-[#A64420]">
                  <span className="w-2 h-2 rounded-full bg-[#2E9E6B] shrink-0" />
                  <span>57MM THERMAL PRINTER READY</span>
                </div>
                <h3 className="font-amatic text-[28px] leading-none text-[#231F20]">
                  384PX 1-BIT B&amp;W
                </h3>
                <p className="text-[13px] leading-[1.45] text-[#6E655E]">
                  Crisp monochrome output sized for pocket thermal printers.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setInboxSent(true);
                    setTimeout(() => setInboxSent(false), 2200);
                  }}
                  className="mt-1 self-start inline-flex items-center gap-1.5 rounded-full bg-[#231F20] hover:bg-[#A64420] text-white text-[12px] font-semibold px-4 py-2 stamp-press cursor-pointer"
                >
                  {inboxSent ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {inboxSent ? "Queued for MorningSlips\\inbox" : "Send to MorningSlips\\inbox"}
                  </span>
                </button>
              </div>

              <div className="w-28 shrink-0 border border-[#231F20] bg-white p-2 font-receipt-mono text-[8px] leading-[1.4] text-[#231F20] hidden sm:block">
                <div className="font-bold text-center border-b border-[#231F20] pb-1 mb-1">
                  DAILY ISSUE #42
                </div>
                <div>MOOD: [####]</div>
                <div>FOCUS: [###.]</div>
                <div>READ: [####]</div>
                <div className="border-t border-[#231F20] mt-1 pt-1 text-center font-bold">
                  STREAK: 14D
                </div>
              </div>
            </div>
          </PaperReveal>
        </div>
      </div>
    </section>
  );
}

export function PaperAndHandwritingShowcase({ signedIn }: { signedIn: boolean }) {
  const [selectedFont, setSelectedFont] = useState<string>("amatic");

  return (
    <section id="themes" className="flex flex-col gap-8 scroll-mt-8">
      <PaperReveal inView>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DFD5C5] pb-4">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] uppercase text-[#6E655E] mb-1">
              PERSONALIZE YOUR DESK
            </p>
            <h2 className="font-amatic text-[38px] sm:text-[42px] leading-none tracking-[0.02em] text-[#231F20]">
              PICK YOUR PAPER &amp; HANDWRITING
            </h2>
          </div>
          <Link
            href={signedIn ? "/journals/settings" : "/signup"}
            className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#A64420] hover:underline"
          >
            <span>Customize in Settings</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </PaperReveal>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        {/* 7 Mini Paper Swatches */}
        <PaperReveal inView delay={0.05} className="lg:col-span-6">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#FFF3B0] border border-[#F6E284] rounded-[2px] p-3 shadow-xs note-tilt-left note-hover-lift transition-transform duration-150">
              <div className="h-2.5 bg-[#F6E284] -mx-3 -mt-3 mb-2" />
              <div className="font-receipt-mono text-[11px] font-bold text-[#231F20]">
                Sticky Yellow
              </div>
              <div className="text-[11px] text-[#5D544A] tabular-nums">#FFF3B0</div>
            </div>
            <div className="bg-[#FBDCE2] border border-[#F5C3CE] rounded-[2px] p-3 shadow-xs note-tilt-right note-hover-lift transition-transform duration-150">
              <div className="h-2.5 bg-[#F5C3CE] -mx-3 -mt-3 mb-2" />
              <div className="font-receipt-mono text-[11px] font-bold text-[#231F20]">
                Sticky Pink
              </div>
              <div className="text-[11px] text-[#665055] tabular-nums">#FBDCE2</div>
            </div>
            <div className="bg-[#D8EFE0] border border-[#BAE1C8] rounded-[2px] p-3 shadow-xs note-tilt-left note-hover-lift transition-transform duration-150">
              <div className="h-2.5 bg-[#BAE1C8] -mx-3 -mt-3 mb-2" />
              <div className="font-receipt-mono text-[11px] font-bold text-[#231F20]">
                Sticky Mint
              </div>
              <div className="text-[11px] text-[#3F594A] tabular-nums">#D8EFE0</div>
            </div>
            <div className="bg-[#D8EAF8] border border-[#B9D9F2] rounded-[2px] p-3 shadow-xs note-tilt-right note-hover-lift transition-transform duration-150">
              <div className="h-2.5 bg-[#B9D9F2] -mx-3 -mt-3 mb-2" />
              <div className="font-receipt-mono text-[11px] font-bold text-[#231F20]">
                Sticky Sky
              </div>
              <div className="text-[11px] text-[#42586B] tabular-nums">#D8EAF8</div>
            </div>
            <div className="bg-[#FFFDF8] border border-[#C9BFAE] rounded-[2px] p-3 shadow-xs">
              <div className="h-1 bg-[#E05A47] -mx-3 -mt-3 mb-2.5" />
              <div className="font-receipt-mono text-[11px] font-bold text-[#231F20]">
                Library Card
              </div>
              <div className="text-[11px] text-[#6E655E]">Archival 1978</div>
            </div>
            <div className="bg-[#231F20] border border-[#3E3739] rounded-[2px] p-3 shadow-xs text-white">
              <div className="h-2 bg-[#3A3335] -mx-3 -mt-3 mb-2" />
              <div className="font-receipt-mono text-[11px] font-bold">Midnight</div>
              <div className="text-[11px] text-[#D4CCC3]">Chalk Ink</div>
            </div>
            <div className="bg-white border-2 border-[#231F20] rounded-[2px] p-3 shadow-xs col-span-2">
              <div className="font-receipt-mono text-[11px] font-bold text-[#231F20]">
                Thermal 384px B&amp;W
              </div>
              <div className="text-[11px] text-[#6E655E]">
                1-bit 57mm pocket thermal printer
              </div>
            </div>
          </div>
        </PaperReveal>

        {/* Ruled Cream Notebook Card Previewing 4 Handwriting Fonts */}
        <PaperReveal inView delay={0.1} className="lg:col-span-6">
          <div className="ruled-paper-sheet sticky-note-card border border-[#C9BFAE] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DFD5C5] pb-3 mb-4">
              <span className="font-receipt-mono text-[11px] font-bold uppercase tracking-[0.08em] text-[#6E655E]">
                HANDWRITING PEN PICKER
              </span>
              <span className="text-[12px] font-medium text-[#231F20]">
                4 fountain &amp; felt-tip options
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5" role="radiogroup" aria-label="Preview handwriting fonts">
              {FONT_CARDS.map((card) => {
                const active = selectedFont === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setSelectedFont(card.id)}
                    className={`text-left rounded-[2px] p-3.5 stamp-press cursor-pointer ${
                      active
                        ? "bg-[#FFF3B0] border-2 border-[#231F20] shadow-xs"
                        : "bg-[#FFF3B0]/55 border border-[#F6E284] hover:border-[#231F20]"
                    }`}
                  >
                    <div className="text-[10px] font-receipt-mono font-bold uppercase text-[#231F20] mb-1">
                      {card.badge}
                    </div>
                    <div className={`${card.headingCls} text-[#231F20]`}>
                      {card.heading}
                    </div>
                    <div className={`${card.bodyCls} text-[#231F20] mt-0.5`}>
                      {card.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </PaperReveal>
      </div>
    </section>
  );
}

export function HowYourDeskWorks() {
  const steps = [
    {
      num: "STEP 01",
      tag: "SETUP",
      title: "NAME YOUR GRIDS",
      body: "Create custom grids for Mood, Focus, Reading, or Workouts with 3 to 6 risograph ink swatches.",
      footer: "→ Takes 30 seconds",
      bg: "bg-[#D8EFE0]",
      strip: "bg-[#BAE1C8]",
      border: "border-[#BAE1C8]",
      tilt: "note-tilt-left",
      offset: "",
      Icon: Grid2x2,
    },
    {
      num: "STEP 02",
      tag: "DAILY",
      title: "TAP A COLOUR A DAY",
      body: "Colour one square, jot a single-line note if you like, and earn XP toward milestone coins.",
      footer: "→ Builds 3 to 365d streaks",
      bg: "bg-[#FBDCE2]",
      strip: "bg-[#F5C3CE]",
      border: "border-[#F5C3CE]",
      tilt: "note-tilt-right",
      offset: "lg:translate-y-2",
      Icon: Palette,
    },
    {
      num: "STEP 03",
      tag: "COMPILE",
      title: "WATCH THE RECEIPT PRINT",
      body: "Every tap updates your Daily Issue slip with colour tallies, local weather, a quote, and a date stamp.",
      footer: "→ PNG or 384px B&W",
      bg: "bg-[#FFF3B0]",
      strip: "bg-[#F6E284]",
      border: "border-[#F6E284]",
      tilt: "note-tilt-left",
      offset: "",
      Icon: ReceiptText,
    },
    {
      num: "STEP 04",
      tag: "DELIVER",
      title: "PIN IT ANYWHERE",
      body: "Float it on your Windows laptop desktop, add to Android KWGT or iPhone Scriptable, or print on 57mm paper.",
      footer: "→ Always in sight",
      bg: "bg-[#D8EAF8]",
      strip: "bg-[#B9D9F2]",
      border: "border-[#B9D9F2]",
      tilt: "note-tilt-right",
      offset: "lg:translate-y-2",
      Icon: Pin,
    },
  ];

  return (
    <section id="how-it-works" className="flex flex-col gap-8 scroll-mt-8">
      <PaperReveal inView>
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-[#DFD5C5] pb-4">
          <div>
            <p className="text-[12px] font-semibold tracking-[0.08em] uppercase text-[#6E655E] mb-1">
              FOUR QUIET STEPS
            </p>
            <h2 className="font-amatic text-[38px] sm:text-[42px] leading-none tracking-[0.02em] text-[#231F20]">
              HOW YOUR DESK WORKS
            </h2>
          </div>
          <p className="text-[14px] text-[#6E655E] max-w-[360px] sm:text-right">
            No complex dashboards or streak anxiety. Just paper-tactile grids that print your
            progress.
          </p>
        </div>
      </PaperReveal>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 pt-2">
        {steps.map((s, idx) => {
          const Icon = s.Icon;
          return (
            <PaperReveal key={s.num} inView delay={idx * 0.06} className={s.offset}>
              <article
                className={`${s.bg} sticky-note-card border ${s.border} ${s.tilt} note-hover-lift h-full flex flex-col`}
              >
                <div
                  className={`h-[22px] ${s.strip} px-4 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]`}
                >
                  <span>{s.num}</span>
                  <span>{s.tag}</span>
                </div>
                <div className="p-5 ruled-lines min-h-[195px] flex-1 flex flex-col justify-between">
                  <div>
                    <div
                      className={`w-9 h-9 rounded-full bg-white/85 border ${s.border} flex items-center justify-center mb-3`}
                    >
                      <Icon className="w-4 h-4 text-[#231F20]" aria-hidden="true" />
                    </div>
                    <h3 className="font-amatic text-[28px] leading-none text-[#231F20] mb-2">
                      {s.title}
                    </h3>
                    <p className="text-[14px] leading-[1.5] text-[#231F20]">{s.body}</p>
                  </div>
                  <div className="font-pompiere text-[18px] text-[#231F20] pt-3">{s.footer}</div>
                </div>
              </article>
            </PaperReveal>
          );
        })}
      </div>
    </section>
  );
}
