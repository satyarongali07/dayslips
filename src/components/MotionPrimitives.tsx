"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";

export const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];
export const EASE_IN_OUT: [number, number, number, number] = [0.77, 0, 0.175, 1];
export const SPRING_PAPER = { type: "spring" as const, duration: 0.44, bounce: 0.14 };
export const SPRING_STAMP = { type: "spring" as const, stiffness: 420, damping: 28 };

export function DeskMotionProvider({ children }: { children: ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}

interface PaperRevealProps {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  inView?: boolean;
}

export function PaperReveal({
  children,
  className = "",
  delay = 0,
  y = 14,
  inView = false,
}: PaperRevealProps) {
  const reduced = useReducedMotion();
  const initial = reduced ? { opacity: 0 } : { opacity: 0, y, scale: 0.975 };
  const target = reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 };

  if (inView) {
    return (
      <motion.div
        initial={initial}
        whileInView={target}
        viewport={{ once: true, amount: "some" }}
        transition={{ duration: 0.36, delay, ease: EASE_OUT }}
        className={className}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={initial}
      animate={target}
      transition={{ duration: 0.32, delay, ease: EASE_OUT }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function ReceiptFeed({
  children,
  motionKey,
  className = "",
}: {
  children: ReactNode;
  motionKey: string;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={motionKey}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.985 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
        exit={reduced ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.985 }}
        transition={{ duration: 0.24, ease: EASE_OUT }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();

  return (
    <motion.div
      key={pathname}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 8 }}
      animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}

export function DayslipMark({
  subtitle,
}: {
  subtitle?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2.5 group">
      <span className="w-8 h-8 rounded-[4px] bg-[var(--receipt-paper)] border border-[var(--outline)] flex items-center justify-center shadow-[0_1px_2px_rgba(35,31,32,0.08)] logo-mark-tilt shrink-0">
        <span className="grid grid-cols-2 gap-[2px] w-4 h-4" aria-hidden="true">
          <span className="rounded-[1px] bg-[var(--riso-terracotta)]" />
          <span className="rounded-[1px] bg-[var(--riso-matcha)]" />
          <span className="rounded-[1px] bg-[var(--riso-marigold)]" />
          <span className="rounded-[1px] bg-[var(--riso-cerulean)]" />
        </span>
      </span>
      <span className="flex flex-col leading-none">
        <span className="font-receipt-title text-[22px] tracking-[0.02em] text-[var(--ink)]">
          dayslip
        </span>
        {subtitle && (
          <span className="text-[11px] font-medium text-[var(--ink-secondary)] mt-0.5 tracking-normal">
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
