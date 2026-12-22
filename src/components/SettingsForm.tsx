"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Save } from "lucide-react";
import { updateProfileAction } from "@/app/journals/actions";
import { HANDWRITING_FONTS, type HandwritingFontId } from "@/lib/palette";

interface SettingsFormProps {
  initialName: string;
  initialCity: string;
  initialSlipTitle: string;
  initialGoals: string;
  initialSoundEnabled: boolean;
  initialHandwritingFont: HandwritingFontId;
}

export function SettingsForm({
  initialName,
  initialCity,
  initialSlipTitle,
  initialGoals,
  initialSoundEnabled,
  initialHandwritingFont,
}: SettingsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(initialName);
  const [city, setCity] = useState(initialCity);
  const [slipTitle, setSlipTitle] = useState(initialSlipTitle);
  const [goals, setGoals] = useState(initialGoals);
  const [soundEnabled, setSoundEnabled] = useState(initialSoundEnabled);
  const [handwritingFont, setHandwritingFont] =
    useState<HandwritingFontId>(initialHandwritingFont);
  const [statusLabel, setStatusLabel] = useState<string>("All changes saved");
  const [isPending, startTransition] = useTransition();
  const savedFontRef = useRef<HandwritingFontId>(initialHandwritingFont);

  useEffect(() => {
    const root = document.querySelector("[data-hand-font]");
    if (root) root.setAttribute("data-hand-font", handwritingFont);
  }, [handwritingFont]);

  useEffect(() => {
    return () => {
      const root = document.querySelector("[data-hand-font]");
      if (root) root.setAttribute("data-hand-font", savedFontRef.current);
    };
  }, []);

  const markDirty = () => {
    setStatusLabel("Unsaved changes");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusLabel("Saving…");
    startTransition(async () => {
      const res = await updateProfileAction({
        name,
        city,
        slipTitle,
        goals,
        soundEnabled,
        handwritingFont,
      });
      if (res.ok) {
        savedFontRef.current = handwritingFont;
        setStatusLabel("Preferences saved");
        router.refresh();
      } else {
        setStatusLabel("Could not save");
      }
    });
  };

  return (
    <div className="flex justify-center pt-1">
      <form
        onSubmit={handleSubmit}
        className="sticky-note-card bg-[#FCE2CE] border border-[#F6CAA9] w-full max-w-3xl sm:-rotate-[0.25deg]"
      >
        <div className="relative h-6 bg-[#F6CAA9] w-full flex items-center justify-center">
          <div className="washi-tape-strip w-28 h-6 -mt-5 rotate-1 rounded-[2px]" />
        </div>

        <div className="ruled-lines p-6 sm:p-7 flex flex-col gap-6">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F6CAA9] pb-3.5">
            <div>
              <h1 className="font-hand-title text-[40px] sm:text-[42px] text-[#231F20] leading-none">
                DESK &amp; SLIP PREFERENCES
              </h1>
              <p className="text-[13px] text-[#231F20]/85 mt-1">
                Customise your handwriting pen, thermal slip masthead, and weather stamp.
              </p>
            </div>
            <span
              role="status"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[12px] font-semibold shrink-0 ${
                statusLabel === "Preferences saved"
                  ? "bg-[#D8EFE0] border-[#2E9E6B] text-[#231F20]"
                  : "bg-[#FFFDF8] border-[#C9BFAE] text-[#231F20]"
              }`}
            >
              {statusLabel === "Preferences saved" && (
                <Check className="w-3.5 h-3.5 text-[#2E9E6B]" aria-hidden="true" />
              )}
              <span>{statusLabel}</span>
            </span>
          </header>

          {/* VISUAL HANDWRITING FONT PICKER (4 MINI RULED YELLOW STICKY CARDS) */}
          <section className="flex flex-col gap-2.5">
            <span className="text-[13px] font-semibold text-[#231F20]">
              Handwriting Font Picker
            </span>
            <div
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5"
              role="radiogroup"
              aria-label="Handwriting font options"
            >
              {HANDWRITING_FONTS.map((f) => {
                const active = handwritingFont === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setHandwritingFont(f.id);
                      markDirty();
                    }}
                    className={`text-left bg-[#FFF3B0] rounded-[2px] p-3.5 shadow-xs flex flex-col justify-between gap-2.5 stamp-press cursor-pointer ${
                      active
                        ? "border-2 border-[#231F20]"
                        : "border border-[#F6E284] hover:border-[#231F20]"
                    }`}
                  >
                    <div className="h-2 bg-[#F6E284] -mx-3.5 -mt-3.5" />
                    <div className="flex flex-col gap-1">
                      <span
                        className="text-[24px] leading-tight font-bold text-[#231F20]"
                        style={{ fontFamily: f.headingFamily }}
                      >
                        14 Day Streak
                      </span>
                      <span
                        className="text-[18px] leading-snug text-[#231F20]"
                        style={{ fontFamily: f.bodyFamily }}
                      >
                        Slow pour-over morning
                      </span>
                    </div>
                    <span className="border-t border-[#F6E284] pt-1.5 flex items-end justify-between gap-1">
                      <span className="flex flex-col leading-tight min-w-0">
                        <span className="text-[10px] font-receipt-mono uppercase text-[#6E655E]">
                          {f.badge}
                        </span>
                        <span className="text-[11px] font-semibold text-[#231F20]">
                          {f.label}
                        </span>
                      </span>
                      {active && (
                        <Check className="w-3.5 h-3.5 text-[#A64420] shrink-0" aria-hidden="true" />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* FORM FIELDS */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-[#231F20]">Display Name</span>
              <input
                id="s-name"
                type="text"
                maxLength={60}
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  markDirty();
                }}
                className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 text-[14px] text-[#231F20] focus:border-[#231F20]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="flex items-center justify-between text-[12px] font-semibold text-[#231F20]">
                <span>Custom Slip Title (max 24 chars)</span>
                <span className="tabular-nums text-[#6E655E]">{slipTitle.length} / 24</span>
              </span>
              <input
                id="s-title"
                type="text"
                maxLength={24}
                value={slipTitle}
                onChange={(e) => {
                  setSlipTitle(e.target.value);
                  markDirty();
                }}
                placeholder="THE DAILY ISSUE"
                className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 font-receipt-title text-[14px] text-[#231F20] uppercase focus:border-[#231F20]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-[#231F20]">
                City (for free Open-Meteo weather)
              </span>
              <input
                id="s-city"
                type="text"
                maxLength={60}
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  markDirty();
                }}
                placeholder="e.g. Kyoto, Mumbai, London"
                className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 text-[14px] text-[#231F20] focus:border-[#231F20]"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="text-[12px] font-semibold text-[#231F20]">
                Yearly Intention / Goal
              </span>
              <input
                id="s-goals"
                type="text"
                maxLength={240}
                value={goals}
                onChange={(e) => {
                  setGoals(e.target.value);
                  markDirty();
                }}
                placeholder="Consistent mornings, reading 12 books…"
                className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 text-[14px] text-[#231F20] focus:border-[#231F20]"
              />
            </label>
          </div>

          {/* TAP SOUND TOGGLE & SAVE */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[#F6CAA9]">
            <label className="inline-flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                checked={soundEnabled}
                onChange={(e) => {
                  setSoundEnabled(e.target.checked);
                  markDirty();
                }}
                className="w-4 h-4 rounded-[2px] accent-[#A64420]"
              />
              <span className="flex flex-col">
                <span className="text-[13px] font-semibold text-[#231F20]">
                  Tap Sound &amp; Paper Rustle
                </span>
                <span className="text-[12px] text-[#231F20]/80">
                  Play a soft rubber-stamp click when colouring cells
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={isPending}
              className="desk-btn-primary px-6 py-2.5 rounded-[6px] text-[14px]"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{isPending ? "Saving…" : "Save Preferences"}</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
