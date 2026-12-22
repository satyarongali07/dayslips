export interface SwatchColor {
  name: string;
  hex: string;
}

export const PALETTE_SWATCHES: SwatchColor[] = [
  { name: "Terracotta", hex: "#E05A47" },
  { name: "Matcha", hex: "#2E9E6B" },
  { name: "Marigold", hex: "#F2B830" },
  { name: "Cerulean", hex: "#3A6EA5" },
  { name: "Plum", hex: "#8C4A7E" },
  { name: "Charcoal", hex: "#2D2A2E" },
  { name: "Clay", hex: "#C85A32" },
];

export type MeasurementType =
  | "completion"
  | "hours"
  | "minutes"
  | "pages"
  | "glasses"
  | "steps"
  | "mood"
  | "custom";

export interface GridPresetLegend {
  label: string;
  color: string;
}

export interface GridPreset {
  id: string;
  name: string;
  description: string;
  icon: string;
  shape: "square" | "round";
  measurementType: MeasurementType;
  unit: string;
  dailyTarget: number | null;
  legend: GridPresetLegend[];
}

export const GRID_PRESETS: GridPreset[] = [
  {
    id: "mood",
    name: "Daily Mood",
    description: "One colour for how the day felt.",
    icon: "smile",
    shape: "square",
    measurementType: "mood",
    unit: "",
    dailyTarget: null,
    legend: [
      { label: "Radiant", color: "#E05A47" },
      { label: "Calm", color: "#2E9E6B" },
      { label: "Bright", color: "#F2B830" },
      { label: "Quiet", color: "#3A6EA5" },
      { label: "Slow", color: "#8C4A7E" },
    ],
  },
  {
    id: "coding",
    name: "Coding",
    description: "Track focused programming hours and deep sessions.",
    icon: "code",
    shape: "square",
    measurementType: "hours",
    unit: "hrs",
    dailyTarget: 2,
    legend: [
      { label: "3+ hours", color: "#2E9E6B" },
      { label: "1–2 hours", color: "#F2B830" },
      { label: "Under 1 hr", color: "#E05A47" },
      { label: "Rest / plan", color: "#3A6EA5" },
    ],
  },
  {
    id: "reading",
    name: "Reading",
    description: "Pages, chapters, and quiet book evenings.",
    icon: "book",
    shape: "square",
    measurementType: "pages",
    unit: "pages",
    dailyTarget: 20,
    legend: [
      { label: "30+ pages", color: "#2E9E6B" },
      { label: "15–30 pages", color: "#F2B830" },
      { label: "Few pages", color: "#E05A47" },
      { label: "Audio / notes", color: "#3A6EA5" },
    ],
  },
  {
    id: "gym",
    name: "Gym",
    description: "Strength sessions, conditioning, and active recovery.",
    icon: "dumbbell",
    shape: "round",
    measurementType: "minutes",
    unit: "min",
    dailyTarget: 45,
    legend: [
      { label: "Full session", color: "#E05A47" },
      { label: "Steady lift", color: "#2E9E6B" },
      { label: "Quick 20m", color: "#F2B830" },
      { label: "Recovery", color: "#3A6EA5" },
    ],
  },
  {
    id: "running",
    name: "Running",
    description: "Outdoor runs, intervals, and easy miles.",
    icon: "footprints",
    shape: "round",
    measurementType: "minutes",
    unit: "min",
    dailyTarget: 30,
    legend: [
      { label: "Long run", color: "#E05A47" },
      { label: "5K / tempo", color: "#2E9E6B" },
      { label: "Easy jog", color: "#F2B830" },
      { label: "Stretch", color: "#3A6EA5" },
    ],
  },
  {
    id: "walking",
    name: "Walking",
    description: "Daily steps and fresh-air breaks.",
    icon: "footprints",
    shape: "round",
    measurementType: "steps",
    unit: "steps",
    dailyTarget: 10000,
    legend: [
      { label: "10k+ steps", color: "#2E9E6B" },
      { label: "6k–10k", color: "#F2B830" },
      { label: "Short walk", color: "#E05A47" },
      { label: "Indoors", color: "#8C4A7E" },
    ],
  },
  {
    id: "meditation",
    name: "Meditation",
    description: "Quiet breathwork and mindfulness minutes.",
    icon: "wind",
    shape: "round",
    measurementType: "minutes",
    unit: "min",
    dailyTarget: 10,
    legend: [
      { label: "20+ min", color: "#2E9E6B" },
      { label: "10 min", color: "#3A6EA5" },
      { label: "5 min reset", color: "#F2B830" },
    ],
  },
  {
    id: "sleep",
    name: "Sleep",
    description: "Rest quality and hours slept.",
    icon: "moon",
    shape: "square",
    measurementType: "hours",
    unit: "hrs",
    dailyTarget: 8,
    legend: [
      { label: "8+ hrs deep", color: "#2E9E6B" },
      { label: "7 hrs good", color: "#3A6EA5" },
      { label: "6 hrs light", color: "#F2B830" },
      { label: "Under 6 hrs", color: "#E05A47" },
    ],
  },
  {
    id: "studying",
    name: "Studying",
    description: "Coursework, practice problems, and revision hours.",
    icon: "graduation-cap",
    shape: "square",
    measurementType: "hours",
    unit: "hrs",
    dailyTarget: 2,
    legend: [
      { label: "Deep study", color: "#2E9E6B" },
      { label: "Solid block", color: "#F2B830" },
      { label: "Quick review", color: "#3A6EA5" },
      { label: "Light notes", color: "#8C4A7E" },
    ],
  },
  {
    id: "water",
    name: "Water Intake",
    description: "Daily hydration tracked in glasses.",
    icon: "droplets",
    shape: "round",
    measurementType: "glasses",
    unit: "glasses",
    dailyTarget: 8,
    legend: [
      { label: "8+ glasses", color: "#3A6EA5" },
      { label: "5–7 glasses", color: "#2E9E6B" },
      { label: "Under 5", color: "#F2B830" },
    ],
  },
  {
    id: "social-media",
    name: "Social Media",
    description: "Mindful screen limits and digital calm.",
    icon: "smartphone",
    shape: "square",
    measurementType: "minutes",
    unit: "min",
    dailyTarget: 30,
    legend: [
      { label: "Zero / <15m", color: "#2E9E6B" },
      { label: "Under 30m", color: "#F2B830" },
      { label: "1 hr", color: "#E05A47" },
      { label: "Heavy scroll", color: "#2D2A2E" },
    ],
  },
  {
    id: "custom",
    name: "Custom Habit",
    description: "Design your own tracker, colours, and measurement.",
    icon: "sparkles",
    shape: "square",
    measurementType: "completion",
    unit: "",
    dailyTarget: null,
    legend: [
      { label: "All in", color: "#E05A47" },
      { label: "Solid", color: "#2E9E6B" },
      { label: "Steady", color: "#F2B830" },
      { label: "Rest day", color: "#8C4A7E" },
    ],
  },
];

