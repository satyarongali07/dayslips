import { SettingsForm } from "@/components/SettingsForm";
import { requireUser } from "@/lib/auth";

export const metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const user = await requireUser();

  return (
    <SettingsForm
      initialName={user.name}
      initialCity={user.city}
      initialSlipTitle={user.slip_title}
      initialGoals={user.goals}
      initialSoundEnabled={user.sound_enabled === 1}
      initialHandwritingFont={user.handwriting_font || "amatic_pompiere"}
    />
  );
}
