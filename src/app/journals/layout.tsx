import { JournalsNav } from "@/components/JournalsNav";
import { PageTransition } from "@/components/MotionPrimitives";
import { requireUser } from "@/lib/auth";

export default async function JournalsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  return (
    <div
      data-hand-font={user.handwriting_font || "amatic_pompiere"}
      className="min-h-screen flex flex-col"
    >
      <JournalsNav userName={user.name} />
      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-7 py-6 pb-12">
        <PageTransition>{children}</PageTransition>
      </main>
    </div>
  );
}