export type ChallengeMode = "streak" | "days" | "sum";

export interface ChallengePreset {
  id: string;
  name: string;
  description: string;
  durationDays: number;
  targetValue: number;
  unit: string;
  mode: ChallengeMode;
  suggestedGridMatch: string;
}

export const CHALLENGE_PRESETS: ChallengePreset[] = [
  {
    id: "code-30",
    name: "Code 30 consecutive days",
    description: "Ship code or practice every single day for 30 days.",
    durationDays: 30,
    targetValue: 30,
    unit: "days",
    mode: "streak",
    suggestedGridMatch: "coding",
  },
  {
    id: "exercise-20",
    name: "Exercise 20 days this month",
    description: "Stay active at least 20 days across the next 30 days.",
    durationDays: 30,
    targetValue: 20,
    unit: "days",
    mode: "days",
    suggestedGridMatch: "gym",
  },
  {
    id: "learn-100h",
    name: "100 hours of learning",
    description: "Accumulate 100 focused study or coding hours.",
    durationDays: 90,
    targetValue: 100,
    unit: "hrs",
    mode: "sum",
    suggestedGridMatch: "studying",
  },
  {
    id: "read-year",
    name: "Read 2,500 pages this year",
    description: "Track pages read across the year (~10–12 books).",
    durationDays: 365,
    targetValue: 2500,
    unit: "pages",
    mode: "sum",
    suggestedGridMatch: "reading",
  },
  {
    id: "walk-14",
    name: "Walk 14 days in a row",
    description: "Build a gentle daily walking streak.",
    durationDays: 21,
    targetValue: 14,
    unit: "days",
    mode: "streak",
    suggestedGridMatch: "walking",
  },
  {
    id: "calm-7",
    name: "7 mindful screen days",
    description: "Log 7 days of intentional social media boundaries.",
    durationDays: 10,
    targetValue: 7,
    unit: "days",
    mode: "days",
    suggestedGridMatch: "social",
  },
];

