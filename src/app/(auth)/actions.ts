"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  clearSessionCookie,
  createSessionCookie,
  hashPassword,
  validatePassword,
  verifyPassword,
} from "@/lib/auth";
import { createUser, getUserByEmail } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";

export interface AuthActionState {
  error?: string;
}

const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(60),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8).max(72),
  confirmPassword: z.string(),
});

const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(72),
});

export async function signupAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Please check your details." };
  }

  const { name, email, password, confirmPassword } = parsed.data;
  const rl = checkRateLimit(`signup:${email.toLowerCase()}`, 10, 5 * 60_000);
  if (!rl.allowed) {
    return {
      error: `Too many signup attempts. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  if (password !== confirmPassword) {
    return { error: "Passwords do not match." };
  }
  const rules = validatePassword(password);
  if (!rules.valid) {
    return { error: "Password does not meet all 5 security rules yet." };
  }

  const existing = await getUserByEmail(email);
  if (existing) {
    return { error: "An account with this email already exists." };
  }

  const timezone = String(formData.get("timezone") || "UTC").slice(0, 64);
  const passwordHash = await hashPassword(password);
  const user = await createUser({ name, email, passwordHash, timezone });
  await createSessionCookie(user.id);
  redirect("/journals");
}

export async function loginAction(
  _prev: AuthActionState,
  formData: FormData
): Promise<AuthActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Enter your email and password." };
  }

  const { email, password } = parsed.data;
  const rl = checkRateLimit(`login:${email.toLowerCase()}`, 15, 5 * 60_000);
  if (!rl.allowed) {
    return {
      error: `Too many login attempts. Try again in ${rl.retryAfterSeconds}s.`,
    };
  }

  const user = await getUserByEmail(email);
  if (!user) {
    return { error: "No account found with that email or wrong password." };
  }

  const ok = await verifyPassword(password, user.password_hash);
  if (!ok) {
    return { error: "No account found with that email or wrong password." };
  }

  await createSessionCookie(user.id);
  redirect("/journals");
}

export async function logoutAction(): Promise<void> {
  await clearSessionCookie();
  redirect("/");
}
