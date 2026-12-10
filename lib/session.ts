import "server-only";
import { cookies } from "next/headers";
import { SESSION_COOKIE, readSession, type Session } from "./auth";
import { HttpError } from "./quotes";

/** 서버 컴포넌트·라우트에서 관리자 세션 확인 (미들웨어와 이중 확인) */
export async function getSession(): Promise<Session | null> {
  return readSession((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) throw new HttpError(401, "로그인이 필요합니다");
  return s;
}