export type WidgetThemeId =
  | "library_card"
  | "pastel_pixels"
  | "midnight"
  | "thermal_bw"
  | "sticky_yellow"
  | "sticky_pink"
  | "sticky_mint"
  | "sticky_sky";

export interface WidgetThemeConfig {
  id: WidgetThemeId;
  label: string;
  description: string;
  bg: string;
  surface: string;
  headerBand?: string;
  isSticky?: boolean;
  ink: string;
  muted: string;
  border: string;
  accent: string;
  emptyCell: string;
  stampColor: string;
}

export const WIDGET_THEMES: Record<WidgetThemeId, WidgetThemeConfig> = {
  thermal_bw: {
    id: "thermal_bw",
    label: "Thermal B&W",
    description: "Pure 1-bit monochrome ready for 57 mm pocket printers.",
    bg: "#FFFFFF",
    surface: "#FFFFFF",
    ink: "#231F20",
    muted: "#6E655E",
    border: "#231F20",
    accent: "#A64420",
    emptyCell: "#EFE7DA",
    stampColor: "#A64420",
  },
  sticky_yellow: {
    id: "sticky_yellow",
    label: "Sticky Yellow",
    description: "Butter-yellow sticky note with adhesive top band.",
    bg: "#FFF3B0",
    surface: "#FFF3B0",
    headerBand: "#F6E284",
    isSticky: true,
    ink: "#231F20",
    muted: "#5D544A",
    border: "#C9BFAE",
    accent: "#A64420",
    emptyCell: "#EFE092",
    stampColor: "#A64420",
  },
  sticky_pink: {
    id: "sticky_pink",
    label: "Sticky Pink",
    description: "Dried-rose sticky note with soft adhesive strip.",
    bg: "#FBDCE2",
    surface: "#FBDCE2",
    headerBand: "#F5C3CE",
    isSticky: true,
    ink: "#231F20",
    muted: "#665055",
    border: "#E6B4BF",
    accent: "#A64420",
    emptyCell: "#F2C6D0",
    stampColor: "#A64420",
  },
  sticky_mint: {
    id: "sticky_mint",
    label: "Sticky Mint",
    description: "Matcha-sage sticky note for habits & streaks.",
    bg: "#D8EFE0",
    surface: "#D8EFE0",
    headerBand: "#BAE1C8",
    isSticky: true,
    ink: "#231F20",
    muted: "#3F594A",
    border: "#A6D4B7",
    accent: "#2E9E6B",
    emptyCell: "#BFE4CD",
    stampColor: "#231F20",
  },
  sticky_sky: {
    id: "sticky_sky",
    label: "Sticky Sky",
    description: "Mist-sky sticky note for desktop & phone.",
    bg: "#D8EAF8",
    surface: "#D8EAF8",
    headerBand: "#B9D9F2",
    isSticky: true,
    ink: "#231F20",
    muted: "#42586B",
    border: "#A6CBE8",
    accent: "#3A6EA5",
    emptyCell: "#C0DCF3",
    stampColor: "#231F20",
  },
  library_card: {
    id: "library_card",
    label: "Library Card",
    description: "Warm archival due-date card with espresso ink.",
    bg: "#FFFDF8",
    surface: "#FFFDF8",
    ink: "#231F20",
    muted: "#6E655E",
    border: "#C9BFAE",
    accent: "#A64420",
    emptyCell: "#EFE7DA",
    stampColor: "#A64420",
  },
  pastel_pixels: {
    id: "pastel_pixels",
    label: "Pastel Pixels",
    description: "Apricot-cream desk card with terracotta accents.",
    bg: "#FCE2CE",
    surface: "#FFFDF8",
    ink: "#231F20",
    muted: "#6E655E",
    border: "#C85A32",
    accent: "#2E9E6B",
    emptyCell: "#F5EAE0",
    stampColor: "#C85A32",
  },
  midnight: {
    id: "midnight",
    label: "Midnight",
    description: "Deep charcoal ink card for late-night desktops.",
    bg: "#1C191A",
    surface: "#231F20",
    ink: "#F5EFE6",
    muted: "#C9BFAE",
    border: "#C99E48",
    accent: "#F2B830",
    emptyCell: "#353032",
    stampColor: "#F2B830",
  },
};

