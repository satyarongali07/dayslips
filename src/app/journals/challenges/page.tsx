import { ChallengesWorkspace } from "@/components/ChallengesWorkspace";
import { requireUser } from "@/lib/auth";
import { getUserChallengeProgress } from "@/lib/data";
import { listGridsByUser } from "@/lib/db";
import { getTodayIso } from "@/lib/palette";

export const metadata = {
  title: "Challenges",
};

export default async function ChallengesPage() {
  const user = await requireUser();
  const todayIso = getTodayIso(user.timezone);
  const grids = await listGridsByUser(user.id);
  const challenges = await getUserChallengeProgress(user.id, grids, todayIso);

  return (
    <ChallengesWorkspace
      initialChallenges={challenges}
      grids={grids.map((g) => ({ id: g.id, name: g.name, unit: g.unit }))}
      todayIso={todayIso}
    />
  );
}
