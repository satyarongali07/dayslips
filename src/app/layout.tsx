import type { Metadata, Viewport } from "next";
import {
  Amatic_SC,
  Calligraffitti,
  Caveat,
  DM_Sans,
  Fraunces,
  Pompiere,
} from "next/font/google";
import { DeskMotionProvider } from "@/components/MotionPrimitives";
import "./globals.css";

const fraunces = Fraunces({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-fraunces",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-body",
});

const caveat = Caveat({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-caveat",
});

const amaticSc = Amatic_SC({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-amatic",
});

const pompiere = Pompiere({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-pompiere",
});

const calligraffitti = Calligraffitti({
  subsets: ["latin"],
  weight: "400",
  variable: "--font-calligraffitti",
});

export const metadata: Metadata = {
  title: {
    default: "Dayslip — Colour one square a day. Keep the receipt.",
    template: "%s · Dayslip",
  },
  description:
    "Tap a colour on your daily habit or mood grid. Dayslip compiles your streaks, weather, and a short book quote into a 57mm thermal receipt slip and live desktop & phone widgets.",
  applicationName: "dayslip",
  keywords: [
    "year in pixels",
    "habit tracker",
    "mood tracker",
    "daily receipt",
    "thermal printer",
    "desktop widget",
    "analog stationery journal",
  ],
};

export const viewport: Viewport = {
  themeColor: "#F5EFE6",
  colorScheme: "light",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${fraunces.variable} ${dmSans.variable} ${caveat.variable} ${amaticSc.variable} ${pompiere.variable} ${calligraffitti.variable}`}
    >
      <body className="desk-mat-bg min-h-screen antialiased text-[var(--ink)] selection:bg-[var(--note-butter)] selection:text-[var(--ink)]">
        <DeskMotionProvider>{children}</DeskMotionProvider>
      </body>
    </html>
  );
}
