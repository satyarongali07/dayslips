"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Award,
  Check,
  Circle,
  Copy,
  Eraser,
  ExternalLink,
  Flame,
  Globe,
  NotebookPen,
  Pencil,
  Pin,
  Plus,
  ReceiptText,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  clearDayEntryAction,
  createGridAction,
  deleteGridAction,
  setDayEntryAction,
  toggleSoundAction,
  updateGridAction,
} from "@/app/journals/actions";
import { EASE_OUT } from "@/components/MotionPrimitives";
import { BarcodeStrip } from "@/components/ReceiptCard";
import type { GridWithDetails } from "@/lib/db";
import {
  addDaysIso,
  BADGE_MILESTONES,
  type BadgeMilestone,
  type GamificationState,
} from "@/lib/gamification";
import {
  daysInMonth,
  formatIsoDate,
  GRID_PRESETS,
  MONTH_SHORT,
  PALETTE_SWATCHES,
} from "@/lib/palette";
import type { DailySlipModel } from "@/lib/receipt";
import { playTapSound } from "@/lib/sound";

interface JournalsDashboardProps {
  initialGrids: GridWithDetails[];
  initialGamification: GamificationState;
  initialSlip: DailySlipModel;
  todayIso: string;
  initialSoundEnabled: boolean;
  slipTitle: string;
}

function formatStampShort(iso: string): string {
  const parts = iso.split("-").map(Number);
  const m = MONTH_SHORT[(parts[1] ?? 1) - 1] ?? "DEC";
  const d = String(parts[2] ?? 1).padStart(2, "0");
  return `${d} ${m}`;
}

