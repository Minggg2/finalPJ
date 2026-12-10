/**
 * 서명 토큰 (Web Crypto HMAC-SHA256) — 미들웨어(Edge)와 Node 양쪽에서 동작.
 * - 관리자 세션: httpOnly 쿠키 (PRD 7장)
 * - 이메일 인증코드: 코드를 서버에 저장하지 않고, 코드가 서명에 섞인 토큰만 클라이언트에 준다
 * - 로드맵 PDF 다운로드 링크
 */

export const SESSION_COOKIE = "kmr_admin";
export const SESSION_HOURS = 8;

const enc = new TextEncoder();
const DEV_SECRET = "dev-only-secret-change-me-0123456789";

function secret(): string {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_DEV_SECRET) {
    throw new Error("SESSION_SECRET 환경변수(16자 이상)가 필요합니다");
  }
  return DEV_SECRET;
}

function b64url(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromB64url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

async function hmac(data: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, [
    "sign",
  ]);
  return b64url(new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(data))));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** payload 에 exp(ms) 를 넣으면 만료 검사. extra 는 서명에만 섞이는 비밀 값(예: 인증코드) */
export async function signToken(payload: Record<string, unknown>, extra = ""): Promise<string> {
  const p = b64url(enc.encode(JSON.stringify(payload)));
  return `${p}.${await hmac(`${p}|${extra}`)}`;
}

export async function verifyToken<T extends Record<string, unknown>>(token: string | undefined, extra = ""): Promise<T | null> {
  if (!token || !token.includes(".")) return null;
  const [p, sig] = token.split(".");
  try {
    if (!safeEqual(sig, await hmac(`${p}|${extra}`))) return null;
    const payload = JSON.parse(new TextDecoder().decode(fromB64url(p))) as T;
    if (typeof payload.exp === "number" && Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

export interface Session extends Record<string, unknown> {
  k: "session";
  n: string; // 직원 이름
  exp: number;
}

export async function createSessionToken(name: string): Promise<string> {
  return signToken({ k: "session", n: name, exp: Date.now() + SESSION_HOURS * 3600_000 });
}

export async function readSession(token: string | undefined): Promise<Session | null> {
  const s = await verifyToken<Session>(token);
  return s && s.k === "session" ? s : null;
}

/** 해시 (IP 등 개인정보를 원문 대신 저장) */
export async function sha256(s: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(`${secret()}:${s}`)))).slice(0, 22);
}

export function checkAdminPassword(pw: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) return false;
  return safeEqual(pw, expected);
}
