import { redirect } from "next/navigation";
import { loginAction } from "@/app/(auth)/actions";
import { AuthForm } from "@/components/AuthForm";
import { getCurrentUser } from "@/lib/auth";

export const metadata = {
  title: "Log in",
};

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect("/journals");
  return <AuthForm mode="login" action={loginAction} />;
}
