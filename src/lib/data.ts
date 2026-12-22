import { computeChallengeProgress, type ChallengeProgress } from "./challenges";
import {
  getNextSlipNumber,
  getSlipByDate,
  listAllActiveDates,
  listChallengesByUser,
  listGridsByUser,
  listRecentSlipAuthors,
  upsertSlip,
  type GridWithDetails,
  type UserRow,
} from "./db";
import { getTodayIso, type WidgetPeriod } from "./palette";
import { pickDailyQuote } from "./quotes";
import {
  buildDailySlipData,
  buildPeriodReceiptData,
  type DailySlipModel,
  type GridSummaryInput,
  type PeriodReceiptModel,
} from "./receipt";
import { fetchCityWeather } from "./weather";

export function toGridSummaries(grids: GridWithDetails[]): GridSummaryInput[] {
  return grids.map((g) => ({
    id: g.id,
    name: g.name,
    year: g.year,
    shape: g.shape,
    unit: g.unit,
    legend: g.legend.map((l) => ({ id: l.id, label: l.label, color: l.color })),
    entries: g.entries.map((e) => ({
      date: e.date,
      legendId: e.legend_id,
      note: e.note,
      value: e.value,
    })),
  }));
}

export async function getUserChallengeProgress(
  userId: string,
  grids: GridWithDetails[],
  todayIso: string
): Promise<ChallengeProgress[]> {
  const challenges = await listChallengesByUser(userId);
  if (challenges.length === 0) return [];
  const gridNameMap = new Map(grids.map((g) => [g.id, g.name]));
  const flatEntries = grids.flatMap((g) =>
    g.entries.map((e) => ({ gridId: g.id, date: e.date, value: e.value }))
  );
  return challenges.map((ch) =>
    computeChallengeProgress(ch, flatEntries, gridNameMap, todayIso)
  );
}

export async function getOrCompileDailySlip(
  user: UserRow,
  requestedDate?: string
): Promise<DailySlipModel> {
  const todayIso = getTodayIso(user.timezone);
  const dateIso =
    requestedDate && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate) ? requestedDate : todayIso;

  const allGrids = await listGridsByUser(user.id);
  const activeGrids = allGrids.filter((g) => g.is_active !== 0);
  const allActiveDates = await listAllActiveDates(user.id);
  const challengeProgress = await getUserChallengeProgress(user.id, allGrids, todayIso);
  const completedChallengesCount = challengeProgress.filter((c) => c.completed).length;

  let slipRow = await getSlipByDate(user.id, dateIso);

  if (!slipRow) {
    const recentAuthors = await listRecentSlipAuthors(user.id, 6);
    const quote = pickDailyQuote(user.id, dateIso, allActiveDates.length, recentAuthors);
    const weather = user.city ? await fetchCityWeather(user.city) : "";
    slipRow = await upsertSlip({
      userId: user.id,
      date: dateIso,
      number: await getNextSlipNumber(user.id),
      weather,
      quote: quote.quote,
      book: quote.book,
      author: quote.author,
      forText: quote.forText,
      prompt: quote.prompt,
    });
  } else if (user.city && !slipRow.weather && dateIso === todayIso) {
    const weather = await fetchCityWeather(user.city);
    if (weather) {
      slipRow = await upsertSlip({
        userId: user.id,
        date: dateIso,
        number: slipRow.number,
        weather,
        quote: slipRow.quote,
        book: slipRow.book,
        author: slipRow.author,
        forText: slipRow.for_text,
        prompt: slipRow.prompt,
      });
    }
  }

  return buildDailySlipData({
    title: user.slip_title || "THE DAILY ISSUE",
    slipNumber: slipRow.number,
    dateIso,
    todayIso,
    weather: slipRow.weather,
    quote: slipRow.quote,
    book: slipRow.book,
    author: slipRow.author,
    forText: slipRow.for_text,
    prompt: slipRow.prompt,
    journalAnswer: slipRow.journal_answer,
    grids: toGridSummaries(activeGrids),
    allActiveDates,
    challenges: challengeProgress.slice(0, 3).map((cp) => ({
      name: cp.challenge.name,
      currentValue: cp.currentValue,
      targetValue: cp.targetValue,
      unit: cp.challenge.unit,
      percent: cp.percent,
      completed: cp.completed,
    })),
    completedChallengesCount,
  });
}

export async function compilePeriodReceipt(
  user: UserRow,
  period: WidgetPeriod,
  selectedGridId?: string | null
): Promise<PeriodReceiptModel> {
  const todayIso = getTodayIso(user.timezone);
  const grids = await listGridsByUser(user.id);
  const allActiveDates = await listAllActiveDates(user.id);
  const challengeProgress = await getUserChallengeProgress(user.id, grids, todayIso);
  const completedChallengesCount = challengeProgress.filter((c) => c.completed).length;

  return buildPeriodReceiptData({
    title: user.slip_title || "DAYSLIP RECEIPT",
    period,
    todayIso,
    grids: toGridSummaries(grids),
    selectedGridId,
    allActiveDates,
    completedChallengesCount,
  });
}
