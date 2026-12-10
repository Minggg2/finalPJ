import { readFileSync } from "node:fs";
import type { APIRequestContext } from "@playwright/test";

export const DIR = "data/runtime-e2e";

export function readJson<T>(name: string): T {
  try {
    return JSON.parse(readFileSync(`${DIR}/${name}.json`, "utf8")) as T;
  } catch {
    return [] as unknown as T;
  }
}

export type Mail = { to: string; subject: string; text: string; attachments: { filename: string; size: number }[] };

export function mailsTo(email: string): Mail[] {
  return readJson<Mail[]>("outbox").filter((m) => m.to === email);
}

export function latestCode(email: string): string {
  const m = mailsTo(email)
    .filter((x) => x.subject.includes("인증코드"))
    .at(-1);
  const code = m?.text.match(/인증코드: (\d{6})/)?.[1];
  if (!code) throw new Error(`인증코드 메일 없음: ${email}`);
  return code;
}

export const SELECTIONS = {
  industry: "mfg",
  purposes: ["cert"],
  topics: ["iso_internal"],
  subtopics: [],
  targets: ["qes"],
  headcount: 20,
  format: "onsite",
  period: "m3",
};

export async function requestQuote(request: APIRequestContext, email: string, company = "테스트제조(주)") {
  const send = await request.post("/api/verify", { data: { action: "send", email } });
  if (!send.ok()) return send;
  const { token } = await send.json();
  return request.post("/api/quote-request", {
    data: {
      company,
      name: "김담당",
      dept: "인사팀",
      email,
      phone: "010-1234-5678",
      consent: true,
      selections: SELECTIONS,
      verifyToken: token,
      code: latestCode(email),
      website: "",
    },
  });
}

/** 금액·산정 규칙 흔적 검사 (T-05) */
export const MONEY_RE = /\d{1,3}(,\d{3})+\s*원|₩/;
export const MONEY_KEYS_RE = /"(hourly_rate|amount|price|supply|vat|education_fee|material_fee|totals?|factor|cost[_a-z]*|margin[_a-z]*)"\s*:/;
