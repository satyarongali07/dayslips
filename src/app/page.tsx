import Link from "next/link";
import { ArrowRight, Monitor, PenSquare, ReceiptText } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getWindowsReleaseInfo } from "@/lib/release";
import {
  CrossDeviceBento,
  HeroDeskFlatLay,
  HowYourDeskWorks,
  InteractiveReceiptShowcase,
  PaperAndHandwritingShowcase,
} from "@/components/LandingInteractive";
import { DayslipMark, PaperReveal } from "@/components/MotionPrimitives";

export default async function HomePage() {
  const user = await getCurrentUser();
  const signedIn = Boolean(user);
  const release = getWindowsReleaseInfo();

  return (
    <div id="top" className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 pt-5 sm:pt-6 pb-14 flex flex-col gap-16 sm:gap-20">
      {/* 1. MINIMAL STATIONERY HEADER */}
      <header className="flex items-center justify-between gap-2 sm:gap-4 pb-4 border-b border-[#DFD5C5]">
        <Link href="/" className="shrink-0">
          <DayslipMark />
        </Link>

        <nav aria-label="Primary" className="hidden md:flex items-center gap-8 text-[14px] font-medium text-[#6E655E]">
          <a href="#how-it-works" className="hover:text-[#231F20] transition-colors duration-150">
            How it works
          </a>
          <a href="#receipts" className="hover:text-[#231F20] transition-colors duration-150">
            Receipts
          </a>
          <a href="#widgets" className="hover:text-[#231F20] transition-colors duration-150">
            Widgets
          </a>
          <a href="#themes" className="hover:text-[#231F20] transition-colors duration-150">
            Themes
          </a>
          <Link href="/download" className="hover:text-[#231F20] transition-colors duration-150">
            Download
          </Link>
        </nav>

        <div className="flex items-center gap-2 sm:gap-4 shrink-0">
          {!signedIn && (
            <Link
              href="/login"
              className="text-[13px] sm:text-[14px] font-medium text-[#231F20] hover:text-[#A64420] transition-colors duration-150 px-1.5 sm:px-2 py-1.5 whitespace-nowrap"
            >
              Log in
            </Link>
          )}
          <Link
            href={signedIn ? "/journals" : "/signup"}
            className="desk-btn-primary text-[13px] sm:text-[14px] px-3.5 sm:px-5 py-2 sm:py-2.5 whitespace-nowrap"
          >
            <span>{signedIn ? "Open desk" : "Start desk"}</span>
            <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* 2. EDITORIAL FLAT-LAY HERO */}
      <section className="flex flex-col items-center text-center pt-1">
        <PaperReveal>
          <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-[#FFFDF8] border border-[#DFD5C5] text-[12px] font-semibold tracking-[0.08em] uppercase text-[#6E655E] mb-5">
            <span className="w-2 h-2 rounded-full bg-[#E05A47]" aria-hidden="true" />
            <span>DAILY COLOUR GRIDS → PRINTED RECEIPTS &amp; WIDGETS</span>
          </div>
        </PaperReveal>

        <PaperReveal delay={0.04}>
          <h1 className="font-fraunces font-semibold text-[40px] sm:text-[54px] lg:text-[64px] leading-[1.04] tracking-[-0.03em] text-[#231F20] max-w-[780px] mb-5 text-balance">
            Colour one square a day.
            <br />
            Keep the receipt.
          </h1>
        </PaperReveal>

        <PaperReveal delay={0.08}>
          <p className="text-[16px] sm:text-[17px] leading-[1.6] text-[#6E655E] max-w-[600px] mb-7 text-pretty">
            Tap a colour on your daily habit or mood grid. Dayslip compiles your streaks,
            weather, and a short book quote into a 57mm library slip — and pins it live to your
            Windows desktop and phone home screen.
          </p>
        </PaperReveal>

        <PaperReveal delay={0.12}>
          <div className="flex flex-wrap items-center justify-center gap-3.5 mb-12">
            <Link
              href={signedIn ? "/journals" : "/signup"}
              className="desk-btn-primary text-[15px] px-7 py-3.5"
            >
              <span>{signedIn ? "Open your desk" : "Start your first grid — free"}</span>
              <PenSquare className="w-4 h-4" aria-hidden="true" />
            </Link>
            <a href="#receipts" className="desk-btn-secondary text-[15px] px-6 py-3.5">
              <ReceiptText className="w-4 h-4 text-[#A64420]" aria-hidden="true" />
              <span>Preview today&apos;s slip</span>
            </a>
          </div>
        </PaperReveal>

        <HeroDeskFlatLay />
      </section>

      {/* 3. HOW YOUR DESK WORKS */}
      <HowYourDeskWorks />

      {/* 4. INTERACTIVE SHOWCASE */}
      <InteractiveReceiptShowcase />

      {/* 5. CROSS-DEVICE OUTPUT BENTO */}
      <CrossDeviceBento signedIn={signedIn} />

      {/* 6. PICK YOUR PAPER & HANDWRITING */}
      <PaperAndHandwritingShowcase signedIn={signedIn} />

      {/* 6.5 DOWNLOAD DAYSLIP FOR WINDOWS */}
      <section id="download" className="pt-2">
        <PaperReveal
          inView
          className="bg-[#FFFDF8] border border-[#DFD5C5] rounded-[18px] p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
        >
          <div className="flex flex-col gap-2.5 max-w-[600px]">
            <div className="inline-flex self-start items-center gap-2 px-3 py-1 rounded-full bg-[#D8F3DC] border border-[#A9D9B2] text-[11px] font-receipt-mono font-bold uppercase tracking-[0.06em] text-[#1B2E1E]">
              <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
              <span>WINDOWS 10 / 11 · v{release.version}</span>
            </div>
            <h2 className="font-fraunces font-semibold text-[30px] sm:text-[36px] leading-[1.1] tracking-[-0.02em] text-[#231F20]">
              Download Dayslip for Windows
            </h2>
            <p className="text-[15px] leading-[1.6] text-[#6E655E]">
              Your year in squares. Your progress in print. Pin floating sticky-note widgets on
              your desktop, complete habits in one click, and print yesterday&apos;s receipt from
              the system tray — no developer tools required.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            {release.available ? (
              <a href={release.downloadUrl} className="desk-btn-primary text-[14px] px-6 py-3">
                <span>Download v{release.version}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </a>
            ) : null}
            <Link href="/download" className="desk-btn-secondary text-[14px] px-5 py-3">
              <span>{release.available ? "Release details" : "Download details"}</span>
            </Link>
          </div>
        </PaperReveal>
      </section>

      {/* 7. QUIET CLOSING CTA */}
      <section className="pt-2 flex flex-col items-center">
        <PaperReveal inView className="relative w-full max-w-[680px]">
          <div className="washi-tape-strip w-28 h-6 -rotate-1 mx-auto -mb-3 relative z-20 rounded-[1px]" />

          <div className="bg-[#FCE2CE] sticky-note-card border border-[#F6CAA9]">
            <div className="h-[24px] bg-[#F6CAA9] px-5 flex items-center justify-between text-[11px] font-receipt-mono font-bold text-[#231F20]">
              <span>NEW DESK · 2026</span>
              <span>NO CREDIT CARD</span>
            </div>
            <div className="p-8 sm:p-10 ruled-lines text-center flex flex-col items-center">
              <h2 className="font-amatic text-[42px] sm:text-[46px] leading-none text-[#231F20] mb-3">
                READY FOR SLIP No. 001?
              </h2>
              <p className="text-[15px] leading-[1.55] text-[#231F20] max-w-[460px] mb-6">
                Set up your first colour grid in under a minute, print your daily receipt, and
                pin your streak right on your desktop.
              </p>
              <Link
                href={signedIn ? "/journals" : "/signup"}
                className="desk-btn-primary text-[15px] px-7 py-3.5"
              >
                <span>{signedIn ? "Open your desk" : "Make your first grid"}</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </PaperReveal>
      </section>

      {/* MINIMAL SINGLE-ROW FOOTER */}
      <footer className="pt-6 border-t border-[#DFD5C5] flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#6E655E]">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="font-receipt-title text-[18px] text-[#231F20]">dayslip</span>
          <span aria-hidden="true">·</span>
          <span>Analog progress desk for grids, receipts &amp; widgets</span>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <Link href={signedIn ? "/journals" : "/signup"} className="hover:text-[#231F20] transition-colors">
            Desk
          </Link>
          <Link href={signedIn ? "/journals/receipts" : "/login"} className="hover:text-[#231F20] transition-colors">
            Receipt Studio
          </Link>
          <Link href={signedIn ? "/journals/widgets" : "/login"} className="hover:text-[#231F20] transition-colors">
            Widget Studio
          </Link>
          <Link href="/download" className="hover:text-[#231F20] transition-colors">
            Download
          </Link>
          <Link href={signedIn ? "/journals/settings" : "/login"} className="hover:text-[#231F20] transition-colors">
            Settings
          </Link>
        </div>
      </footer>
    </div>
  );
}
