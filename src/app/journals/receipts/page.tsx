import { ReceiptsStudio } from "@/components/ReceiptsStudio";
import { requireUser } from "@/lib/auth";
import { compilePeriodReceipt, getOrCompileDailySlip } from "@/lib/data";
import { listGridsByUser } from "@/lib/db";
import { getTodayIso } from "@/lib/palette";

export const metadata = {
  title: "Receipt studio",
};

export default async function ReceiptsPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string; gridId?: string }>;
}) {
  const user = await requireUser();
  const sp = await searchParams;
  const todayIso = getTodayIso(user.timezone);
  const selectedDate =
    sp.date && /^\d{4}-\d{2}-\d{2}$/.test(sp.date) ? sp.date : todayIso;
  const selectedGridId = sp.gridId || null;

  const grids = (await listGridsByUser(user.id)).map((g) => ({ id: g.id, name: g.name }));
  const slip = await getOrCompileDailySlip(user, selectedDate);
  const periodReceipts = {
    week: await compilePeriodReceipt(user, "week", selectedGridId),
    month: await compilePeriodReceipt(user, "month", selectedGridId),
    year: await compilePeriodReceipt(user, "year", selectedGridId),
  };

  return (
    <ReceiptsStudio
      slip={slip}
      periodReceipts={periodReceipts}
      grids={grids}
      selectedDate={selectedDate}
      selectedGridId={selectedGridId}
    />
  );
}
