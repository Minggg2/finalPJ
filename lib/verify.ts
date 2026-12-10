import "server-only";
import { verifyToken } from "./auth";

/** 이메일 인증 토큰 + 코드 확인 (만료 10분은 토큰 exp 로 검사) */
export async function checkVerification(email: string, token: string, code: string): Promise<boolean> {
  const p = await verifyToken<{ k: string; e: string }>(token, code);
  return Boolean(p && p.k === "verify" && p.e === email);
}
