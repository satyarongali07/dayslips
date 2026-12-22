"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  Award,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Plus,
  Sparkles,
  Target,
  Trash2,
} from "lucide-react";
import {
  createChallengeAction,
  deleteChallengeAction,
  toggleChallengePublicAction,
} from "@/app/journals/actions";
import type { ChallengeProgress } from "@/lib/challenges";
import { addDaysIso } from "@/lib/gamification";
import { CHALLENGE_PRESETS, type ChallengeMode } from "@/lib/palette";

interface ChallengesWorkspaceProps {
  initialChallenges: ChallengeProgress[];
  grids: { id: string; name: string; unit: string }[];
  todayIso: string;
}

export function ChallengesWorkspace({
  initialChallenges,
  grids,
  todayIso,
}: ChallengesWorkspaceProps) {
  const [items, setItems] = useState<ChallengeProgress[]>(initialChallenges);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [mode, setMode] = useState<ChallengeMode>("days");
  const [targetValue, setTargetValue] = useState("20");
  const [unit, setUnit] = useState("days");
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(addDaysIso(todayIso, 30));
  const [gridId, setGridId] = useState<string>(grids[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const applyPreset = (presetId: string) => {
    const p = CHALLENGE_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setName(p.name);
    setDescription(p.description);
    setMode(p.mode);
    setTargetValue(String(p.targetValue));
    setUnit(p.unit);
    setStartDate(todayIso);
    setEndDate(addDaysIso(todayIso, p.durationDays - 1));
    const matched = grids.find((g) =>
      g.name.toLowerCase().includes(p.suggestedGridMatch)
    );
    if (matched) setGridId(matched.id);
    setError(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const num = Number(targetValue);
    if (!name.trim()) {
      setError("Give your challenge a name.");
      return;
    }
    if (!Number.isFinite(num) || num < 1) {
      setError("Target value must be at least 1.");
      return;
    }
    startTransition(async () => {
      const res = await createChallengeAction({
        name: name.trim(),
        description: description.trim(),
        startDate,
        endDate,
        targetValue: num,
        unit: unit.trim() || "days",
        mode,
        gridId: gridId || null,
      });
      if (res.error || !res.challenge) {
        setError(res.error ?? "Could not create challenge.");
        return;
      }
      const gridName = gridId
        ? grids.find((g) => g.id === gridId)?.name ?? "Linked grid"
        : "All active grids";
      setItems((prev) => [
        {
          challenge: res.challenge!,
          gridName,
          currentValue: 0,
          targetValue: res.challenge!.target_value,
          percent: 0,
          completed: false,
          daysRemaining: Math.max(0, 1),
          status: "active",
        },
        ...prev,
      ]);
      setName("");
      setDescription("");
      // Reload server-computed progress from existing linked grid entries
      window.location.reload();
    });
  };

  const handleTogglePublic = (cp: ChallengeProgress) => {
    const next = cp.challenge.is_public !== 1;
    setItems((prev) =>
      prev.map((item) =>
        item.challenge.id === cp.challenge.id
          ? { ...item, challenge: { ...item.challenge, is_public: next ? 1 : 0 } }
          : item
      )
    );
    startTransition(async () => {
      await toggleChallengePublicAction(cp.challenge.id, next);
    });
  };

  const handleDelete = (id: string) => {
    setItems((prev) => prev.filter((item) => item.challenge.id !== id));
    startTransition(async () => {
      await deleteChallengeAction(id);
    });
  };

  const handleCopy = (slug: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/share/${slug}`).catch(() => {});
    setCopiedSlug(slug);
    setTimeout(() => setCopiedSlug(null), 2000);
  };

  const completedCount = items.filter((i) => i.completed).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-3">
          <h1 className="font-hand-title text-[40px] sm:text-[44px] text-[#231F20] leading-none">
            CHALLENGES
          </h1>
          <span className="font-handwritten text-[20px] text-[#6E655E]">
            Progress auto-calculated from your linked habit grids
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FFF3B0] border border-[#F6E284] text-[12px] font-semibold text-[#231F20] tabular-nums">
          <Award className="w-3.5 h-3.5 text-[#C99E48]" aria-hidden="true" />
          {completedCount} completed · +{completedCount * 50} XP
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* Left: Create Challenge Sticky Note */}
        <aside className="lg:col-span-5">
          <form
            onSubmit={handleCreate}
            className="sticky-note-card note-tilt-left bg-[#FCE2CE] border border-[#F6CAA9]"
          >
            <div className="relative h-5 bg-[#F6CAA9] w-full flex items-center justify-center">
              <div className="washi-tape-strip w-24 h-5 -mt-4 -rotate-1 rounded-[2px]" />
            </div>
            <div className="ruled-lines p-5 flex flex-col gap-3.5">
              <h2 className="font-hand-title text-[28px] leading-none text-[#231F20] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#C85A32]" aria-hidden="true" />
                NEW PERSONAL CHALLENGE
              </h2>

              <div className="flex flex-wrap gap-1.5">
                {CHALLENGE_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id)}
                    className="px-2.5 py-1 rounded-full bg-[#FFFDF8] border border-[#C9BFAE] text-[11px] font-semibold text-[#231F20] hover:border-[#231F20] stamp-press cursor-pointer"
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#231F20]">Challenge name</span>
                <input
                  type="text"
                  maxLength={64}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Code for 30 consecutive days"
                  className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-3 py-2 text-[13px] text-[#231F20]"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#231F20]">Linked habit grid</span>
                <select
                  value={gridId}
                  onChange={(e) => setGridId(e.target.value)}
                  className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-2 text-[13px] text-[#231F20]"
                >
                  <option value="">All active grids combined</option>
                  {grids.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name} {g.unit ? `(${g.unit})` : ""}
                    </option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-3 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#231F20]">Mode</span>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value as ChallengeMode)}
                    className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2 py-1.5 text-[12px] text-[#231F20]"
                  >
                    <option value="streak">Streak</option>
                    <option value="days">Total days</option>
                    <option value="sum">Sum values</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#231F20]">Target</span>
                  <input
                    type="number"
                    min={1}
                    step="any"
                    value={targetValue}
                    onChange={(e) => setTargetValue(e.target.value)}
                    className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2 py-1.5 text-[12px] text-[#231F20] tabular-nums"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#231F20]">Unit</span>
                  <input
                    type="text"
                    maxLength={16}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value)}
                    placeholder="days"
                    className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2 py-1.5 text-[12px] text-[#231F20]"
                  />
                </label>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#231F20]">Start date</span>
                  <input
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2 py-1.5 text-[12px] font-receipt-mono text-[#231F20]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-[11px] font-semibold text-[#231F20]">End date</span>
                  <input
                    type="date"
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2 py-1.5 text-[12px] font-receipt-mono text-[#231F20]"
                  />
                </label>
              </div>

              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-semibold text-[#231F20]">Description (optional)</span>
                <input
                  type="text"
                  maxLength={200}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Why this challenge matters to you"
                  className="rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[12px] text-[#231F20]"
                />
              </label>

              {error && <p className="text-[12px] font-semibold text-[#B3261E]">{error}</p>}

              <button
                type="submit"
                disabled={isPending}
                className="desk-btn-primary rounded-[6px] py-2.5 text-[13px] w-full"
              >
                <Target className="w-4 h-4" aria-hidden="true" />
                <span>Create Challenge</span>
              </button>
            </div>
          </form>
        </aside>

        {/* Right: Active & Completed Challenges */}
        <section className="lg:col-span-7 flex flex-col gap-4">
          {items.length === 0 ? (
            <article className="sticky-note-card bg-[#FFF3B0] border border-[#F6E284]">
              <div className="h-5 bg-[#F6E284]" />
              <div className="ruled-lines p-8 text-center flex flex-col items-center gap-2">
                <Sparkles className="w-6 h-6 text-[#C85A32]" aria-hidden="true" />
                <h2 className="font-hand-title text-[30px] leading-none text-[#231F20]">
                  NO CHALLENGES YET
                </h2>
                <p className="text-[13px] text-[#5D544A] max-w-sm">
                  Pick a starter preset on the left or link a custom goal to one of your
                  grids. Every square you colour automatically counts toward it.
                </p>
              </div>
            </article>
          ) : (
            items.map((cp) => {
              const cardBg = cp.completed
                ? "bg-[#D8EFE0] border-[#BAE1C8]"
                : "bg-[#FFF3B0] border-[#F6E284]";
              const stripBg = cp.completed ? "bg-[#BAE1C8]" : "bg-[#F6E284]";

              return (
                <article
                  key={cp.challenge.id}
                  className={`sticky-note-card ${cardBg} border`}
                >
                  <div className={`h-4 ${stripBg}`} />
                  <div className="ruled-lines p-5 flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="font-hand-title text-[30px] leading-none text-[#231F20]">
                            {cp.challenge.name}
                          </h3>
                          {cp.completed && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#2E9E6B] text-white text-[11px] font-semibold">
                              <Check className="w-3 h-3" aria-hidden="true" /> Completed (+50 XP)
                            </span>
                          )}
                        </div>
                        {cp.challenge.description && (
                          <p className="text-[13px] text-[#5D544A] mt-1">
                            {cp.challenge.description}
                          </p>
                        )}
                        <p className="text-[11px] font-receipt-mono text-[#6E655E] mt-1">
                          {cp.gridName} · {cp.challenge.start_date} → {cp.challenge.end_date} ·{" "}
                          {cp.challenge.mode.toUpperCase()}
                        </p>
                      </div>

                      <div className="text-right tabular-nums shrink-0">
                        <div className="font-receipt-mono text-[16px] font-bold text-[#231F20]">
                          {cp.currentValue} / {cp.targetValue} {cp.challenge.unit}
                        </div>
                        <div className="text-[11px] text-[#6E655E]">
                          {cp.completed
                            ? "Badge unlocked"
                            : cp.status === "ended"
                              ? "Challenge ended"
                              : `${cp.daysRemaining}d remaining`}
                        </div>
                      </div>
                    </div>

                    <div className="h-2.5 w-full rounded-full bg-[#FFFDF8] border border-[#C9BFAE] overflow-hidden">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${cp.percent}%`,
                          backgroundColor: cp.completed ? "#2E9E6B" : "#C85A32",
                        }}
                      />
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <span className="text-[12px] font-semibold text-[#231F20] tabular-nums">
                        {cp.percent}% complete
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleTogglePublic(cp)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] border text-[11px] font-semibold stamp-press cursor-pointer ${
                            cp.challenge.is_public
                              ? "bg-[#FFFDF8] border-[#2E9E6B] text-[#231F20]"
                              : "bg-[#FFFDF8]/70 border-[#C9BFAE] text-[#6E655E]"
                          }`}
                        >
                          <Globe className="w-3 h-3" aria-hidden="true" />
                          <span>{cp.challenge.is_public ? "Shared" : "Share"}</span>
                        </button>
                        {cp.challenge.is_public === 1 && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleCopy(cp.challenge.share_slug)}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] text-[11px] font-semibold text-[#231F20] cursor-pointer"
                            >
                              {copiedSlug === cp.challenge.share_slug ? (
                                <>
                                  <Check className="w-3 h-3 text-[#2E9E6B]" /> Copied
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" /> Copy
                                </>
                              )}
                            </button>
                            <Link
                              href={`/share/${cp.challenge.share_slug}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] text-[11px] font-semibold text-[#231F20]"
                            >
                              <ExternalLink className="w-3 h-3" /> Open
                            </Link>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(cp.challenge.id)}
                          aria-label={`Delete ${cp.challenge.name}`}
                          className="p-1.5 rounded-[4px] text-[#6E655E] hover:text-[#B3261E] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </div>
    </div>
  );
}
