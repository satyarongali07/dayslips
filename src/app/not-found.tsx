import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <article className="sticky-note-card note-tilt-left bg-[#FFF3B0] border border-[#F6E284] max-w-md w-full">
        <div className="relative h-6 bg-[#F6E284] w-full flex items-center justify-center">
          <div className="washi-tape-strip w-24 h-6 -mt-5 -rotate-1 rounded-[2px]" />
        </div>
        <div className="ruled-lines p-8 text-center flex flex-col items-center">
          <div className="mb-5 w-16 h-16 rounded-[6px] bg-[#FFFDF8] border border-dashed border-[#C9BFAE] flex items-center justify-center font-receipt-mono text-[22px] font-bold text-[#231F20] tabular-nums">
            404
          </div>
          <h1 className="font-amatic text-[44px] leading-none text-[#231F20] mb-2">
            THIS SQUARE IS EMPTY
          </h1>
          <p className="text-[14px] text-[#6E655E] mb-6">
            The page doesn&apos;t exist, or this grid hasn&apos;t been shared publicly.
          </p>
          <Link href="/" className="desk-btn-primary text-[14px] px-6 py-2.5">
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to desk overview</span>
          </Link>
        </div>
      </article>
    </main>
  );
}
