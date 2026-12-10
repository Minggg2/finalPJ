import "server-only";
import path from "node:path";
import { dataDir, readJsonFile, writeJsonFile } from "./store";
import type { Lead, OutboxMail, Quote } from "./types";

/**
 * 메일 발송 (PRD 8장: Resend).
 * RESEND_API_KEY 가 없으면 실제 발송 대신 콘솔 출력 + DATA_DIR/outbox.json 기록 (개발·테스트용).
 */

export interface Attachment {
  filename: string;
  content: Buffer;
}

interface MailInput {
  to: string;
  subject: string;
  text: string;
  attachments?: Attachment[];
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const baseUrl = () => (process.env.APP_BASE_URL || "http://localhost:3000").replace(/\/$/, "");

let outboxQueue: Promise<unknown> = Promise.resolve();

async function writeOutbox(m: MailInput) {
  const file = path.join(dataDir(), "outbox.json");
  const record: OutboxMail = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    to: m.to,
    subject: m.subject,
    text: m.text,
    attachments: (m.attachments ?? []).map((a) => ({ filename: a.filename, size: a.content.length })),
  };
  outboxQueue = outboxQueue.then(async () => {
    const all = await readJsonFile<OutboxMail[]>(file, []);
    all.push(record);
    await writeJsonFile(file, all);
  });
  await outboxQueue;
}

export function mailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

export async function sendMail(m: MailInput): Promise<void> {
  if (!mailConfigured()) {
    console.info(`\n[메일 · 개발 모드] To: ${m.to}\n제목: ${m.subject}\n${m.text}\n첨부: ${(m.attachments ?? []).map((a) => a.filename).join(", ") || "없음"}\n`);
    try {
      await writeOutbox(m);
    } catch (e) {
      console.warn("outbox 기록 실패", e);
    }
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [m.to],
      subject: m.subject,
      text: m.text,
      html: `<div style="font-family:Pretendard,'Apple SD Gothic Neo','Malgun Gothic',sans-serif;line-height:1.7;color:#222">${esc(m.text).replace(/\n/g, "<br>")}</div>`,
      attachments: (m.attachments ?? []).map((a) => ({ filename: a.filename, content: a.content.toString("base64") })),
    }),
  });
  if (!res.ok) throw new Error(`메일 발송 실패 (${res.status}): ${await res.text()}`);
}

const SIGN = "\n\n—\n한국경영인증원 교육사업센터";

export function sendVerificationCode(email: string, code: string) {
  return sendMail({
    to: email,
    subject: "[KMR] 맞춤 견적 요청 이메일 인증코드",
    text: `인증코드: ${code}\n\n10분 안에 입력해 주세요. 본인이 요청하지 않았다면 이 메일을 무시하셔도 됩니다.${SIGN}`,
  });
}

export function sendReceipt(lead: Lead) {
  return sendMail({
    to: lead.email,
    subject: `[KMR] ${lead.company} 맞춤 견적 요청이 접수되었습니다`,
    text: `${lead.name}님, 맞춤 교육 견적 요청이 접수되었습니다.\n\n담당자가 요청 내용을 검토한 뒤 맞춤 교육 로드맵 제안서와 견적서를 이 메일 주소로 함께 보내드립니다(통상 1영업일 이내).\n접수번호: ${lead.proposal_no}${SIGN}`,
  });
}

export function notifyStaff(lead: Lead, quote: Quote) {
  const to = (process.env.STAFF_NOTIFY_EMAILS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const text = `새 견적 요청이 접수되었습니다.\n\n회사: ${lead.company}\n담당자: ${lead.name} (${lead.dept || "-"})\n이메일: ${lead.email} [${lead.domain_type}${lead.needs_check ? " · 담당자 확인 필요" : ""}]\n연락처: ${lead.phone}\n관심 주제: ${lead.interest_topics}\n\n견적 승인함: ${baseUrl()}/admin/quotes?id=${quote.quote_id}`;
  if (to.length === 0) return sendMail({ to: "(담당자 미설정)", subject: `[견적요청] ${lead.company}`, text });
  return Promise.all(to.map((addr) => sendMail({ to: addr, subject: `[견적요청] ${lead.company}`, text }))).then(() => undefined);
}

export function sendQuoteMail(lead: Lead, quote: Quote, attachments: Attachment[]) {
  return sendMail({
    to: lead.email,
    subject: `[KMR] ${lead.company} 맞춤 교육 제안서·견적서 (${quote.doc_no})`,
    text: `${lead.name}님, 요청하신 맞춤 교육 로드맵 제안서와 견적서를 첨부해 드립니다.\n\n문서번호: ${quote.doc_no}\n견적 유효기간: ${quote.valid_until}까지\n\n궁금하신 점은 회신 주시면 안내해 드리겠습니다.${SIGN}`,
    attachments,
  });
}
