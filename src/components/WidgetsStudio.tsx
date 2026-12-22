"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  Check,
  Copy,
  Download,
  Eye,
  Folder,
  Laptop,
  PlusSquare,
  Printer,
  ReceiptText,
  RefreshCw,
  Smartphone,
  Square,
  Trash2,
} from "lucide-react";
import { createWidgetAction, deleteWidgetAction } from "@/app/journals/actions";
import { EASE_OUT } from "@/components/MotionPrimitives";
import type { WidgetRow } from "@/lib/db";
import {
  WIDGET_THEME_LIST,
  type WidgetKind,
  type WidgetPeriod,
  type WidgetSize,
  type WidgetThemeId,
} from "@/lib/palette";

interface WidgetsStudioProps {
  initialWidgets: WidgetRow[];
  grids: { id: string; name: string }[];
}

export function WidgetsStudio({ initialWidgets, grids }: WidgetsStudioProps) {
  const reduced = useReducedMotion();
  const [widgets, setWidgets] = useState<WidgetRow[]>(initialWidgets);
  const [selectedToken, setSelectedToken] = useState<string>(
    initialWidgets[0]?.token ?? ""
  );
  const origin = useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "http://localhost:3000"
  );
  const [setupTab, setSetupTab] = useState<"windows" | "android" | "iphone" | "thermal">(
    "windows"
  );
  const [previewFrame, setPreviewFrame] = useState<"desktop" | "phone" | "card">("desktop");
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [cacheBust, setCacheBust] = useState(1);

  // Create form state
  const [name, setName] = useState("");
  const [kind, setKind] = useState<WidgetKind>("daily_slip");
  const [period, setPeriod] = useState<WidgetPeriod>("week");
  const [gridId, setGridId] = useState<string>(grids[0]?.id ?? "");
  const [theme, setTheme] = useState<WidgetThemeId>("sticky_yellow");
  const [size, setSize] = useState<WidgetSize>("md");
  const [formErr, setFormErr] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const active = widgets.find((w) => w.token === selectedToken) ?? widgets[0] ?? null;

  const copyText = (key: string, text: string) => {
    navigator.clipboard.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (!name.trim()) {
      setFormErr("Give your widget a name.");
      return;
    }
    startTransition(async () => {
      const res = await createWidgetAction({
        name: name.trim(),
        kind,
        period,
        gridId: kind === "year_grid" || kind === "period_receipt" ? gridId || null : null,
        theme,
        size,
      });
      if (res.error || !res.widget) {
        setFormErr(res.error ?? "Could not create widget.");
        return;
      }
      setWidgets((prev) => [res.widget!, ...prev]);
      setSelectedToken(res.widget.token);
      setName("");
      setCacheBust((n) => n + 1);
    });
  };

  const handleDelete = (id: string) => {
    const remaining = widgets.filter((w) => w.id !== id);
    setWidgets(remaining);
    if (active?.id === id) {
      setSelectedToken(remaining[0]?.token ?? "");
    }
    startTransition(async () => {
      await deleteWidgetAction(id);
    });
  };

  const previewSrc = active ? `/w/${active.token}.png?v=${cacheBust}` : "";
  const imgLoaded = Boolean(previewSrc && loadedSrc === previewSrc);
  const bindPreviewImg = (el: HTMLImageElement | null) => {
    if (el && el.complete && el.naturalWidth > 0 && loadedSrc !== previewSrc) {
      setLoadedSrc(previewSrc);
    }
  };

  const pngUrl = active ? `${origin}/w/${active.token}.png` : "";
  const jsonUrl = active ? `${origin}/w/${active.token}.json` : "";
  const thermalUrl = active ? `${origin}/w/${active.token}.png?thermal=1` : "";
  const scriptableSnippet = active
    ? `// Paste into the free Scriptable app on iPhone
const url = "${pngUrl}";
const img = await new Request(url).loadImage();
const w = new ListWidget();
w.backgroundImage = img;
if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();`
    : "";

  const safeWidgetFileName = active
    ? active.name.replace(/[^a-zA-Z0-9_-]+/g, "-").slice(0, 32) || "widget"
    : "widget";
  const winLaunchCmd = active
    ? `powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File "$HOME\\Downloads\\DayslipWidget-${safeWidgetFileName}.ps1"`
    : "";

  return (
    <div className="flex flex-col gap-6">
      {/* STUDIO HEADER ROW */}
      <div className="flex flex-wrap items-baseline gap-3">
        <h1 className="font-hand-title text-[40px] sm:text-[44px] text-[#231F20] leading-none">
          WIDGET STUDIO
        </h1>
        <span className="font-handwritten text-[20px] text-[#6E655E]">
          Pin live sticky notes &amp; slips to your laptop or phone
        </span>
      </div>

      {/* 2-COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT COLUMN (4 of 12 cols) */}
        <aside className="lg:col-span-4 flex flex-col gap-6">
          {/* 1. MIST SKY STICKY NOTE: + NEW WIDGET */}
          <form
            onSubmit={handleCreate}
            className="sticky-note-card note-tilt-left bg-[#D8EAF8] border border-[#B9D9F2]"
          >
            <div className="relative h-5 bg-[#B9D9F2] w-full flex items-center justify-center">
              <div className="washi-tape-strip w-20 h-5 -mt-4 -rotate-1 rounded-[2px]" />
            </div>

            <div className="ruled-lines p-5 flex flex-col gap-3.5">
              <header className="flex items-center justify-between">
                <h2 className="font-hand-title text-[28px] leading-none text-[#231F20]">
                  + NEW WIDGET
                </h2>
                <PlusSquare className="w-4 h-4 text-[#231F20]" aria-hidden="true" />
              </header>

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#231F20]">Widget Name</span>
                <input
                  type="text"
                  maxLength={48}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Evening Mood Slip"
                  className="w-full rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[13px] text-[#231F20] focus:border-[#231F20]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Type</span>
                  <select
                    value={kind}
                    onChange={(e) => setKind(e.target.value as WidgetKind)}
                    className="w-full rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[12px] font-medium text-[#231F20] focus:border-[#231F20]"
                  >
                    <option value="daily_slip">Daily Result Slip</option>
                    <option value="period_receipt">Summary Receipt</option>
                    <option value="year_grid">Year Grid</option>
                    <option value="streak_card">Streak Card</option>
                  </select>
                </label>

                <div className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Size</span>
                  <div
                    className="grid grid-cols-3 gap-1 bg-[#EFE7DA] p-0.5 rounded-[4px] border border-[#C9BFAE]"
                    role="group"
                    aria-label="Widget size"
                  >
                    {(
                      [
                        { id: "sm", label: "S" },
                        { id: "md", label: "M" },
                        { id: "lg", label: "L" },
                      ] as const
                    ).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setSize(s.id)}
                        className={`py-1 rounded-[2px] text-[12px] font-semibold transition-colors duration-150 cursor-pointer ${
                          size === s.id
                            ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {kind === "period_receipt" && (
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Period</span>
                  <select
                    value={period}
                    onChange={(e) => setPeriod(e.target.value as WidgetPeriod)}
                    className="w-full rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[12px] font-medium text-[#231F20]"
                  >
                    <option value="week">Last 7 days</option>
                    <option value="month">This month</option>
                    <option value="year">This year</option>
                  </select>
                </label>
              )}

              {(kind === "year_grid" || kind === "period_receipt") && grids.length > 0 && (
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Grid</span>
                  <select
                    value={gridId}
                    onChange={(e) => setGridId(e.target.value)}
                    className="w-full rounded-[4px] bg-[#FFFDF8] border border-[#C9BFAE] px-2.5 py-1.5 text-[12px] font-medium text-[#231F20]"
                  >
                    {kind === "period_receipt" && <option value="">All Grids</option>}
                    {grids.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              {/* Visual Paper Theme Swatch Dots */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-[#231F20]">
                  Paper Theme ({WIDGET_THEME_LIST.find((t) => t.id === theme)?.label})
                </span>
                <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Widget theme">
                  {WIDGET_THEME_LIST.map((t) => {
                    const selected = theme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={t.label}
                        title={t.label}
                        onClick={() => setTheme(t.id)}
                        className={`w-7 h-7 rounded-[4px] stamp-press cursor-pointer ${
                          selected
                            ? "border-2 border-[#231F20] ring-2 ring-[#A64420]/40"
                            : "border border-[#C9BFAE] hover:border-[#231F20]"
                        }`}
                        style={{ backgroundColor: t.surface }}
                      />
                    );
                  })}
                </div>
              </div>

              {formErr && (
                <p className="text-[12px] font-semibold text-[#B3261E]">{formErr}</p>
              )}

              <button
                type="submit"
                disabled={isPending}
                className="desk-btn-primary mt-1 w-full px-4 py-2.5 rounded-[6px] text-[13px]"
              >
                {isPending ? "Creating…" : "Create Widget"}
              </button>
            </div>
          </form>

          {/* 2. BUTTER YELLOW STICKY NOTE: YOUR WIDGETS */}
          <article className="sticky-note-card note-tilt-right bg-[#FFF3B0] border border-[#F6E284]">
            <div className="relative h-5 bg-[#F6E284] w-full flex items-center justify-center">
              <div className="washi-tape-strip w-20 h-5 -mt-4 rotate-2 rounded-[2px]" />
            </div>

            <div className="ruled-lines p-5 flex flex-col gap-3">
              <header className="flex items-center justify-between">
                <h2 className="font-hand-title text-[28px] leading-none text-[#231F20]">
                  YOUR WIDGETS
                </h2>
                <span className="text-[12px] font-semibold text-[#231F20] tabular-nums">
                  {widgets.length} active
                </span>
              </header>

              {widgets.length === 0 ? (
                <p className="text-[13px] text-[#6E655E] py-3">
                  No widgets yet. Create one above to get a live PNG/JSON feed and Windows script.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {widgets.map((w) => {
                    const isSelected = active?.id === w.id;
                    return (
                      <div
                        key={w.id}
                        className={`flex items-center justify-between gap-2 rounded-[4px] transition-colors duration-150 ${
                          isSelected
                            ? "bg-[#FFFDF8] border-2 border-[#231F20]"
                            : "bg-[#FFFDF8]/80 border border-[#DFD5C5] hover:border-[#231F20]"
                        }`}
                      >
                        <button
                          type="button"
                          aria-pressed={isSelected}
                          onClick={() => {
                            if (selectedToken !== w.token) {
                              setSelectedToken(w.token);
                            }
                            setCacheBust((n) => n + 1);
                          }}
                          className="flex-1 min-w-0 flex items-center gap-2.5 text-left px-3 py-2 cursor-pointer"
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-[#2E9E6B] shrink-0"
                            aria-hidden="true"
                          />
                          <div className="flex flex-col min-w-0">
                            <span className="text-[13px] font-semibold text-[#231F20] leading-tight truncate">
                              {w.name}
                            </span>
                            <span className="text-[11px] text-[#6E655E] truncate">
                              {w.kind.replace("_", " ")} · {w.theme.replace("_", " ")} ·{" "}
                              {w.size.toUpperCase()}
                            </span>
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(w.id)}
                          aria-label={`Delete ${w.name}`}
                          className="text-[#6E655E] hover:text-[#B3261E] p-2 mr-1 shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </article>
        </aside>

        {/* RIGHT COLUMN: MAIN FOCAL SHOWCASE (8 of 12 cols) */}
        <section className="lg:col-span-8 flex flex-col gap-6 min-w-0">
          {active ? (
            <>
              {/* 1. INTERACTIVE DEVICE PREVIEW CANVAS */}
              <div className="rounded-[6px] border border-[#C9BFAE] bg-[#FFFDF8] p-5 shadow-xs flex flex-col gap-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <Eye className="w-4 h-4 text-[#C85A32] shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <h2 className="font-hand-title text-[28px] leading-none text-[#231F20] truncate">
                        LIVE DEVICE PREVIEW — {active.name}
                      </h2>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className="inline-flex items-center gap-1 p-1 rounded-[6px] bg-[#EFE7DA] border border-[#C9BFAE]"
                      role="tablist"
                      aria-label="Device preview frame"
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewFrame === "desktop"}
                        onClick={() => setPreviewFrame("desktop")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-semibold cursor-pointer ${
                          previewFrame === "desktop"
                            ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        <Laptop className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Windows</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewFrame === "phone"}
                        onClick={() => setPreviewFrame("phone")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-semibold cursor-pointer ${
                          previewFrame === "phone"
                            ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Phone</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={previewFrame === "card"}
                        onClick={() => setPreviewFrame("card")}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-[4px] text-[12px] font-semibold cursor-pointer ${
                          previewFrame === "card"
                            ? "bg-[#FFFDF8] text-[#231F20] shadow-xs"
                            : "text-[#6E655E] hover:text-[#231F20]"
                        }`}
                      >
                        <Square className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Card</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setCacheBust((n) => n + 1);
                      }}
                      aria-label="Refresh live widget image"
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE] text-[12px] font-semibold text-[#231F20] hover:bg-[#EFE7DA] stamp-press cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                {/* Animated Preview Stages */}
                <AnimatePresence mode="wait">
                  {previewFrame === "desktop" && (
                    <motion.div
                      key="stage-desktop"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="wallpaper-backdrop rounded-[6px] border border-[#DFD5C5] p-5 sm:p-6 min-h-[380px] flex flex-col justify-between relative overflow-hidden"
                    >
                      <div className="flex items-start justify-between gap-4">
                        {/* Subtle Desktop Icons on Left */}
                        <div className="hidden sm:flex flex-col gap-4 opacity-85 shrink-0">
                          <div className="flex flex-col items-center gap-1 w-14">
                            <span className="w-9 h-9 rounded-[4px] bg-[#FFFDF8]/90 border border-[#C9BFAE] flex items-center justify-center">
                              <Folder className="w-4 h-4 text-[#231F20]" aria-hidden="true" />
                            </span>
                            <span className="text-[11px] font-semibold text-[#231F20]">Notes</span>
                          </div>
                          <div className="flex flex-col items-center gap-1 w-14">
                            <span className="w-9 h-9 rounded-[4px] bg-[#FFFDF8]/90 border border-[#C9BFAE] flex items-center justify-center">
                              <ReceiptText className="w-4 h-4 text-[#C85A32]" aria-hidden="true" />
                            </span>
                            <span className="text-[11px] font-semibold text-[#231F20]">
                              Dayslip
                            </span>
                          </div>
                        </div>

                        {/* Floating Real PNG Widget */}
                        <div className="ml-auto relative w-full max-w-[260px] min-h-[220px] shadow-xl rounded-[4px] overflow-hidden border border-[#231F20]/20 bg-white/40 sm:-rotate-[0.6deg]">
                          {!imgLoaded && (
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-[#EFE7DA] animate-pulse"
                            />
                          )}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            ref={bindPreviewImg}
                            src={previewSrc}
                            alt={`${active.name} on Windows desktop`}
                            onLoad={() => setLoadedSrc(previewSrc)}
                            onError={() => setLoadedSrc(previewSrc)}
                            className={`relative w-full h-auto block transition-opacity duration-200 ${
                              imgLoaded ? "opacity-100" : "opacity-0"
                            }`}
                          />
                        </div>
                      </div>

                      {/* Subtle Windows Taskbar */}
                      <div className="mt-6 h-9 rounded-[4px] bg-[#FFFDF8]/90 border border-[#C9BFAE] px-4 flex items-center justify-between text-[12px]">
                        <span className="font-semibold text-[#6E655E]">
                          Windows Desktop · 60s auto-refresh
                        </span>
                        <span className="font-receipt-mono text-[#231F20] tabular-nums">
                          /w/{active.token.slice(0, 8)}….png
                        </span>
                      </div>
                    </motion.div>
                  )}

                  {previewFrame === "phone" && (
                    <motion.div
                      key="stage-phone"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="wallpaper-backdrop rounded-[6px] border border-[#DFD5C5] p-6 min-h-[380px] flex items-center justify-center"
                    >
                      <div className="w-[268px] rounded-[24px] bg-[#FFFDF8] border-4 border-[#231F20] p-4 shadow-lg flex flex-col gap-3.5">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#231F20] tabular-nums">
                          <span>9:41</span>
                          <span>5G</span>
                        </div>
                        <div className="relative min-h-[180px] rounded-[6px] overflow-hidden border border-[#C9BFAE] shadow-xs bg-white">
                          {!imgLoaded && (
                            <div
                              aria-hidden="true"
                              className="absolute inset-0 bg-[#EFE7DA] animate-pulse"
                            />
                          )}
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            ref={bindPreviewImg}
                            src={previewSrc}
                            alt={`${active.name} on phone home screen`}
                            onLoad={() => setLoadedSrc(previewSrc)}
                            onError={() => setLoadedSrc(previewSrc)}
                            className={`relative w-full h-auto block transition-opacity duration-200 ${
                              imgLoaded ? "opacity-100" : "opacity-0"
                            }`}
                          />
                        </div>
                        <div className="grid grid-cols-4 gap-2.5 pt-1">
                          <span className="h-9 rounded-[8px] bg-[#EFE7DA] border border-[#DFD5C5]" />
                          <span className="h-9 rounded-[8px] bg-[#EFE7DA] border border-[#DFD5C5]" />
                          <span className="h-9 rounded-[8px] bg-[#EFE7DA] border border-[#DFD5C5]" />
                          <span className="h-9 rounded-[8px] bg-[#EFE7DA] border border-[#DFD5C5]" />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {previewFrame === "card" && (
                    <motion.div
                      key="stage-card"
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.985 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="relative rounded-[6px] bg-[#F5EFE6] border border-dashed border-[#C9BFAE] p-5 flex items-center justify-center min-h-[340px]"
                    >
                      {!imgLoaded && (
                        <div
                          aria-hidden="true"
                          className="absolute inset-5 rounded-[4px] bg-[#EFE7DA] animate-pulse"
                        />
                      )}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        ref={bindPreviewImg}
                        src={previewSrc}
                        alt={active.name}
                        onLoad={() => setLoadedSrc(previewSrc)}
                        onError={() => setLoadedSrc(previewSrc)}
                        className={`relative max-w-full max-h-[520px] rounded-[4px] shadow-md border border-[#C9BFAE] transition-opacity duration-200 ${
                          imgLoaded ? "opacity-100" : "opacity-0"
                        }`}
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* 2. MATCHA SAGE STICKY NOTE: ADD TO YOUR DEVICE (4 TABS) */}
              <article className="sticky-note-card bg-[#D8EFE0] border border-[#BAE1C8]">
                <div className="relative h-5 bg-[#BAE1C8] w-full flex items-center justify-center">
                  <div className="washi-tape-strip w-24 h-5 -mt-4 -rotate-1 rounded-[2px]" />
                </div>

                <div className="ruled-lines p-5 flex flex-col gap-4">
                  <header className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-hand-title text-[28px] leading-none text-[#231F20]">
                      ADD TO YOUR DEVICE
                    </h2>
                    <span className="text-[12px] font-semibold text-[#231F20]">
                      {copiedKey ? "Copied to clipboard" : "Ready to pin"}
                    </span>
                  </header>

                  {/* 4 Clean Tabs */}
                  <div
                    className="flex flex-wrap items-center gap-1.5 border-b border-[#BAE1C8] pb-2.5"
                    role="tablist"
                    aria-label="Device setup instructions"
                  >
                    {(
                      [
                        { id: "windows", label: "Windows Desktop", Icon: Laptop },
                        { id: "android", label: "Android (KWGT)", Icon: Smartphone },
                        { id: "iphone", label: "iPhone (Scriptable)", Icon: Smartphone },
                        { id: "thermal", label: "57mm Thermal Printer", Icon: Printer },
                      ] as const
                    ).map(({ id, label, Icon }) => {
                      const isSel = setupTab === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={isSel}
                          onClick={() => setSetupTab(id)}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-[12px] font-semibold stamp-press cursor-pointer ${
                            isSel
                              ? "bg-[#FFFDF8] text-[#231F20] border border-[#231F20]"
                              : "bg-[#FFFDF8]/70 text-[#231F20] border border-[#BAE1C8] hover:border-[#231F20]"
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Tab Panels */}
                  {setupTab === "windows" && (
                    <div className="flex flex-col gap-3">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-[13px] text-[#231F20] max-w-md">
                          Pin a live borderless sticky note to your Windows desktop corner — drag
                          anywhere, right-click to refresh, pin on top, or print to thermal inbox.
                        </p>
                        <a
                          href={`/api/widget-script/${active.token}`}
                          className="desk-btn-primary px-3.5 py-2 rounded-[6px] text-[12px] shrink-0"
                        >
                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Download .ps1 Floating Widget</span>
                        </a>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-[#FFFDF8] border border-[#C9BFAE] rounded-[4px] px-3 py-2">
                        <code className="font-receipt-mono text-[12px] text-[#231F20] truncate min-w-0">
                          {winLaunchCmd}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText("win", winLaunchCmd)}
                          className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#A64420] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === "win" ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#2E9E6B]" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" /> Copy
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {setupTab === "android" && (
                    <div className="flex flex-col gap-2.5">
                      <p className="text-[13px] text-[#231F20]">
                        Paste either the live PNG image URL or JSON feed into your KWGT or Web
                        Image Widget formula:
                      </p>
                      <div className="flex items-center justify-between gap-2 bg-[#FFFDF8] border border-[#C9BFAE] rounded-[4px] px-3 py-2">
                        <code className="font-receipt-mono text-[12px] text-[#231F20] truncate min-w-0">
                          {pngUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText("android-png", pngUrl)}
                          className="text-[12px] font-semibold text-[#A64420] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === "android-png" ? "Copied" : "Copy PNG"}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2 bg-[#FFFDF8] border border-[#C9BFAE] rounded-[4px] px-3 py-2">
                        <code className="font-receipt-mono text-[12px] text-[#231F20] truncate min-w-0">
                          {jsonUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText("android-json", jsonUrl)}
                          className="text-[12px] font-semibold text-[#A64420] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === "android-json" ? "Copied" : "Copy JSON"}
                        </button>
                      </div>
                    </div>
                  )}

                  {setupTab === "iphone" && (
                    <div className="flex flex-col gap-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[13px] text-[#231F20]">
                          Copy this Scriptable snippet into a new iOS home-screen script:
                        </p>
                        <button
                          type="button"
                          onClick={() => copyText("ios", scriptableSnippet)}
                          className="text-[12px] font-semibold text-[#A64420] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === "ios" ? "Copied" : "Copy Snippet"}
                        </button>
                      </div>
                      <pre className="bg-[#FFFDF8] border border-[#C9BFAE] rounded-[4px] p-3 font-receipt-mono text-[12px] text-[#231F20] overflow-x-auto">
                        {scriptableSnippet}
                      </pre>
                    </div>
                  )}

                  {setupTab === "thermal" && (
                    <div className="flex flex-col gap-2.5">
                      <p className="text-[13px] text-[#231F20]">
                        Direct 384px 1-bit monochrome endpoint compatible with{" "}
                        <code className="font-receipt-mono">thermal-kit/windows/watch.py</code> &amp;
                        catprinter:
                      </p>
                      <div className="flex items-center justify-between gap-2 bg-[#FFFDF8] border border-[#C9BFAE] rounded-[4px] px-3 py-2">
                        <code className="font-receipt-mono text-[12px] text-[#231F20] truncate min-w-0">
                          {thermalUrl}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyText("thermal", thermalUrl)}
                          className="text-[12px] font-semibold text-[#A64420] hover:underline shrink-0 cursor-pointer"
                        >
                          {copiedKey === "thermal" ? "Copied" : "Copy URL"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </article>
            </>
          ) : (
            <div className="sticky-note-card bg-[#FFF3B0] border border-[#F6E284] p-8 text-center text-[#6E655E]">
              Create your first widget on the left to preview it live across Windows, Phone, and
              57mm Thermal Paper.
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
