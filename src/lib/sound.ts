"use client";

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctor();
  }
  if (sharedCtx.state === "suspended") {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function playTapSound(variant: "paint" | "badge" | "print" = "paint"): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const playTone = (freq: number, startOffset: number, dur: number, vol = 0.08, type: OscillatorType = "triangle") => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now + startOffset);
    gain.gain.setValueAtTime(0.0001, now + startOffset);
    gain.gain.exponentialRampToValueAtTime(vol, now + startOffset + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + startOffset);
    osc.stop(now + startOffset + dur + 0.02);
  };

  if (variant === "paint") {
    playTone(523.25, 0, 0.09, 0.08, "triangle");
    playTone(659.25, 0.035, 0.11, 0.05, "sine");
  } else if (variant === "badge") {
    playTone(523.25, 0, 0.14, 0.09, "triangle");
    playTone(659.25, 0.09, 0.14, 0.09, "triangle");
    playTone(783.99, 0.18, 0.16, 0.09, "triangle");
    playTone(1046.5, 0.27, 0.28, 0.1, "sine");
  } else if (variant === "print") {
    playTone(440, 0, 0.08, 0.06, "square");
    playTone(587.33, 0.08, 0.08, 0.06, "square");
    playTone(783.99, 0.16, 0.12, 0.05, "triangle");
  }
}
