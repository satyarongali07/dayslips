import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { PNG } from "pngjs";

export const THERMAL_WIDTH = 384;

/**
 * Convert any PNG buffer into a pure 1-bit-style monochrome black & white PNG
 * matching morning-note/scripts/render_slip.py (luminance < 150 -> 0 else 255).
 */
export function convertPngToThermal1Bit(pngBuffer: Buffer, threshold = 150): Buffer {
  const src = PNG.sync.read(pngBuffer);
  const out = new PNG({ width: src.width, height: src.height });

  for (let i = 0; i < src.data.length; i += 4) {
    const r = src.data[i];
    const g = src.data[i + 1];
    const b = src.data[i + 2];
    const a = src.data[i + 3];
    // Composite transparent pixels over white thermal paper
    const alpha = a / 255;
    const effR = r * alpha + 255 * (1 - alpha);
    const effG = g * alpha + 255 * (1 - alpha);
    const effB = b * alpha + 255 * (1 - alpha);
    const lum = 0.299 * effR + 0.587 * effG + 0.114 * effB;
    const bw = lum < threshold ? 0 : 255;
    out.data[i] = bw;
    out.data[i + 1] = bw;
    out.data[i + 2] = bw;
    out.data[i + 3] = 255;
  }

  return PNG.sync.write(out, { colorType: 0 });
}

export function getMorningSlipsInboxDir(): string {
  return path.join(os.homedir(), "MorningSlips", "inbox");
}

export function saveToMorningSlipsInbox(pngBuffer: Buffer, filename: string): string {
  const safeName = filename.replace(/[^a-zA-Z0-9._-]/g, "-");
  const finalName = safeName.toLowerCase().endsWith(".png") ? safeName : `${safeName}.png`;
  const inboxDir = getMorningSlipsInboxDir();
  fs.mkdirSync(inboxDir, { recursive: true });
  const target = path.join(inboxDir, finalName);
  fs.writeFileSync(target, pngBuffer);
  return target;
}
