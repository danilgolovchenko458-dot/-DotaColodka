import { createHmac, timingSafeEqual } from "node:crypto";

export const ADMIN_COOKIE = "admin_session";

const SESSION_MS = 90 * 24 * 60 * 60 * 1000;
const RENEW_MS = 30 * 24 * 60 * 60 * 1000;

function adminPassword(): string | undefined {
  const value = process.env.ADMIN_PASSWORD;
  return value ? value : undefined;
}

export function hasAdminPassword(): boolean {
  return adminPassword() !== undefined;
}

function sign(expiresAt: number, password: string): string {
  return createHmac("sha256", password).update(String(expiresAt)).digest("hex");
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left, "utf8");
  const b = Buffer.from(right, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export type SessionIssue = { value: string; expiresAt: Date };

export function createSession(now: number = Date.now()): SessionIssue | null {
  const password = adminPassword();
  if (!password) return null;
  const expiresAt = now + SESSION_MS;
  return {
    value: `${expiresAt}.${sign(expiresAt, password)}`,
    expiresAt: new Date(expiresAt),
  };
}

export type SessionCheck = { ok: boolean; expiresAt?: number; renew?: boolean };

export function checkSession(
  value: string | undefined,
  now: number = Date.now(),
): SessionCheck {
  const password = adminPassword();
  if (!password || !value) return { ok: false };
  const dot = value.indexOf(".");
  if (dot <= 0) return { ok: false };
  const expiresAt = Number(value.slice(0, dot));
  if (!Number.isFinite(expiresAt) || expiresAt <= now) return { ok: false };
  if (!safeEqual(value.slice(dot + 1), sign(expiresAt, password))) {
    return { ok: false };
  }
  return { ok: true, expiresAt, renew: expiresAt - now <= RENEW_MS };
}

export function checkPassword(candidate: string): boolean {
  const password = adminPassword();
  return password !== undefined && safeEqual(candidate, password);
}

export function checkBasicAuth(header: string | null): boolean {
  if (!header || !header.startsWith("Basic ")) return false;
  const decoded = Buffer.from(header.slice("Basic ".length), "base64").toString(
    "utf8",
  );
  const colon = decoded.indexOf(":");
  if (colon < 0) return false;
  return checkPassword(decoded.slice(colon + 1));
}

function isLocalHost(host: string | null): boolean {
  if (!host) return false;
  const lower = host.toLowerCase();
  const name = lower.startsWith("[")
    ? lower.slice(1, lower.indexOf("]"))
    : lower.split(":")[0];
  return name === "localhost" || name === "127.0.0.1" || name === "::1";
}

export function sessionCookie(
  request: Request,
  value: string,
  expiresAt: Date,
) {
  return {
    name: ADMIN_COOKIE,
    value,
    httpOnly: true,
    secure: !isLocalHost(request.headers.get("host")),
    sameSite: "lax" as const,
    path: "/",
    expires: expiresAt,
  };
}
