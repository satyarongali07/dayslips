import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  HardDriveDownload,
  Laptop,
  Monitor,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getWindowsReleaseInfo } from "@/lib/release";
import { DayslipMark, PaperReveal } from "@/components/MotionPrimitives";

export const dynamic = "force-dynamic";

function formatBytes(bytes: number): string {
  if (bytes <= 0) return "Not built yet";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default async function DownloadPage() {
  const user = await getCurrentUser();
  const signedIn = Boolean(user);
  const release = getWindowsReleaseInfo();

  return (
    <div className="max-w-[1160px] mx-auto px-4 sm:px-8 pt-5 sm:pt-6 pb-16 flex flex-col gap-12">
      <header className="flex items-center justify-between gap-4 pb-4 border-b border-[#DFD5C5]">
        <Link href="/" className="shrink-0">
          <DayslipMark />
        </Link>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6E655E] hover:text-[#231F20] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back</span>
          </Link>
          <Link
            href={signedIn ? "/journals" : "/signup"}
            className="desk-btn-secondary text-[13px] px-4 py-2"
          >
            <span>{signedIn ? "Open web desk" : "Open web app"}</span>
          </Link>
        </div>
      </header>

      <section className="grid lg:grid-cols-[1.25fr_0.95fr] gap-8 items-start">
        <PaperReveal className="flex flex-col gap-5">
          <div className="inline-flex self-start items-center gap-2 px-3 py-1 rounded-full bg-[#FFFDF8] border border-[#DFD5C5] text-[11px] font-receipt-mono font-bold uppercase tracking-[0.06em] text-[#6E655E]">
            <Monitor className="w-3.5 h-3.5 text-[#A64420]" aria-hidden="true" />
            <span>Windows 10 / 11 · v{release.version}</span>
          </div>

          <h1 className="font-fraunces font-semibold text-[40px] sm:text-[52px] leading-[1.06] tracking-[-0.03em] text-[#231F20] text-balance">
            Download Dayslip
          </h1>
          <p className="text-[17px] leading-[1.6] text-[#6E655E] max-w-[560px]">
            Your year in squares. Your progress in print. Keep floating sticky-note widgets
            pinned on your Windows desktop, check in with one click, and print yesterday&apos;s
            receipt from your system tray.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {release.available ? (
              <a
                href={release.downloadUrl}
                className="desk-btn-primary text-[15px] px-7 py-3.5"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>Download Dayslip ({formatBytes(release.sizeBytes)})</span>
              </a>
            ) : (
              <div className="inline-flex items-center gap-2 px-5 py-3 rounded-[10px] bg-[#FFF3B0] border border-[#E8D36B] text-[14px] font-medium text-[#231F20]">
                <HardDriveDownload className="w-4 h-4 text-[#A64420]" aria-hidden="true" />
                <span>Installer build is currently unavailable on this server.</span>
              </div>
            )}
            <Link
              href={signedIn ? "/journals" : "/signup"}
              className="desk-btn-secondary text-[14px] px-5 py-3.5"
            >
              <span>Use web app instead</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>

          {release.available && (
            <div className="bg-[#FFFDF8] border border-[#DFD5C5] rounded-[12px] p-4 flex flex-col gap-1.5 text-[12px] font-receipt-mono text-[#6E655E]">
              <div className="flex flex-wrap justify-between gap-2">
                <span>File: <strong className="text-[#231F20]">{release.fileName}</strong></span>
                <span>Released: <strong className="text-[#231F20]">{release.releaseDate}</strong></span>
              </div>
              <div className="break-all">
                SHA-256: <span className="text-[#231F20]">{release.sha256}</span>
              </div>
            </div>
          )}
        </PaperReveal>

        <PaperReveal delay={0.06} className="relative">
          <div className="washi-tape-strip w-24 h-5 -rotate-1 mx-auto -mb-2.5 relative z-20 rounded-[1px]" />
          <div className="bg-[#FFF3B0] sticky-note-card border border-[#F6E284]">
            <div className="h-[26px] bg-[#F6E284] px-4 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]">
              <span>INSTALL IN 3 STEPS</span>
              <span>NO DEV TOOLS</span>
            </div>
            <div className="p-6 ruled-lines flex flex-col gap-4">
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#231F20] text-[#FFFDF8] text-[12px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <div className="font-semibold text-[14px] text-[#231F20]">Run Dayslip-Setup-{release.version}.exe</div>
                  <p className="text-[13px] text-[#5B524A]">Per-user install inside your AppData folder — no admin rights, Python, or Node required.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#231F20] text-[#FFFDF8] text-[12px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <div className="font-semibold text-[14px] text-[#231F20]">Sign in to your Dayslip server</div>
                  <p className="text-[13px] text-[#5B524A]">Your desktop token is encrypted with Windows DPAPI. Passwords are never stored locally.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="w-6 h-6 rounded-full bg-[#231F20] text-[#FFFDF8] text-[12px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <div className="font-semibold text-[14px] text-[#231F20]">Pin your sticky-note widgets</div>
                  <p className="text-[13px] text-[#5B524A]">Add Small, Medium, Large, or Receipt widgets right from the system tray.</p>
                </div>
              </div>
            </div>
          </div>
        </PaperReveal>
      </section>

      {/* Web vs Desktop comparison */}
      <section className="grid md:grid-cols-2 gap-6">
        <div className="bg-[#FFFDF8] border border-[#DFD5C5] rounded-[14px] p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[#231F20] font-semibold text-[16px]">
            <Laptop className="w-4 h-4 text-[#A64420]" aria-hidden="true" />
            <span>Dayslip Web Application</span>
          </div>
          <p className="text-[13px] text-[#6E655E]">
            Runs in any browser. Best for creating annual grids, reviewing full 365/366-day
            history, customizing themes, and managing public share links.
          </p>
          <ul className="flex flex-col gap-2 text-[13px] text-[#231F20] pt-1">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Full Year-in-Squares studio &amp; leap-year navigation</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Personal Challenges &amp; +50 XP milestones</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Receipt Studio (8 themes, weekly/monthly/yearly)</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Revocable public achievement sharing</li>
          </ul>
        </div>

        <div className="bg-[#D8F3DC]/60 border border-[#A9D9B2] rounded-[14px] p-6 flex flex-col gap-3">
          <div className="flex items-center gap-2 text-[#1B2E1E] font-semibold text-[16px]">
            <Sparkles className="w-4 h-4 text-[#2A6E3F]" aria-hidden="true" />
            <span>Dayslip for Windows Desktop</span>
          </div>
          <p className="text-[13px] text-[#3E5843]">
            Connects to your Dayslip account for instant ambient accountability right on your
            desktop — even when your browser is closed or offline.
          </p>
          <ul className="flex flex-col gap-2 text-[13px] text-[#1B2E1E] pt-1">
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Multiple floating sticky-note widgets (Small, Medium, Large, Receipt)</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Windows System Tray with 8 quick actions &amp; optional Startup</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />Offline cached receipt &amp; queued check-in sync</li>
            <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-[#2A6E3F] shrink-0" aria-hidden="true" />One-click 384px thermal export to MorningSlips inbox</li>
          </ul>
        </div>
      </section>

      {/* Release Notes + Requirements + Privacy */}
      <section className="grid md:grid-cols-3 gap-6">
        <div className="bg-[#FFFDF8] border border-[#DFD5C5] rounded-[14px] p-5 flex flex-col gap-2.5">
          <h2 className="font-receipt-mono font-bold text-[12px] tracking-[0.06em] uppercase text-[#231F20]">
            System Requirements
          </h2>
          <ul className="text-[13px] text-[#6E655E] flex flex-col gap-1.5">
            <li>Windows 10 (1809+) or Windows 11 (64-bit)</li>
            <li>Built-in .NET Framework 4.x (preinstalled on Windows)</li>
            <li>~5 MB disk space</li>
            <li>Optional: 57mm thermal printer + watcher</li>
          </ul>
        </div>

        <div className="bg-[#FFFDF8] border border-[#DFD5C5] rounded-[14px] p-5 flex flex-col gap-2.5">
          <h2 className="font-receipt-mono font-bold text-[12px] tracking-[0.06em] uppercase text-[#231F20]">
            Release Notes · v{release.version}
          </h2>
          <ul className="text-[13px] text-[#6E655E] flex flex-col gap-1.5">
            {release.notes.map((n) => (
              <li key={n}>• {n}</li>
            ))}
          </ul>
        </div>

        <div className="bg-[#FFFDF8] border border-[#DFD5C5] rounded-[14px] p-5 flex flex-col gap-2.5">
          <h2 className="font-receipt-mono font-bold text-[12px] tracking-[0.06em] uppercase text-[#231F20] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#A64420]" aria-hidden="true" />
            <span>Privacy &amp; Security</span>
          </h2>
          <ul className="text-[13px] text-[#6E655E] flex flex-col gap-1.5">
            <li>Passwords are hashed on the server and never stored on your PC.</li>
            <li>Desktop bearer tokens are encrypted with Windows DPAPI.</li>
            <li>Public share links strip private notes and email addresses.</li>
            <li>Uninstall cleanly from Windows Settings → Installed Apps.</li>
          </ul>
        </div>
      </section>
    </div>
  );
}
