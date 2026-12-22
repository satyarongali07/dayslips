import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

export const APP_VERSION = "1.0.0";
export const INSTALLER_FILENAME = `Dayslip-Setup-${APP_VERSION}.exe`;

export interface ReleaseInfo {
  available: boolean;
  version: string;
  fileName: string;
  downloadUrl: string;
  sizeBytes: number;
  sha256: string;
  releaseDate: string;
  notes: string[];
}

export function getInstallerFilePath(): string {
  return path.join(process.cwd(), "releases", INSTALLER_FILENAME);
}

export function getWindowsReleaseInfo(): ReleaseInfo {
  const filePath = getInstallerFilePath();
  const baseNotes = [
    "Modular native Windows 10/11 desktop app (Dayslip.exe) with Per-Monitor V2 DPI awareness.",
    "4 interactive desktop widget types: Small (Today), Medium (Habit Tracker + Timer), Large (full 365/366-day Year in Squares), and Receipt.",
    "Multiple independent instances with opacity, click-through, always-on-top, duplication, monitor-removal recovery, and 8 themes.",
    "Full Local-First mode plus idempotent offline queue sync with explicit conflict review.",
    "11-action system tray menu, background --background startup launch, configurable notifications, DPAPI token storage, and 384px thermal export.",
  ];

  if (!fs.existsSync(filePath)) {
    return {
      available: false,
      version: APP_VERSION,
      fileName: INSTALLER_FILENAME,
      downloadUrl: "/api/download/windows",
      sizeBytes: 0,
      sha256: "",
      releaseDate: "2026-12-21",
      notes: baseNotes,
    };
  }

  const stat = fs.statSync(filePath);
  const buf = fs.readFileSync(filePath);
  const sha256 = crypto.createHash("sha256").update(buf).digest("hex");

  return {
    available: true,
    version: APP_VERSION,
    fileName: INSTALLER_FILENAME,
    downloadUrl: "/api/download/windows",
    sizeBytes: stat.size,
    sha256,
    releaseDate: stat.mtime.toISOString().slice(0, 10),
    notes: baseNotes,
  };
}
