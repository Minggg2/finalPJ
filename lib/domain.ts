import "server-only";
import { getDomainRules } from "./master";
import type { DomainType } from "./types";

/** 기업 / 무료 / 차단 도메인 판별 (차단 목록은 서버에서만 읽는다) */
export async function classifyEmail(email: string): Promise<DomainType> {
  const domain = email.split("@")[1]?.toLowerCase().trim() ?? "";
  const rules = await getDomainRules();
  const hit = rules.find((r) => domain === r.domain || domain.endsWith(`.${r.domain}`));
  if (!hit) return "기업";
  return hit.type === "blocked" ? "차단" : "무료";
}
