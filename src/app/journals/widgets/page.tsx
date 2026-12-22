import { WidgetsStudio } from "@/components/WidgetsStudio";
import { requireUser } from "@/lib/auth";
import { listGridsByUser, listWidgetsByUser } from "@/lib/db";

export const metadata = {
  title: "Widget studio",
};

export default async function WidgetsPage() {
  const user = await requireUser();
  const widgets = await listWidgetsByUser(user.id);
  const grids = (await listGridsByUser(user.id)).map((g) => ({ id: g.id, name: g.name }));

  return <WidgetsStudio initialWidgets={widgets} grids={grids} />;
}
