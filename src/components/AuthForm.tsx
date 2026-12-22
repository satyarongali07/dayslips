"use client";

import { useActionState, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeft, CheckCircle2, Circle, Eye, EyeOff } from "lucide-react";
import type { AuthActionState } from "@/app/(auth)/actions";
import { DayslipMark, EASE_OUT } from "@/components/MotionPrimitives";

interface AuthFormProps {
  mode: "login" | "signup";
  action: (prev: AuthActionState, formData: FormData) => Promise<AuthActionState>;
}

function checkRules(pw: string) {
  return [
    { key: "len", label: "8+ chars", ok: pw.length >= 8 },
    { key: "upper", label: "Uppercase", ok: /[A-Z]/.test(pw) },
    { key: "lower", label: "Lowercase", ok: /[a-z]/.test(pw) },
    { key: "num", label: "Number", ok: /[0-9]/.test(pw) },
    { key: "sym", label: "Symbol", ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

export function AuthForm({ mode, action }: AuthFormProps) {
  const [state, formAction, pending] = useActionState(action, {});
  const [showPw, setShowPw] = useState(false);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const reduced = useReducedMotion();

  const tz = useSyncExternalStore(
    () => () => {},
    () => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
      } catch {
        return "UTC";
      }
    },
    () => "UTC"
  );

  const rules = checkRules(password);
  const allRulesOk = rules.every((r) => r.ok);
  const signupReady = mode === "signup" ? allRulesOk && password === confirmPassword : true;

  const isSignup = mode === "signup";
  const noteBg = isSignup
    ? "bg-[#D8EFE0] border-[#BAE1C8]"
    : "bg-[#FFF3B0] border-[#F6E284]";
  const stripBg = isSignup ? "bg-[#BAE1C8]" : "bg-[#F6E284]";

  return (
    <div className="min-h-screen flex flex-col">
      {/* Minimal Top Bar */}
      <header className="w-full max-w-[1440px] mx-auto px-5 sm:px-8 pt-6 flex items-center justify-between gap-4">
        <Link href="/" className="shrink-0">
          <DayslipMark />
        </Link>

        <Link
          href="/"
          className="text-[13px] font-semibold text-[#6E655E] hover:text-[#231F20] inline-flex items-center gap-1.5 transition-colors duration-150"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to desk overview</span>
        </Link>
      </header>

      {/* Centered Sticky Note Auth Card */}
      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <motion.article
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.975 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.34, ease: EASE_OUT }}
          className={`sticky-note-card border w-full max-w-[468px] sm:-rotate-[0.4deg] transition-colors duration-200 ${noteBg}`}
        >
          {/* Adhesive Strip + Translucent Washi Tape */}
          <div
            className={`relative h-6 w-full flex items-center justify-center transition-colors duration-200 ${stripBg}`}
          >
            <div className="washi-tape-strip w-28 h-6 -mt-5 -rotate-1 rounded-[2px]" />
          </div>

          <div className="ruled-lines p-6 sm:p-7 flex flex-col gap-5">
            {/* Mode Switcher & Heading */}
            <header className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-amatic text-[40px] sm:text-[42px] text-[#231F20] leading-none tracking-[0.02em]">
                  {isSignup ? "OPEN YOUR DESK" : "WELCOME BACK"}
                </h1>
                <p className="font-pompiere text-[19px] text-[#231F20] mt-1 leading-snug">
                  {isSignup
                    ? "Start your 2026 colour grids & thermal slips"
                    : "Pick up where you left off on your desk"}
                </p>
              </div>

              <nav
                className="inline-flex items-center gap-1 p-1 rounded-[6px] bg-[#FFFDF8] border border-[#C9BFAE] shrink-0"
                aria-label="Authentication mode"
              >
                <Link
                  href="/signup"
                  aria-current={isSignup ? "page" : undefined}
                  className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold transition-colors duration-150 ${
                    isSignup
                      ? "bg-[#231F20] text-[#F5EFE6]"
                      : "text-[#231F20] hover:bg-[#EFE7DA]"
                  }`}
                >
                  Sign Up
                </Link>
                <Link
                  href="/login"
                  aria-current={!isSignup ? "page" : undefined}
                  className={`px-3 py-1 rounded-[4px] text-[12px] font-semibold transition-colors duration-150 ${
                    !isSignup
                      ? "bg-[#231F20] text-[#F5EFE6]"
                      : "text-[#231F20] hover:bg-[#EFE7DA]"
                  }`}
                >
                  Log In
                </Link>
              </nav>
            </header>

            <form action={formAction} className="flex flex-col gap-4">
              <input type="hidden" name="timezone" value={tz} />

              {isSignup && (
                <label className="flex flex-col gap-1">
                  <span className="text-[12px] font-semibold text-[#231F20]">Name</span>
                  <input
                    id="name"
                    name="name"
                    type="text"
                    required
                    minLength={2}
                    maxLength={60}
                    autoComplete="name"
                    placeholder="Your name on the slip"
                    className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 text-[14px] text-[#231F20] placeholder:text-[#6E655E]/70 focus:border-[#231F20]"
                  />
                </label>
              )}

              <label className="flex flex-col gap-1">
                <span className="text-[12px] font-semibold text-[#231F20]">Email</span>
                <input
                  id="email"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 text-[14px] text-[#231F20] placeholder:text-[#6E655E]/70 focus:border-[#231F20]"
                />
              </label>

              <div className="flex flex-col gap-1">
                <label htmlFor="password" className="text-[12px] font-semibold text-[#231F20]">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="password"
                    name="password"
                    type={showPw ? "text" : "password"}
                    required
                    maxLength={72}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isSignup ? "Create a strong password" : "Enter your password"}
                    className="w-full rounded-[4px] bg-white border border-[#C9BFAE] pl-3 pr-11 py-2 text-[14px] text-[#231F20] placeholder:text-[#6E655E]/70 focus:border-[#231F20]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? "Hide password" : "Show password"}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center rounded-[4px] text-[#6E655E] hover:text-[#231F20] cursor-pointer"
                  >
                    {showPw ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {isSignup && (
                <>
                  {/* 5 Tidy Password Rule Pill Badges */}
                  <ul className="flex flex-wrap items-center gap-1.5" aria-label="Password strength rules">
                    {rules.map((r) => (
                      <li
                        key={r.key}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-medium border transition-colors duration-150 ${
                          r.ok
                            ? "bg-[#FFFDF8] border-[#2E9E6B] text-[#231F20]"
                            : "bg-[#EFE7DA]/85 border-[#C9BFAE] text-[#6E655E]"
                        }`}
                      >
                        {r.ok ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#2E9E6B] shrink-0" aria-hidden="true" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-[#6E655E] shrink-0" aria-hidden="true" />
                        )}
                        <span>{r.label}</span>
                      </li>
                    ))}
                  </ul>

                  <label className="flex flex-col gap-1">
                    <span className="text-[12px] font-semibold text-[#231F20]">
                      Confirm Password
                    </span>
                    <input
                      id="confirmPassword"
                      name="confirmPassword"
                      type={showPw ? "text" : "password"}
                      required
                      maxLength={72}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-[4px] bg-white border border-[#C9BFAE] px-3 py-2 text-[14px] text-[#231F20] placeholder:text-[#6E655E]/70 focus:border-[#231F20]"
                    />
                    {confirmPassword && confirmPassword !== password && (
                      <span className="text-[12px] font-medium text-[#B3261E] mt-0.5">
                        Passwords don&apos;t match yet.
                      </span>
                    )}
                    {allRulesOk && !confirmPassword && (
                      <span className="text-[12px] font-medium text-[#6E655E] mt-0.5">
                        Re-enter your password above to enable account creation.
                      </span>
                    )}
                  </label>
                </>
              )}

              {state?.error && (
                <div
                  role="alert"
                  className="rounded-[4px] border border-[#B3261E] bg-[#FFFDF8] px-3 py-2 text-[13px] font-medium text-[#B3261E]"
                >
                  {state.error}
                </div>
              )}

              <button
                type="submit"
                disabled={pending || !signupReady}
                className="desk-btn-ink mt-1 w-full px-5 py-3 text-[14px]"
              >
                {pending
                  ? isSignup
                    ? "Creating your desk…"
                    : "Opening your desk…"
                  : isSignup
                    ? "Create my Dayslip desk"
                    : "Open my desk"}
              </button>
            </form>
          </div>
        </motion.article>
      </main>
    </div>
  );
}
