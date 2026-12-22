import { redirect } from "next/navigation";
import { signupAction } from "@/app/(auth)/actions";
import { AuthForm } from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata = {
  title: "Sign up — make your first grid",
};

export default async function SignupPage() {
  const user = await getCurrentUser();
  if (user) redirect("/journals");
  return <AuthForm mode="signup" action={signupAction} />;
}
