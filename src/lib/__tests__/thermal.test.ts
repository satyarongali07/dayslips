import { PNG } from "pngjs";
import { describe, expect, it } from "vitest";
import { convertPngToThermal1Bit } from "@/lib/thermal";

describe("convertPngToThermal1Bit", () => {
  it("converts colour and gray pixels strictly to 0 or 255", () => {
    const src = new PNG({ width: 4, height: 2 });
    const samples: [number, number, number, number][] = [
      [0, 0, 0, 255],
      [255, 255, 255, 255],
      [100, 100, 100, 255], // below 150 -> 0
      [200, 200, 200, 255], // above 150 -> 255
      [255, 46, 136, 255], // pink
      [0, 196, 140, 255], // mint
      [255, 197, 48, 255], // sunny
      [31, 33, 71, 255], // navy
    ];
    samples.forEach(([r, g, b, a], idx) => {
      src.data[idx * 4] = r;
      src.data[idx * 4 + 1] = g;
      src.data[idx * 4 + 2] = b;
      src.data[idx * 4 + 3] = a;
    });

    const input = PNG.sync.write(src);
    const outBuf = convertPngToThermal1Bit(input, 150);
    const parsed = PNG.sync.read(outBuf);

    expect(parsed.width).toBe(4);
    expect(parsed.height).toBe(2);

    for (let i = 0; i < parsed.data.length; i += 4) {
      const r = parsed.data[i];
      const g = parsed.data[i + 1];
      const b = parsed.data[i + 2];
      expect(r === 0 || r === 255).toBe(true);
      expect(r).toBe(g);
      expect(g).toBe(b);
      expect(parsed.data[i + 3]).toBe(255);
    }

    // Check known threshold pixels
    expect(parsed.data[2 * 4]).toBe(0);
    expect(parsed.data[3 * 4]).toBe(255);
  });

  it("composites transparent pixels onto pure white thermal paper", () => {
    const src = new PNG({ width: 2, height: 1 });
    // Fully transparent black pixel should become white (255), NOT black (0)
    src.data[0] = 0;
    src.data[1] = 0;
    src.data[2] = 0;
    src.data[3] = 0;
    // Opaque black pixel stays black (0)
    src.data[4] = 0;
    src.data[5] = 0;
    src.data[6] = 0;
    src.data[7] = 255;

    const out = PNG.sync.read(convertPngToThermal1Bit(PNG.sync.write(src)));
    expect(out.data[0]).toBe(255);
    expect(out.data[3]).toBe(255);
    expect(out.data[4]).toBe(0);
    expect(out.data[7]).toBe(255);
  });
});