export function JournalsDashboard({
  initialGrids,
  initialGamification,
  initialSlip,
  todayIso,
  initialSoundEnabled,
  slipTitle,
}: JournalsDashboardProps) {
  const reduced = useReducedMotion();
  const [grids, setGrids] = useState<GridWithDetails[]>(initialGrids);
  const [activeGridId, setActiveGridId] = useState<string>(initialGrids[0]?.id ?? "");
  const [gam, setGam] = useState<GamificationState>(initialGamification);
  const [soundOn, setSoundOn] = useState(initialSoundEnabled);
  const [rawBrushId, setActiveBrushId] = useState<string>(
    initialGrids[0]?.legend[0]?.id ?? ""
  );
  const [brushMode, setBrushMode] = useState<"paint" | "erase">("paint");
  const [burstCell, setBurstCell] = useState<string | null>(null);
  const [badgeToast, setBadgeToast] = useState<BadgeMilestone | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [viewYear, setViewYear] = useState<number>(
    initialGrids[0]?.year ?? Number(todayIso.slice(0, 4))
  );

  // Quick 1-line note synced to active grid's today entry
  const [quickNoteDraft, setQuickNoteDraft] = useState<string>(() => {
    const first = initialGrids[0];
    return first?.entries.find((e) => e.date === todayIso)?.note ?? "";
  });
  const [quickNoteSaved, setQuickNoteSaved] = useState(false);

  // Modals
  const [noteDate, setNoteDate] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteValue, setNoteValue] = useState("");
  const [noteLegendId, setNoteLegendId] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [editingGridId, setEditingGridId] = useState<string | null>(null);
  const [newName, setNewName] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newUnit, setNewUnit] = useState("");
  const [newShape, setNewShape] = useState<"square" | "round">("square");
  const [newLegend, setNewLegend] = useState<{ id?: string; label: string; color: string }[]>(
    GRID_PRESETS[0].legend
  );
  const [createErr, setCreateErr] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Close open modals on Escape key
  useEffect(() => {
    if (!noteDate && !showCreate) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setNoteDate(null);
        setShowCreate(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [noteDate, showCreate]);

  const activeGrid = useMemo(
    () => grids.find((g) => g.id === activeGridId) ?? grids[0] ?? null,
    [grids, activeGridId]
  );

  const activeBrushId = useMemo(() => {
    if (activeGrid && activeGrid.legend.some((l) => l.id === rawBrushId)) {
      return rawBrushId;
    }
    return activeGrid?.legend[0]?.id ?? "";
  }, [activeGrid, rawBrushId]);

  const entryMap = useMemo(() => {
    const m = new Map<string, { legendId: string; note: string; value: number | null }>();
    activeGrid?.entries.forEach((e) =>
      m.set(e.date, { legendId: e.legend_id, note: e.note, value: e.value ?? null })
    );
    return m;
  }, [activeGrid]);

  const legendMap = useMemo(() => {
    const m = new Map<string, { label: string; color: string }>();
    activeGrid?.legend.forEach((l) => m.set(l.id, { label: l.label, color: l.color }));
    return m;
  }, [activeGrid]);

  // Live reactive thermal slip rows + 7-day strip derived from current `grids` state
  const liveTodayRows = useMemo(() => {
    return grids.map((g) => {
      const entry = g.entries.find((e) => e.date === todayIso);
      const leg = entry ? g.legend.find((l) => l.id === entry.legend_id) : undefined;
      return {
        gridId: g.id,
        gridName: g.name,
        label: leg?.label ?? "Uncoloured",
        color: leg?.color ?? "#EFE7DA",
        note: entry?.note ?? "",
        done: Boolean(leg),
      };
    });
  }, [grids, todayIso]);

  const liveMiniWeek = useMemo(() => {
    const primary = activeGrid ?? grids[0];
    return Array.from({ length: 7 }, (_, i) => {
      const date = addDaysIso(todayIso, i - 6);
      const dayNum = date.slice(8, 10);
      let color: string | null = null;
      if (primary) {
        const e = primary.entries.find((en) => en.date === date);
        if (e) {
          color = primary.legend.find((l) => l.id === e.legend_id)?.color ?? null;
        }
      }
      if (!color) {
        for (const g of grids) {
          const e = g.entries.find((en) => en.date === date);
          if (e) {
            color = g.legend.find((l) => l.id === e.legend_id)?.color ?? null;
            if (color) break;
          }
        }
      }
      return { date, dayNum, color };
    });
  }, [activeGrid, grids, todayIso]);

  const handlePaint = (
    grid: GridWithDetails,
    date: string,
    legendId: string,
    note = "",
    value: number | null = null
  ) => {
    setBurstCell(`${grid.id}:${date}`);
    setTimeout(() => setBurstCell((c) => (c === `${grid.id}:${date}` ? null : c)), 300);
    if (soundOn) playTapSound("paint");

    setGrids((prev) =>
      prev.map((g) => {
        if (g.id !== grid.id) return g;
        const others = g.entries.filter((e) => e.date !== date);
        return {
          ...g,
          entries: [
            ...others,
            {
              grid_id: grid.id,
              date,
              legend_id: legendId,
              note,
              value,
              updated_at: new Date().toISOString(),
            },
          ],
        };
      })
    );

    if (grid.id === activeGrid?.id && date === todayIso) {
      setQuickNoteDraft(note);
    }

    startTransition(async () => {
      const res = await setDayEntryAction({ gridId: grid.id, date, legendId, note, value });
      if (res.gamification) setGam(res.gamification);
      if (res.newlyUnlocked) {
        setBadgeToast(res.newlyUnlocked);
        if (soundOn) playTapSound("badge");
        setTimeout(() => setBadgeToast(null), 5000);
      }
    });
  };

  const handleSaveQuickNote = () => {
    const targetGrid = activeGrid ?? grids[0];
    if (!targetGrid) return;
    const existing = targetGrid.entries.find((e) => e.date === todayIso);
    const legendId = existing?.legend_id ?? targetGrid.legend[0]?.id;
    if (!legendId) return;
    handlePaint(targetGrid, todayIso, legendId, quickNoteDraft.trim());
    setQuickNoteSaved(true);
    setTimeout(() => setQuickNoteSaved(false), 1800);
  };

  const handleErase = (grid: GridWithDetails, date: string) => {
    setGrids((prev) =>
      prev.map((g) =>
        g.id !== grid.id ? g : { ...g, entries: g.entries.filter((e) => e.date !== date) }
      )
    );
    if (grid.id === activeGrid?.id && date === todayIso) {
      setQuickNoteDraft("");
    }
    startTransition(async () => {
      const res = await clearDayEntryAction(grid.id, date);
      if (res.gamification) setGam(res.gamification);
    });
  };

  const handleCellClick = (date: string) => {
    if (!activeGrid) return;
    if (brushMode === "erase") {
      handleErase(activeGrid, date);
      return;
    }
    const existing = entryMap.get(date);
    if (existing && existing.legendId === activeBrushId) {
      setNoteDate(date);
      setNoteText(existing.note);
      setNoteValue(existing.value !== null ? String(existing.value) : "");
      setNoteLegendId(existing.legendId);
      return;
    }
    if (!activeBrushId) return;
    handlePaint(activeGrid, date, activeBrushId, existing?.note ?? "", existing?.value ?? null);
  };

  const handleSetShape = (nextShape: "square" | "round") => {
    if (!activeGrid || activeGrid.shape === nextShape) return;
    setGrids((prev) =>
      prev.map((g) => (g.id === activeGrid.id ? { ...g, shape: nextShape } : g))
    );
    startTransition(async () => {
      await updateGridAction(activeGrid.id, { shape: nextShape });
    });
  };

  const handleTogglePublic = () => {
    if (!activeGrid) return;
    const nextPub = !activeGrid.is_public;
    setGrids((prev) =>
      prev.map((g) =>
        g.id === activeGrid.id ? { ...g, is_public: nextPub ? 1 : 0 } : g
      )
    );
    startTransition(async () => {
      await updateGridAction(activeGrid.id, { isPublic: nextPub });
    });
  };

  const handleCopyShare = () => {
    if (!activeGrid) return;
    const url = `${window.location.origin}/share/${activeGrid.share_slug}`;
    navigator.clipboard.writeText(url).catch(() => {});
    setCopiedSlug(activeGrid.share_slug);
    setTimeout(() => setCopiedSlug(null), 2200);
  };

  const handleDeleteActiveGrid = () => {
    if (!activeGrid || grids.length <= 1) return;
    const idToDel = activeGrid.id;
    const remaining = grids.filter((g) => g.id !== idToDel);
    setGrids(remaining);
    setActiveGridId(remaining[0]?.id ?? "");
    startTransition(async () => {
      await deleteGridAction(idToDel);
    });
  };

  const openCreateModal = () => {
    setEditingGridId(null);
    setNewName("");
    setNewDesc("");
    setNewUnit("");
    setNewShape("square");
    setNewLegend(GRID_PRESETS[0].legend.map((l) => ({ ...l })));
    setCreateErr(null);
    setShowCreate(true);
  };

  const openEditModal = () => {
    if (!activeGrid) return;
    setEditingGridId(activeGrid.id);
    setNewName(activeGrid.name);
    setNewDesc(activeGrid.description ?? "");
    setNewUnit(activeGrid.unit ?? "");
    setNewShape(activeGrid.shape);
    setNewLegend(
      activeGrid.legend.map((l) => ({ id: l.id, label: l.label, color: l.color }))
    );
    setCreateErr(null);
    setShowCreate(true);
  };

  const handleCreateGrid = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    const cleaned = newLegend.filter((l) => l.label.trim().length > 0);
    if (!newName.trim()) {
      setCreateErr("Give your grid a name.");
      return;
    }
    if (cleaned.length < 2) {
      setCreateErr("Add at least two colours.");
      return;
    }
    if (editingGridId) {
      const res = await updateGridAction(editingGridId, {
        name: newName.trim(),
        description: newDesc.trim(),
        unit: newUnit.trim(),
        shape: newShape,
        legend: cleaned,
      });
      if (res.error || !res.grid) {
        setCreateErr(res.error ?? "Could not update grid.");
        return;
      }
      setGrids((prev) => prev.map((g) => (g.id === res.grid!.id ? res.grid! : g)));
      setEditingGridId(null);
      setShowCreate(false);
      return;
    }
    const res = await createGridAction({
      name: newName.trim(),
      description: newDesc.trim(),
      unit: newUnit.trim(),
      year: viewYear,
      shape: newShape,
      legend: cleaned.map(({ label, color }) => ({ label, color })),
    });
    if (res.error || !res.grid) {
      setCreateErr(res.error ?? "Could not create grid.");
      return;
    }
    setGrids((prev) => [...prev, res.grid!]);
    setActiveGridId(res.grid.id);
    setActiveBrushId(res.grid.legend[0]?.id ?? "");
    setNewName("");
    setShowCreate(false);
  };

  const xpRatio = Math.min(1, Math.max(0.02, gam.xpInLevel / Math.max(1, gam.xpForNextLevel)));
  const doneCount = liveTodayRows.filter((r) => r.done).length;
  const todayStamp = formatStampShort(todayIso);
  const weekStartStamp = liveMiniWeek[0] ? formatStampShort(liveMiniWeek[0].date) : "";
  const weekEndStamp = liveMiniWeek[6] ? formatStampShort(liveMiniWeek[6].date) : todayStamp;
  const miniWeekRangeLabel =
    weekStartStamp.slice(3) === weekEndStamp.slice(3)
      ? `${weekStartStamp.slice(0, 2)} – ${weekEndStamp}`
      : `${weekStartStamp} – ${weekEndStamp}`;
  const liveSlipNote =
    quickNoteDraft.trim() ||
    liveTodayRows.find((r) => r.note)?.note ||
    initialSlip.journalAnswer ||
    "";

  return (
    <div className="space-y-6">
      {/* Newly unlocked badge toast (enters/exits same bottom edge) */}
      <AnimatePresence>
        {badgeToast && (
          <motion.div
            role="status"
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: 24, scale: 0.96 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
            className="fixed bottom-5 right-5 z-50 rounded-[8px] bg-[#231F20] text-[#F5EFE6] px-5 py-3.5 border border-[#C99E48] shadow-xl flex items-center gap-3"
          >
            <div className="w-9 h-9 rounded-full bg-[#C99E48] text-[#231F20] font-receipt-mono font-bold text-[12px] flex items-center justify-center shrink-0 tabular-nums">
              {badgeToast.days}d
            </div>
            <div>
              <div className="text-[14px] font-semibold">
                Milestone unlocked: {badgeToast.name}
              </div>
              <div className="text-[12px] text-[#DFD5C5] tabular-nums">
                {badgeToast.days} days in a row · +15 XP bonus
              </div>
            </div>
            <Sparkles className="w-4 h-4 text-[#F2B830] shrink-0" aria-hidden="true" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* ASYMMETRIC 2-COLUMN DESK FLAT-LAY (8 cols / 4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT / MAIN COLUMN (8 of 12 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-7 min-w-0">
          {/* TOP ROW: TWO PINNED STICKY NOTES SIDE BY SIDE */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
            {/* LEFT STICKY NOTE: BUTTER YELLOW — STREAK & GAMIFICATION */}
            <article className="sticky-note-card note-tilt-left note-hover-lift bg-[#FFF3B0] border border-[#F6E284] flex flex-col">
              <div className="relative h-5 bg-[#F6E284] w-full flex items-center justify-center">
                <div className="washi-tape-strip w-24 h-5 -mt-4 -rotate-1 rounded-[2px]" />
              </div>

              <div className="ruled-lines p-5 flex flex-col justify-between gap-4 flex-1">
                <header className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 h-9 rounded-full bg-[#FFFDF8] border border-[#F6E284] flex items-center justify-center shrink-0">
                      <Flame className="w-5 h-5 text-[#C85A32]" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <h2 className="font-hand-title text-[32px] text-[#231F20] leading-none tabular-nums">
                        {gam.currentStreak} DAY STREAK
                      </h2>
                      <p className="font-handwritten text-[18px] text-[#231F20] leading-snug mt-0.5">
                        {gam.todayDone
                          ? "Today's slip is inked & ready"
                          : "Tap a colour to keep the flame"}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-[#C9BFAE] text-[12px] font-semibold text-[#231F20] tabular-nums">
                      <Award className="w-3.5 h-3.5 text-[#C99E48]" aria-hidden="true" />
                      <span>Lvl {gam.level}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !soundOn;
                        setSoundOn(next);
                        if (next) playTapSound("paint");
                        startTransition(async () => {
                          await toggleSoundAction(next);
                        });
                      }}
                      aria-pressed={soundOn}
                      aria-label={soundOn ? "Mute stamp sound" : "Enable stamp sound"}
                      title={soundOn ? "Stamp sound: On" : "Stamp sound: Off"}
                      className="w-8 h-8 rounded-full bg-[#FFFDF8] border border-[#C9BFAE] inline-flex items-center justify-center text-[#231F20] hover:bg-[#EFE7DA] stamp-press cursor-pointer"
                    >
                      {soundOn ? (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5 text-[#6E655E]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </header>

                {/* Slim XP Progress Bar (composited scaleX) */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[12px]">
                    <span className="font-medium text-[#231F20] truncate">
                      {gam.nextBadge
                        ? `Next coin: ${gam.nextBadge.name} (${gam.nextBadge.days}d)`
                        : "All 7 milestone coins unlocked"}
                    </span>
                    <span className="font-semibold text-[#231F20] tabular-nums shrink-0 ml-2">
                      {gam.xpInLevel} / {gam.xpForNextLevel} XP
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-[#F6E284] border border-[#C9BFAE] overflow-hidden">
                    <div
                      className="h-full w-full bg-[#A64420] rounded-full xp-bar-fill"
                      style={{ transform: `scaleX(${xpRatio})` }}
                    />
                  </div>
                </div>

                {/* 7 Circular Brass/Paper Milestone Coins */}
                <div className="flex flex-col gap-1.5 pt-1">
                  <span className="text-[11px] font-semibold text-[#6E655E] uppercase tracking-[0.05em]">
                    Milestone Coins ({gam.unlockedBadges.length}/7)
                  </span>
                  <div className="grid grid-cols-7 gap-1.5">
                    {BADGE_MILESTONES.map((b, idx) => {
                      const unlocked = gam.unlockedBadges.some((u) => u.code === b.code);
                      const isLatest =
                        unlocked &&
                        idx ===
                          BADGE_MILESTONES.findLastIndex((m) =>
                            gam.unlockedBadges.some((u) => u.code === m.code)
                          );
                      return (
                        <div
                          key={b.code}
                          title={
                            unlocked
                              ? `${b.name} — ${b.days}-day milestone unlocked`
                              : `Locked: reach a ${b.days}-day streak`
                          }
                          className={`aspect-square rounded-full flex items-center justify-center font-receipt-mono font-bold text-[11px] sm:text-[12px] tabular-nums ${
                            unlocked
                              ? `bg-[#C99E48] border-2 border-[#231F20] text-[#231F20] shadow-xs ${
                                  isLatest
                                    ? "ring-2 ring-[#A64420] ring-offset-1 ring-offset-[#FFF3B0]"
                                    : ""
                                }`
                              : "bg-[#FFFDF8]/80 border border-dashed border-[#6E655E] text-[#6E655E]"
                          }`}
                        >
                          {b.days}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </article>

            {/* RIGHT STICKY NOTE: DRIED ROSE PINK — TODAY'S CHECK-IN */}
            <article className="sticky-note-card note-tilt-right note-hover-lift bg-[#FBDCE2] border border-[#F5C3CE] flex flex-col">
              <div className="relative h-5 bg-[#F5C3CE] w-full flex items-center justify-center">
                <div className="washi-tape-strip w-20 h-5 -mt-4 rotate-2 rounded-[2px]" />
              </div>

              <div className="ruled-lines p-5 flex flex-col justify-between gap-3.5 flex-1">
                <header className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-hand-title text-[32px] text-[#231F20] leading-none tabular-nums">
                      TODAY&apos;S CHECK-IN ({todayStamp})
                    </h2>
                    <p className="text-[12px] text-[#231F20]/85 mt-1">
                      Tap one riso dot per grid to stamp today&apos;s slip.
                    </p>
                  </div>
                  <NotebookPen className="w-5 h-5 text-[#231F20] shrink-0 mt-1" aria-hidden="true" />
                </header>

                {/* Quick 1-Tap Colour Dot Rows */}
                <div className="flex flex-col gap-2 max-h-[168px] overflow-y-auto pr-0.5">
                  {grids.map((g) => {
                    const todayEntry = g.entries.find((e) => e.date === todayIso);
                    return (
                      <div
                        key={g.id}
                        className="flex items-center justify-between gap-2 bg-[#FFFDF8]/80 px-3 py-2 rounded-[6px] border border-[#F5C3CE]"
                      >
                        <span
                          title={g.name}
                          className="font-handwritten text-[19px] leading-none text-[#231F20] truncate min-w-0"
                        >
                          {g.name}
                        </span>
                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          role="group"
                          aria-label={`Today's ${g.name} colour`}
                        >
                          {g.legend.map((l) => {
                            const selected = todayEntry?.legend_id === l.id;
                            return (
                              <button
                                key={l.id}
                                type="button"
                                onClick={() =>
                                  handlePaint(g, todayIso, l.id, todayEntry?.note ?? "")
                                }
                                title={`${l.label}`}
                                aria-label={`${g.name}: ${l.label}`}
                                aria-pressed={selected}
                                className={`w-5 h-5 rounded-full stamp-press cursor-pointer ${
                                  selected
                                    ? "ring-2 ring-[#231F20] ring-offset-1 ring-offset-[#FBDCE2] scale-110"
                                    : "opacity-85 hover:opacity-100 hover:scale-110"
                                }`}
                                style={{ backgroundColor: l.color }}
                              />
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Quick 1-line note */}
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="text"
                    maxLength={280}
                    value={quickNoteDraft}
                    onChange={(e) => setQuickNoteDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleSaveQuickNote();
                      }
                    }}
                    placeholder="Jot a 1-line note for today's slip…"
                    aria-label="1-line daily note for today's slip"
                    className="w-full min-w-0 bg-transparent border-0 border-b border-[#6E655E]/55 px-0 py-1 font-handwritten text-[18px] text-[#231F20] placeholder:text-[#6E655E] focus:outline-none focus:border-[#231F20]"
                  />
                  <button
                    type="button"
                    onClick={handleSaveQuickNote}
                    className="shrink-0 px-2.5 py-1 rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] text-[11px] font-semibold text-[#231F20] hover:border-[#231F20] stamp-press cursor-pointer"
                  >
                    {quickNoteSaved ? "Saved" : "Note"}
                  </button>
                </div>
              </div>
            </article>
          </div>

          {/* MAIN AREA: CREAM RULED DESK SHEET PINNED WITH WASHI TAPE */}
          {activeGrid && (
            <section className="relative ruled-paper-sheet rounded-[2px] border border-[#C9BFAE] shadow-[0_8px_22px_-6px_rgba(35,31,32,0.10)] p-5 sm:p-6 pt-7">
              <div className="washi-tape-sage w-24 h-6 absolute -top-3 left-8 -rotate-3 rounded-[2px]" />
              <div className="washi-tape-strip w-24 h-6 absolute -top-3 right-8 rotate-2 rounded-[2px]" />

              {/* Sheet Header & Controls */}
              <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#DFD5C5]">
                <div className="flex flex-wrap items-center gap-3.5 min-w-0">
                  <h1 className="font-handwritten text-[36px] sm:text-[42px] font-bold text-[#231F20] leading-none truncate">
                    {activeGrid.name} — {activeGrid.year}
                  </h1>

                  {/* Grid Switcher Pills */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    {grids.map((g) => {
                      const isSelected = activeGrid.id === g.id;
                      return (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() => {
                            setActiveGridId(g.id);
                            setQuickNoteDraft(
                              g.entries.find((e) => e.date === todayIso)?.note ?? ""
                            );
                          }}
                          title={g.name}
                          className={`px-2.5 py-1 rounded-full text-[12px] font-semibold border stamp-press cursor-pointer max-w-[180px] truncate ${
                            isSelected
                              ? "bg-[#D8EFE0] border-[#BAE1C8] text-[#231F20]"
                              : "bg-[#FFFDF8] border-[#DFD5C5] text-[#6E655E] hover:text-[#231F20] hover:border-[#C9BFAE]"
                          }`}
                        >
                          {g.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Action Buttons: + New Grid, Share, Delete */}
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#FFFDF8] text-[#231F20] border border-[#C9BFAE] text-[12px] font-semibold hover:bg-[#EFE7DA] stamp-press cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#C85A32]" aria-hidden="true" />
                    <span>New Grid</span>
                  </button>

                  <button
                    type="button"
                    onClick={openEditModal}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] bg-[#FFFDF8] text-[#231F20] border border-[#C9BFAE] text-[12px] font-semibold hover:bg-[#EFE7DA] stamp-press cursor-pointer"
                    title="Edit grid name and colours"
                  >
                    <Pencil className="w-3.5 h-3.5 text-[#6E655E]" aria-hidden="true" />
                    <span>Edit</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleTogglePublic}
                    title={
                      activeGrid.is_public
                        ? "Public link is active (click to make private)"
                        : "Make this grid publicly shareable"
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[6px] border text-[12px] font-semibold stamp-press cursor-pointer ${
                      activeGrid.is_public
                        ? "bg-[#D8EFE0] border-[#2E9E6B] text-[#231F20]"
                        : "bg-[#FFFDF8] border-[#C9BFAE] text-[#231F20] hover:bg-[#EFE7DA]"
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{activeGrid.is_public ? "Shared" : "Share"}</span>
                  </button>

                  {activeGrid.is_public === 1 && (
                    <>
                      <button
                        type="button"
                        onClick={handleCopyShare}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE] text-[12px] font-semibold text-[#231F20] hover:bg-[#EFE7DA] stamp-press cursor-pointer"
                      >
                        {copiedSlug === activeGrid.share_slug ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-[#2E9E6B]" aria-hidden="true" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                      <Link
                        href={`/share/${activeGrid.share_slug}`}
                        className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE] text-[#231F20] hover:bg-[#EFE7DA] stamp-press"
                        title="Open shared public grid"
                        aria-label="Open shared public grid"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </Link>
                    </>
                  )}

                  {grids.length > 1 && (
                    <button
                      type="button"
                      onClick={handleDeleteActiveGrid}
                      aria-label={`Delete ${activeGrid.name}`}
                      title="Delete this grid"
                      className="inline-flex items-center justify-center w-8 h-8 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE] text-[#6E655E] hover:text-[#B3261E] hover:border-[#B3261E] stamp-press cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Brush Palette, Square/Circle Toggle & Eraser Toolbar */}
              <div className="flex flex-wrap items-center justify-between gap-3 py-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[12px] font-semibold text-[#6E655E] mr-1">
                    Riso Ink Brush:
                  </span>
                  {activeGrid.legend.map((l) => {
                    const selected = brushMode === "paint" && activeBrushId === l.id;
                    return (
                      <button
                        key={l.id}
                        type="button"
                        onClick={() => {
                          setBrushMode("paint");
                          setActiveBrushId(l.id);
                        }}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold stamp-press cursor-pointer ${
                          selected
                            ? "bg-[#FFFDF8] border-2 border-[#231F20] text-[#231F20] shadow-xs"
                            : "bg-[#FFFDF8] border border-[#DFD5C5] text-[#231F20] hover:border-[#231F20]"
                        }`}
                      >
                        <span
                          className="w-3 h-3 shrink-0"
                          style={{
                            backgroundColor: l.color,
                            borderRadius: activeGrid.shape === "round" ? "999px" : "2px",
                          }}
                        />
                        <span>{l.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div
                    className="inline-flex items-center gap-0.5 p-0.5 rounded-[6px] bg-[#EFE7DA] border border-[#DFD5C5]"
                    role="group"
                    aria-label="Cell shape"
                  >
                    <button
                      type="button"
                      onClick={() => handleSetShape("square")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] text-[12px] font-semibold transition-colors duration-150 cursor-pointer ${
                        activeGrid.shape === "square"
                          ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                          : "text-[#6E655E] hover:text-[#231F20]"
                      }`}
                    >
                      <Square className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Square</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetShape("round")}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] text-[12px] font-semibold transition-colors duration-150 cursor-pointer ${
                        activeGrid.shape === "round"
                          ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                          : "text-[#6E655E] hover:text-[#231F20]"
                      }`}
                    >
                      <Circle className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Circle</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setBrushMode((m) => (m === "erase" ? "paint" : "erase"))
                    }
                    aria-pressed={brushMode === "erase"}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] border text-[12px] font-semibold stamp-press cursor-pointer ${
                      brushMode === "erase"
                        ? "bg-[#231F20] text-[#F5EFE6] border-[#231F20]"
                        : "bg-[#FFFDF8] text-[#231F20] border-[#C9BFAE] hover:bg-[#EFE7DA]"
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Eraser</span>
                  </button>
                </div>
              </div>

              {/* FULL 12-MONTH x 31-DAY YEAR-IN-SQUARES PIXEL GRID */}
              <div className="flex items-center justify-between gap-2 pb-2">
                <div className="inline-flex items-center gap-1 rounded-[4px] bg-[#EFE7DA] border border-[#DFD5C5] p-0.5 text-[11px] font-receipt-mono font-bold tabular-nums">
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => Math.max(2020, y - 1))}
                    className="px-2 py-0.5 rounded-[2px] hover:bg-[#FFFDF8] cursor-pointer"
                    aria-label="Previous year"
                  >
                    ‹
                  </button>
                  <span className="px-2 text-[#231F20]">{viewYear}</span>
                  <button
                    type="button"
                    onClick={() => setViewYear((y) => Math.min(2035, y + 1))}
                    className="px-2 py-0.5 rounded-[2px] hover:bg-[#FFFDF8] cursor-pointer"
                    aria-label="Next year"
                  >
                    ›
                  </button>
                </div>
                <span className="text-[11px] font-receipt-mono text-[#6E655E] tabular-nums">
                  {((viewYear % 4 === 0 && viewYear % 100 !== 0) || viewYear % 400 === 0)
                    ? "366 days (leap year)"
                    : "365 days"}
                </span>
              </div>
              <div className="overflow-x-auto pt-1 pb-1">
                <div className="min-w-[660px]">
                  <div
                    className="grid gap-1 mb-1.5"
                    style={{ gridTemplateColumns: "38px repeat(31, minmax(0, 1fr))" }}
                  >
                    <span />
                    {Array.from({ length: 31 }, (_, i) => (
                      <span
                        key={i}
                        className="text-center font-receipt-mono text-[10px] font-bold text-[#6E655E] tabular-nums"
                      >
                        {i + 1}
                      </span>
                    ))}
                  </div>

                  <div className="space-y-1">
                    {MONTH_SHORT.map((mon, mIdx) => {
                      const maxDays = daysInMonth(viewYear, mIdx);
                      return (
                        <div
                          key={mon}
                          className="grid gap-1 items-center"
                          style={{ gridTemplateColumns: "38px repeat(31, minmax(0, 1fr))" }}
                        >
                          <span className="text-[11px] font-semibold text-[#6E655E]">
                            {mon}
                          </span>
                          {Array.from({ length: 31 }, (_, dIdx) => {
                            const day = dIdx + 1;
                            if (day > maxDays) {
                              return <span key={day} className="aspect-square" />;
                            }
                            const iso = formatIsoDate(viewYear, mIdx, day);
                            const entry = entryMap.get(iso);
                            const leg = entry ? legendMap.get(entry.legendId) : undefined;
                            const isToday = iso === todayIso;
                            const isBurst = burstCell === `${activeGrid.id}:${iso}`;
                            return (
                              <button
                                key={day}
                                type="button"
                                onClick={() => handleCellClick(iso)}
                                title={
                                  leg
                                    ? `${iso} · ${leg.label}${entry?.note ? ` — ${entry.note}` : ""}`
                                    : `${iso} (empty)`
                                }
                                aria-label={`${iso}${leg ? ` ${leg.label}` : " empty"}`}
                                className={`relative aspect-square w-full pixel-cell-btn cursor-pointer ${
                                  isBurst ? "cell-burst" : ""
                                }`}
                                style={{
                                  backgroundColor: leg?.color ?? "#EFE7DA",
                                  borderRadius:
                                    activeGrid.shape === "round" ? "999px" : "2px",
                                  outline: isToday ? "2px solid #231F20" : undefined,
                                  outlineOffset: isToday ? "1px" : undefined,
                                }}
                              >
                                {isBurst && (
                                  <svg
                                    viewBox="0 0 20 20"
                                    className="ink-scribble absolute inset-0 w-full h-full pointer-events-none"
                                    aria-hidden="true"
                                  >
                                    <path
                                      d="M3 10 L8 5 L13 15 L17 5"
                                      fill="none"
                                      stroke="#FFFFFF"
                                      strokeWidth="2.4"
                                      strokeLinecap="round"
                                    />
                                  </svg>
                                )}
                                {entry?.note && (
                                  <span
                                    className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-white border border-[#231F20]"
                                    aria-hidden="true"
                                  />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Sheet Footer Summary */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-4 mt-3 border-t border-[#DFD5C5]">
                <p className="text-[12px] text-[#6E655E] tabular-nums">
                  {activeGrid.entries.length}{" "}
                  {activeGrid.entries.length === 1 ? "day" : "days"} logged in {activeGrid.year} ·
                  Tap any square to stamp (tap same colour again to add a note)
                </p>
                <span className="text-[12px] font-semibold text-[#231F20] tabular-nums">
                  Today: {todayStamp}
                </span>
              </div>
            </section>
          )}
        </div>

        {/* RIGHT COLUMN (4 of 12 cols — LIVE THERMAL PAPER RECEIPT) */}
        <aside className="lg:col-span-4 flex flex-col items-center gap-4">
          <div
            className="w-full max-w-[368px] receipt-paper-shadow relative"
            style={{ ["--slip-bg" as string]: "#FFFFFF" }}
          >
            <div className="washi-tape-strip w-20 h-5 mx-auto -mb-2.5 relative z-20 rotate-1 rounded-[2px]" />
            <div className="receipt-serrated-top w-full" />

            <div className="bg-white px-6 py-5 text-[#231F20] flex flex-col gap-3.5 border-x border-[#D8D1C7]/60">
              {/* Double Header */}
              <header className="text-center border-b-2 border-dashed border-[#D8D1C7] pb-3">
                <p className="font-receipt-mono text-[11px] text-[#6E655E] tracking-widest uppercase">
                  DAYSLIP LIBRARY PRESS
                </p>
                <h2 className="font-receipt-title text-[20px] text-[#231F20] mt-1 tracking-wide">
                  {slipTitle}
                </h2>
                <div className="flex items-center justify-between font-receipt-mono text-[11px] text-[#6E655E] mt-2 tabular-nums gap-2">
                  <span>SLIP No. {String(initialSlip.number).padStart(3, "0")}</span>
                  <span className="truncate">{initialSlip.weather || initialSlip.weekday}</span>
                </div>

                {/* Tilted Rubber Date Stamp */}
                <div className="inline-block border-2 border-[#A64420] text-[#A64420] px-2.5 py-0.5 rounded-[2px] -rotate-3 mt-2.5 font-receipt-mono text-[11px] font-bold tracking-[0.08em] uppercase tabular-nums">
                  DATE DUE · {todayStamp}
                </div>
              </header>

              {/* Live Coloured Grid Rows */}
              <div className="flex flex-col gap-2 border-b border-dashed border-[#D8D1C7] pb-3.5">
                <div className="flex items-center justify-between font-receipt-mono text-[11px] text-[#6E655E] tabular-nums">
                  <span>GRID ENTRY ({doneCount}/{liveTodayRows.length})</span>
                  <span>INK</span>
                </div>

                {liveTodayRows.map((row) => (
                  <div
                    key={row.gridId}
                    className="flex items-center justify-between gap-2 font-receipt-mono text-[12px] text-[#231F20]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-3.5 h-3.5 rounded-[2px] inline-block border border-[#231F20]/25 shrink-0 transition-colors duration-150"
                        style={{ backgroundColor: row.done ? row.color : "#EFE7DA" }}
                      />
                      <span className="truncate">{row.gridName}</span>
                    </div>
                    <span className="text-[#6E655E] shrink-0 font-bold">{row.label}</span>
                  </div>
                ))}
              </div>

              {/* 7-Day Mini Pixel Strip */}
              <div className="flex flex-col gap-1.5 border-b border-dashed border-[#D8D1C7] pb-3.5">
                <div className="flex items-center justify-between font-receipt-mono text-[11px] text-[#6E655E] tabular-nums">
                  <span>7-DAY STRIP</span>
                  <span>{miniWeekRangeLabel}</span>
                </div>
                <div className="grid grid-cols-7 gap-1.5 pt-0.5">
                  {liveMiniWeek.map((d, idx) => (
                    <div key={d.date} className="flex flex-col items-center gap-1">
                      <span
                        title={d.date}
                        className={`w-5 h-5 rounded-[2px] transition-colors duration-150 ${
                          idx === 6 ? "ring-1 ring-[#231F20]" : ""
                        }`}
                        style={{ backgroundColor: d.color ?? "#EFE7DA" }}
                      />
                      <span
                        className={`font-receipt-mono text-[10px] tabular-nums ${
                          idx === 6 ? "text-[#231F20] font-bold" : "text-[#6E655E]"
                        }`}
                      >
                        {d.dayNum}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Streak / XP Line */}
              <div className="flex items-center justify-between font-receipt-mono text-[12px] text-[#231F20] border-b border-dashed border-[#D8D1C7] pb-3 tabular-nums">
                <span>
                  STREAK: {gam.currentStreak} {gam.currentStreak === 1 ? "DAY" : "DAYS"}
                </span>
                <span>
                  XP: {gam.xpInLevel}/{gam.xpForNextLevel}
                </span>
              </div>

              {/* Typewriter Book Quote */}
              <blockquote className="font-receipt-title text-[13px] leading-[1.45] text-[#231F20] text-center px-1 border-b border-dashed border-[#D8D1C7] pb-3.5">
                &ldquo;{initialSlip.quote}&rdquo;
                <footer className="font-receipt-mono text-[10px] text-[#6E655E] mt-1.5 tracking-wide">
                  {initialSlip.authorCall}
                </footer>
              </blockquote>

              {/* Quick Note Preview */}
              {liveSlipNote && (
                <div className="border-b border-dashed border-[#D8D1C7] pb-3">
                  <div className="font-receipt-mono text-[10px] font-bold uppercase text-[#6E655E] mb-1">
                    DESK NOTE
                  </div>
                  <p className="font-handwritten text-[18px] leading-snug text-[#231F20]">
                    {liveSlipNote}
                  </p>
                </div>
              )}

              {/* Barcode */}
              <BarcodeStrip
                bars={initialSlip.barcodeBars}
                code={initialSlip.barcodeCode}
                color="#231F20"
              />
            </div>

            <div className="receipt-serrated-bottom w-full" />
          </div>

          {/* Direct Receipt & Widget Studio Shortcuts */}
          <div className="w-full max-w-[368px] grid grid-cols-2 gap-2.5">
            <Link
              href="/journals/receipts"
              className="desk-btn-primary text-[13px] py-2.5 px-4 rounded-[6px]"
            >
              <ReceiptText className="w-4 h-4" aria-hidden="true" />
              <span>Receipt Studio</span>
            </Link>
            <Link
              href="/journals/widgets"
              className="desk-btn-secondary text-[13px] py-2.5 px-4 rounded-[6px]"
            >
              <Pin className="w-4 h-4 text-[#A64420]" aria-hidden="true" />
              <span>Pin Widget</span>
            </Link>
          </div>
        </aside>
      </div>

      {/* Day Note Modal (AnimatePresence centered scale 0.95 -> 1) */}
      <AnimatePresence>
        {noteDate && activeGrid && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="fixed inset-0 z-40 bg-[#231F20]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setNoteDate(null)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="day-note-modal-title"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="sticky-note-card bg-[#FFF3B0] border border-[#F6E284] w-full max-w-md"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-5 bg-[#F6E284] w-full flex items-center justify-center">
                <div className="washi-tape-strip w-20 h-5 -mt-4 rounded-[2px]" />
              </div>

              <div className="ruled-lines p-6 max-h-[82vh] overflow-y-auto">
                <div className="flex items-start justify-between gap-2 mb-4">
                  <div>
                    <h3
                      id="day-note-modal-title"
                      className="font-hand-title text-[32px] leading-none text-[#231F20] tabular-nums"
                    >
                      {noteDate}
                    </h3>
                    <p className="text-[12px] text-[#6E655E] mt-0.5">{activeGrid.name}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNoteDate(null)}
                    className="w-8 h-8 rounded-[4px] inline-flex items-center justify-center text-[#231F20] hover:bg-[#F6E284] cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {activeGrid.legend.map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() => setNoteLegendId(l.id)}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-semibold border stamp-press cursor-pointer ${
                        noteLegendId === l.id
                          ? "border-[#231F20] bg-[#231F20] text-[#F5EFE6]"
                          : "border-[#C9BFAE] bg-[#FFFDF8] text-[#231F20]"
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full"
                        style={{ backgroundColor: l.color }}
                      />
                      {l.label}
                    </button>
                  ))}
                </div>

                <label
                  htmlFor="day-value-input"
                  className="block text-[12px] font-semibold text-[#231F20] mb-1"
                >
                  Optional measurement {activeGrid.unit ? `(${activeGrid.unit})` : "(hours, pages, etc.)"}
                </label>
                <input
                  id="day-value-input"
                  type="number"
                  min={0}
                  step="any"
                  value={noteValue}
                  onChange={(e) => setNoteValue(e.target.value)}
                  placeholder={activeGrid.daily_target ? `Target: ${activeGrid.daily_target} ${activeGrid.unit}` : "Optional"}
                  className="w-full mb-3 rounded-[4px] border border-[#C9BFAE] bg-white px-3 py-2 text-[14px] text-[#231F20] tabular-nums focus:border-[#231F20]"
                />

                <label
                  htmlFor="day-note-input"
                  className="block text-[12px] font-semibold text-[#231F20] mb-1.5"
                >
                  Short note (prints on this day&apos;s receipt)
                </label>
                <textarea
                  id="day-note-input"
                  rows={3}
                  maxLength={280}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="One line about why you picked this colour…"
                  className="w-full rounded-[4px] border border-[#C9BFAE] bg-white p-3 text-[14px] text-[#231F20] focus:border-[#231F20]"
                />

                <div className="mt-4 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      handleErase(activeGrid, noteDate);
                      setNoteDate(null);
                    }}
                    className="px-3.5 py-2 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE] text-[12px] font-semibold text-[#B3261E] hover:border-[#B3261E] stamp-press cursor-pointer"
                  >
                    Clear day
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const parsedVal = noteValue.trim() === "" ? null : Number(noteValue);
                      const cleanVal =
                        parsedVal !== null && Number.isFinite(parsedVal) && parsedVal >= 0
                          ? parsedVal
                          : null;
                      handlePaint(activeGrid, noteDate, noteLegendId, noteText, cleanVal);
                      setNoteDate(null);
                    }}
                    className="desk-btn-primary text-[13px] px-5 py-2 rounded-[6px]"
                  >
                    Save square
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Create Grid Modal */}
      <AnimatePresence>
        {showCreate && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: EASE_OUT }}
            className="fixed inset-0 z-40 bg-[#231F20]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowCreate(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="create-grid-modal-title"
              initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 8 }}
              animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.96, y: 6 }}
              transition={{ duration: 0.2, ease: EASE_OUT }}
              className="sticky-note-card bg-[#FCE2CE] border border-[#F6CAA9] w-full max-w-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="relative h-5 bg-[#F6CAA9] w-full flex items-center justify-center">
                <div className="washi-tape-strip w-24 h-5 -mt-4 rounded-[2px]" />
              </div>

              <div className="ruled-lines p-6 max-h-[82vh] overflow-y-auto">
                <div className="flex items-center justify-between mb-4">
                  <h3
                    id="create-grid-modal-title"
                    className="font-hand-title text-[34px] leading-none text-[#231F20]"
                  >
                    {editingGridId ? "EDIT GRID" : "NEW GRID"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="w-8 h-8 rounded-[4px] inline-flex items-center justify-center text-[#231F20] hover:bg-[#F6CAA9] cursor-pointer"
                    aria-label="Close"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Preset Chips */}
                <div className="flex flex-wrap gap-1.5 mb-4">
                  {GRID_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setNewName(p.name);
                        setNewDesc(p.description);
                        setNewUnit(p.unit);
                        setNewShape(p.shape);
                        setNewLegend(p.legend.map((l) => ({ ...l })));
                      }}
                      className="px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-[#C9BFAE] text-[12px] font-semibold text-[#231F20] hover:border-[#231F20] stamp-press cursor-pointer"
                    >
                      {p.name}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleCreateGrid} className="space-y-4">
                  <div>
                    <label
                      htmlFor="new-grid-name"
                      className="block text-[12px] font-semibold text-[#231F20] mb-1"
                    >
                      Grid Name
                    </label>
                    <input
                      id="new-grid-name"
                      type="text"
                      maxLength={48}
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder="e.g. Reading Days"
                      className="w-full rounded-[4px] border border-[#C9BFAE] bg-white px-3 py-2 text-[14px] text-[#231F20] focus:border-[#231F20]"
                    />
                    {newName && (
                      <p className="font-handwritten text-[24px] leading-tight mt-1 text-[#A64420]">
                        {newName}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <label className="sm:col-span-2 flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-[#231F20]">
                        Description (optional)
                      </span>
                      <input
                        type="text"
                        maxLength={160}
                        value={newDesc}
                        onChange={(e) => setNewDesc(e.target.value)}
                        placeholder="e.g. Track daily focused hours"
                        className="rounded-[4px] border border-[#C9BFAE] bg-white px-2.5 py-1.5 text-[12px] text-[#231F20]"
                      />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="text-[11px] font-semibold text-[#231F20]">
                        Unit (optional)
                      </span>
                      <input
                        type="text"
                        maxLength={16}
                        value={newUnit}
                        onChange={(e) => setNewUnit(e.target.value)}
                        placeholder="hrs, pages, min"
                        className="rounded-[4px] border border-[#C9BFAE] bg-white px-2.5 py-1.5 text-[12px] text-[#231F20]"
                      />
                    </label>
                  </div>

                  <div>
                    <span className="block text-[12px] font-semibold text-[#231F20] mb-1.5">
                      Cell Shape
                    </span>
                    <div className="inline-flex gap-1 p-1 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE]">
                      <button
                        type="button"
                        onClick={() => setNewShape("square")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-semibold cursor-pointer ${
                          newShape === "square"
                            ? "bg-[#231F20] text-[#F5EFE6]"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        <Square className="w-3.5 h-3.5" /> Square
                      </button>
                      <button
                        type="button"
                        onClick={() => setNewShape("round")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-semibold cursor-pointer ${
                          newShape === "round"
                            ? "bg-[#231F20] text-[#F5EFE6]"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        <Circle className="w-3.5 h-3.5" /> Circle
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[12px] font-semibold text-[#231F20]">
                        Riso Ink Swatches (2–7)
                      </span>
                      {newLegend.length < 7 && (
                        <button
                          type="button"
                          onClick={() =>
                            setNewLegend((prev) => [
                              ...prev,
                              {
                                label: "",
                                color:
                                  PALETTE_SWATCHES[prev.length % PALETTE_SWATCHES.length].hex,
                              },
                            ])
                          }
                          className="text-[12px] font-semibold text-[#A64420] hover:underline cursor-pointer"
                        >
                          + Add colour
                        </button>
                      )}
                    </div>

                    <div className="space-y-2">
                      {newLegend.map((item, idx) => (
                        <div key={idx} className="flex items-center gap-2">
                          <select
                            value={item.color}
                            onChange={(e) =>
                              setNewLegend((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, color: e.target.value } : p
                                )
                              )
                            }
                            aria-label={`Colour ${idx + 1}`}
                            className="rounded-[4px] border border-[#C9BFAE] bg-white px-2 py-1.5 text-[12px] text-[#231F20]"
                          >
                            {PALETTE_SWATCHES.map((sw) => (
                              <option key={sw.hex} value={sw.hex}>
                                {sw.name}
                              </option>
                            ))}
                          </select>
                          <span
                            className="w-6 h-6 shrink-0 border border-[#231F20]/30"
                            style={{
                              backgroundColor: item.color,
                              borderRadius: newShape === "round" ? "999px" : "3px",
                            }}
                          />
                          <input
                            type="text"
                            maxLength={24}
                            value={item.label}
                            placeholder="Label (e.g. Radiant)"
                            onChange={(e) =>
                              setNewLegend((prev) =>
                                prev.map((p, i) =>
                                  i === idx ? { ...p, label: e.target.value } : p
                                )
                              )
                            }
                            className="flex-1 min-w-0 rounded-[4px] border border-[#C9BFAE] bg-white px-2.5 py-1.5 text-[13px] text-[#231F20]"
                          />
                          {newLegend.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setNewLegend((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-[#6E655E] hover:text-[#B3261E] cursor-pointer"
                              aria-label="Remove colour"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {createErr && (
                    <p className="text-[12px] font-semibold text-[#B3261E]">{createErr}</p>
                  )}

                  <div className="flex justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setShowCreate(false)}
                      className="desk-btn-secondary text-[13px] px-4 py-2 rounded-[6px]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="desk-btn-primary text-[13px] px-5 py-2 rounded-[6px]"
                    >
                      {editingGridId ? "Save Changes" : "Create Grid"}
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
