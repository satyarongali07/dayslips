import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserById, verifyDesktopToken, type UserRow } from "./db";

export const SESSION_COOKIE_NAME = "dayslip_session";

export interface PasswordRuleResult {
  minLength: boolean;
  maxLength: boolean;
  upper: boolean;
  lower: boolean;
  number: boolean;
  symbol: boolean;
  valid: boolean;
}

export function validatePassword(password: string): PasswordRuleResult {
  const minLength = password.length >= 8;
  const maxLength = password.length <= 72;
  const upper = /[A-Z]/.test(password);
  const lower = /[a-z]/.test(password);
  const number = /[0-9]/.test(password);
  const symbol = /[^A-Za-z0-9]/.test(password);
  return {
    minLength,
    maxLength,
    upper,
    lower,
    number,
    symbol,
    valid: minLength && maxLength && upper && lower && number && symbol,
  };
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password.slice(0, 72), 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password.slice(0, 72), hash);
}

function getSecretKey(): Uint8Array {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return new TextEncoder().encode(process.env.SESSION_SECRET);
  }
  const secretDir = process.env.DAYSLIP_DATA_DIR || path.join(process.cwd(), "data");
  const secretPath = path.join(secretDir, ".session-secret");
  try {
    fs.mkdirSync(secretDir, { recursive: true });
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) return new TextEncoder().encode(existing);
    }
    const generated = crypto.randomBytes(32).toString("hex");
    fs.writeFileSync(secretPath, generated, "utf8");
    return new TextEncoder().encode(generated);
  } catch {
    return new TextEncoder().encode("dayslip-local-dev-secret-change-in-production-32bytes");
  }
}

export async function createSessionCookie(userId: string): Promise<void> {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecretKey());

  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: Boolean(process.env.VERCEL),
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<UserRow | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub || typeof payload.sub !== "string") return null;
    return await getUserById(payload.sub);
  } catch {
    return null;
  }
}

export async function requireUser(): Promise<UserRow> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function getUserFromBearerHeader(req: Request): Promise<UserRow | null> {
  const header = req.headers.get("authorization") || req.headers.get("Authorization");
  if (!header) return null;
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return null;
  return verifyDesktopToken(match[1].trim());
}
