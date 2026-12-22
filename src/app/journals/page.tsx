import { JournalsDashboard } from "@/components/JournalsDashboard";
import { requireUser } from "@/lib/auth";
import { getOrCompileDailySlip } from "@/lib/data";
import { listAllActiveDates, listGridsByUser } from "@/lib/db";
import { computeGamification } from "@/lib/gamification";
import { getTodayIso } from "@/lib/palette";

export const metadata = {
  title: "Desk Workspace",
};

export default async function JournalsPage() {
  const user = await requireUser();
  const grids = await listGridsByUser(user.id);
  const todayIso = getTodayIso(user.timezone);
  const activeDates = await listAllActiveDates(user.id);
  const gamification = computeGamification(activeDates, todayIso);
  const initialSlip = await getOrCompileDailySlip(user, todayIso);

  return (
    <JournalsDashboard
      initialGrids={grids}
      initialGamification={gamification}
      initialSlip={initialSlip}
      todayIso={todayIso}
      initialSoundEnabled={user.sound_enabled === 1}
      slipTitle={user.slip_title || "THE DAILY ISSUE"}
    />
  );
}
