import { z } from "zod";

// 클라이언트 폼과 서버 API 가 같은 스키마를 쓴다 (PRD 8장)

export const selectionsSchema = z.object({
  industry: z.string().min(1, "산업군을 선택해 주세요"),
  purposes: z.array(z.string()).min(1, "교육 목적을 하나 이상 선택해 주세요"),
  topics: z.array(z.string()),
  subtopics: z.array(z.string()),
  targets: z.array(z.string()).min(1, "교육 대상을 하나 이상 선택해 주세요"),
  headcount: z.coerce.number().int().min(1, "인원을 입력해 주세요").max(10000),
  format: z.enum(["onsite", "public", "online"]),
  period: z.string().min(1, "희망 시기를 선택해 주세요"),
}).refine((s) => s.topics.length + s.subtopics.length > 0, { message: "주요 주제를 하나 이상 선택해 주세요", path: ["topics"] });

export const PHONE_RE = /^[0-9+\-() ]{8,20}$/;

export const contactSchema = z.object({
  company: z.string().trim().min(1, "회사명을 입력해 주세요").max(100),
  name: z.string().trim().min(1, "담당자명을 입력해 주세요").max(50),
  dept: z.string().trim().max(50).default(""),
  email: z.string().trim().toLowerCase().email("올바른 이메일 주소를 입력해 주세요"),
  phone: z.string().trim().regex(PHONE_RE, "연락처를 확인해 주세요"),
  consent: z.literal(true, { message: "개인정보 수집·이용에 동의해 주세요" }),
});

export const quoteRequestSchema = contactSchema.extend({
  selections: selectionsSchema,
  verifyToken: z.string().min(1, "이메일 인증을 먼저 진행해 주세요"),
  code: z.string().regex(/^\d{6}$/, "6자리 인증코드를 입력해 주세요"),
  website: z.string().optional(), // 허니팟
});

export type ContactInput = z.input<typeof contactSchema>;
export type QuoteRequestInput = z.infer<typeof quoteRequestSchema>;

export function firstError(e: z.ZodError): string {
  return e.issues[0]?.message ?? "입력값을 확인해 주세요";
}