export const WIDGET_THEME_LIST = Object.values(WIDGET_THEMES);

export type HandwritingFontId =
  | "amatic_pompiere"
  | "pompiere"
  | "calligraffitti"
  | "caveat";

export interface HandwritingFontOption {
  id: HandwritingFontId;
  label: string;
  badge: string;
  description: string;
  sampleHeading: string;
  sampleNote: string;
  headingFamily: string;
  bodyFamily: string;
}

export const HANDWRITING_FONTS: HandwritingFontOption[] = [
  {
    id: "amatic_pompiere",
    label: "Amatic SC + Pompiere",
    badge: "#14 + #3",
    description: "Tall hand-lettered headers paired with skinny fine-liner notes.",
    sampleHeading: "TODAY'S CHECK-IN",
    sampleNote: "days I felt great on paper",
    headingFamily: "var(--font-amatic), cursive",
    bodyFamily: "var(--font-pompiere), cursive",
  },
  {
    id: "pompiere",
    label: "Pompiere",
    badge: "#3",
    description: "Light, neat fine-liner handwriting across titles and notes.",
    sampleHeading: "Today's Check-In",
    sampleNote: "days I felt great on paper",
    headingFamily: "var(--font-pompiere), cursive",
    bodyFamily: "var(--font-pompiere), cursive",
  },
  {
    id: "calligraffitti",
    label: "Calligraffitti",
    badge: "#11",
    description: "Flowing ballpoint cursive script for warm journal cards.",
    sampleHeading: "Today's Check-In",
    sampleNote: "days I felt great on paper",
    headingFamily: "var(--font-calligraffitti), cursive",
    bodyFamily: "var(--font-calligraffitti), cursive",
  },
  {
    id: "caveat",
    label: "Caveat",
    badge: "Marker",
    description: "Friendly felt-tip brush handwriting.",
    sampleHeading: "Today's Check-In",
    sampleNote: "days I felt great on paper",
    headingFamily: "var(--font-caveat), cursive",
    bodyFamily: "var(--font-caveat), cursive",
  },
];

export type WidgetKind = "daily_slip" | "period_receipt" | "year_grid" | "streak_card";
export type WidgetPeriod = "week" | "month" | "year";
export type WidgetSize = "sm" | "md" | "lg";

export const MONTH_SHORT = [
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
] as const;

export function daysInMonth(year: number, monthIndex0: number): number {
  return new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
}

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function formatIsoDate(year: number, monthIndex0: number, day: number): string {
  const m = String(monthIndex0 + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${year}-${m}-${d}`;
}

export function getTodayIso(timeZone?: string): string {
  try {
    if (timeZone) {
      const parts = new Intl.DateTimeFormat("en-CA", {
        timeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(new Date());
      const y = parts.find((p) => p.type === "year")?.value;
      const m = parts.find((p) => p.type === "month")?.value;
      const d = parts.find((p) => p.type === "day")?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    }
  } catch {
    // Fall through to local date
  }
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
