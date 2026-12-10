import "server-only";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { getOptions, getSettings, type Settings } from "@/lib/master";
import { proposalRoadmap, toQuoteDocModel } from "@/lib/quotes";
import { ymd, ymdSpaced } from "@/lib/format";
import type { Budget, Lead, Option, ProposalEdits, Quote, Roadmap, Selections } from "@/lib/types";
import type { Attachment } from "@/lib/mail";
import { registerFonts } from "./fonts";
import { RoadmapDoc } from "./RoadmapDoc";
import { QuoteDoc } from "./QuoteDoc";
import { BudgetDoc } from "./BudgetDoc";

export const FORMAT_LABEL: Record<string, string> = { onsite: "기업방문교육", public: "공개교육", online: "온라인교육" };

export function needsSummary(s: Selections, options: Option[]) {
  const label = (g: Option["group"], code: string) => options.find((o) => o.group === g && o.code === code)?.label ?? code;
  const many = (g: Option["group"], codes: string[]) => codes.map((c) => label(g, c)).join(", ");
  return [
    { label: "산업군", value: label("industry", s.industry) },
    { label: "교육 목적", value: many("purpose", s.purposes) },
    { label: "주요 주제", value: [many("topic", s.topics), many("subtopic", s.subtopics)].filter(Boolean).join(" / ") },
    { label: "교육 대상", value: many("target", s.targets) },
    { label: "교육 인원", value: `${s.headcount}명` },
    { label: "희망 형태", value: FORMAT_LABEL[s.format] ?? s.format },
    { label: "희망 시기", value: label("period", s.period) },
  ];
}

export function fieldContents(options: Option[]) {
  const FIELD_LABEL: Record<string, string> = {
    esg: "ESG",
    iso: "ISO 경영시스템",
    quality: "품질/생산",
    safety: "안전",
    medical: "의료기기",
    leadership: "계층/리더십",
    bizskill: "비즈니스 스킬",
  };
  return Object.entries(FIELD_LABEL).map(([field, label]) => ({
    label,
    topics: options.filter((o) => o.group === "subtopic" && o.field === field).map((o) => o.label),
  }));
}

/** 고객용 로드맵 제안서 (금액 없음) */
export async function renderRoadmapPdf(input: ProposalInput): Promise<Buffer> {
  registerFonts();
  const [settings, options] = await Promise.all([getSettings(), getOptions()]);
  return renderToBuffer(
    <RoadmapDoc
      company={input.company}
      docNo={input.docNo}
      date={ymdSpaced(input.date)}
      settings={settings}
      needs={needsSummary(input.selections, options)}
      roadmap={input.roadmap}
      fields={fieldContents(options)}
    />,
  );
}

export interface ProposalInput {
  company: string;
  docNo: string;
  date: Date | string;
  selections: Selections;
  roadmap: Roadmap;
}

/** 견적(초안 또는 발송본) + 수정 내용 → 제안서 입력값 */
export function proposalInput(
  lead: Pick<Lead, "company" | "proposal_no" | "selections" | "created_at">,
  quote: Quote,
  proposal: ProposalEdits = quote.proposal,
  sessions?: Record<string, number>,
): ProposalInput {
  return {
    company: lead.company,
    docNo: lead.proposal_no,
    date: quote.sent_at || new Date(),
    selections: lead.selections,
    roadmap: proposalRoadmap(quote, proposal, sessions),
  };
}

export const proposalFileName = (lead: Pick<Lead, "proposal_no" | "company">, ext: "pdf" | "pptx") =>
  `KMR_맞춤교육로드맵_제안서_${lead.company}_${lead.proposal_no}.${ext}`.replace(/[\\/:*?"<>|]/g, "_");

/** 승인 메일 첨부: 제안서 PDF + 견적서 PDF */
export async function renderQuoteMailAttachments(lead: Lead, quote: Quote, settings: Settings): Promise<Attachment[]> {
  const [proposal, quotePdf] = await Promise.all([renderRoadmapPdf(proposalInput(lead, quote)), renderQuotePdf(lead, quote, settings)]);
  return [
    { filename: proposalFileName(lead, "pdf"), content: proposal },
    { filename: `KMR_견적서_${quote.doc_no}.pdf`, content: quotePdf },
  ];
}

/** 고객용 견적서 (산정 규칙·원가 없음) */
export async function renderQuotePdf(lead: Pick<Lead, "company" | "name" | "dept">, quote: Quote, settings?: Settings): Promise<Buffer> {
  registerFonts();
  const m = toQuoteDocModel(lead, quote, settings ?? (await getSettings()));
  return renderToBuffer(<QuoteDoc m={m} />);
}

/** 내부 예(결)산서 */
export async function renderBudgetPdf(lead: Pick<Lead, "company">, quote: Quote, budget: Budget): Promise<Buffer> {
  registerFonts();
  return renderToBuffer(
    <BudgetDoc
      docNo={quote.doc_no}
      company={lead.company}
      courses={quote.items}
      headcount={quote.headcount}
      formatLabel={FORMAT_LABEL[quote.format] ?? quote.format}
      revenue={budget.revenue}
      vat={quote.totals.vat ?? 0}
      items={budget.items}
      costTotal={budget.cost_total}
      margin={budget.margin}
      marginRate={budget.margin_rate}
      author={budget.author}
      date={ymd(budget.created_at)}
    />,
  );
}

export function pdfResponse(buf: Buffer, filename: string, inline = false): Response {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${inline ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
