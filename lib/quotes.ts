import "server-only";
import { getCostRules, getCourses, getOptions, getPriceRules, getSettings, type Settings } from "./master";
import { buildRoadmap, roadmapCourseIds } from "./recommend";
import { calcBudget, calcQuote, defaultTravelDays, type BudgetCalc, type QuoteCalc } from "./pricing";
import { createBudget, createQuote, getLead, getQuote, listBudgets, newId, updateLead, updateQuote } from "./repo";
import { sendQuoteMail, type Attachment } from "./mail";
import { addDays, ymd } from "./format";
import type { Budget, BudgetInputs, Lead, ProposalEdits, Quote, QuoteLine, Roadmap, Selections } from "./types";
import { applyProposal } from "./proposal";

/** 선택 조건 → 로드맵 + 견적 초안 계산 (서버 전용) */
export async function draftFromSelections(
  s: Selections,
  overrides?: { sessions?: Record<string, number>; discount?: number; factor_override?: number | null },
): Promise<{ roadmap: Roadmap; calc: QuoteCalc; validityDays: number }> {
  const [courses, options, rules] = await Promise.all([getCourses(), getOptions(), getPriceRules()]);
  const roadmap = buildRoadmap(courses, options, s);
  const lines: Omit<QuoteLine, "amount">[] = roadmapCourseIds(roadmap).map((id) => {
    const c = courses.find((x) => x.course_id === id)!;
    return {
      course_id: c.course_id,
      name: c.name,
      hours: c.default_hours,
      sessions: overrides?.sessions?.[c.course_id] ?? 1,
      hourly_rate: c.hourly_rate,
    };
  });
  const calc = calcQuote(
    { lines, headcount: s.headcount, discount: overrides?.discount, factorOverride: overrides?.factor_override ?? null },
    rules,
  );
  return { roadmap, calc, validityDays: rules.validityDays };
}

export interface Adjustments {
  sessions: Record<string, number>; // course_id → 차수 (0 이면 제외)
  discount: number;
  factor_override: number | null;
  note: string;
}

/** 저장된 초안에 직원 조정값을 반영해 다시 계산 */
export async function recalcQuote(q: Quote, adj: Adjustments): Promise<QuoteCalc> {
  const rules = await getPriceRules();
  const lines = q.items
    .map((i) => ({ ...i, sessions: adj.sessions[i.course_id] ?? i.sessions }))
    .filter((i) => i.sessions > 0);
  return calcQuote(
    { lines, headcount: q.headcount, discount: adj.discount, factorOverride: adj.factor_override },
    rules,
  );
}

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

const approving = new Set<string>();

/**
 * 1클릭 승인·발송 (F-06). 최초 초안 행은 '승인'으로 남기고(원본 보존),
 * 조정이 반영된 발송본을 새 버전 행으로 저장한다. 메일은 정확히 1회.
 */
export async function approveAndSend(
  quoteId: string,
  adj: Adjustments,
  proposal: ProposalEdits,
  approver: string,
  confirmedCheck: boolean,
  renderAttachments: (lead: Lead, quote: Quote, settings: Settings) => Promise<Attachment[]>,
): Promise<Quote> {
  if (approving.has(quoteId)) throw new HttpError(409, "이미 처리 중입니다");
  approving.add(quoteId);
  try {
    const q = await getQuote(quoteId);
    if (!q) throw new HttpError(404, "견적을 찾을 수 없습니다");
    if (q.status !== "초안") throw new HttpError(409, `이미 ${q.status} 처리된 견적입니다`);
    const lead = await getLead(q.lead_id);
    if (!lead) throw new HttpError(404, "리드를 찾을 수 없습니다");
    if (lead.needs_check && !confirmedCheck) {
      throw new HttpError(400, "무료 메일·차단 도메인 요청입니다. 전화 등으로 확인한 뒤 '확인 완료'를 체크해 주세요");
    }
    const calc = await recalcQuote(q, adj);
    if (calc.totals.negotiation) throw new HttpError(400, "별도 협의 구간입니다. 적용 계수를 입력해 주세요");
    if (calc.items.length === 0) throw new HttpError(400, "견적 항목이 없습니다");

    const [rules, settings] = await Promise.all([getPriceRules(), getSettings()]);
    const now = new Date();
    const sent: Quote = {
      ...q,
      quote_id: newId("q"),
      version: q.version + 1,
      status: "발송",
      created_at: now.toISOString(),
      items: calc.items,
      totals: calc.totals,
      total: calc.totals.total,
      adjustments: { discount: adj.discount, factor_override: adj.factor_override, note: adj.note },
      valid_until: ymd(addDays(now, rules.validityDays)),
      approver,
      sent_at: now.toISOString(),
      reject_reason: "",
      proposal,
    };

    // 원본 초안을 먼저 '승인'으로 잠가 중복 발송을 막는다
    await updateQuote(q.quote_id, { status: "승인", approver });
    try {
      const attachments = await renderAttachments(lead, sent, settings);
      await sendQuoteMail(lead, sent, attachments);
    } catch (e) {
      await updateQuote(q.quote_id, { status: "초안", approver: "" });
      throw new HttpError(502, `견적서 발송 실패: ${(e as Error).message}`);
    }
    await createQuote(sent);
    if (lead.status === "신규") await updateLead(lead.lead_id, { status: "견적발송" });
    return sent;
  } finally {
    approving.delete(quoteId);
  }
}

/** 초안에 제안서 수정 내용을 임시 저장 (금액·원본 초안 값은 그대로) */
export async function saveProposal(quoteId: string, proposal: ProposalEdits) {
  const q = await getQuote(quoteId);
  if (!q) throw new HttpError(404, "견적을 찾을 수 없습니다");
  if (q.status !== "초안") throw new HttpError(409, `이미 ${q.status} 처리된 견적입니다`);
  await updateQuote(quoteId, { proposal });
}

/** 견적에 포함된 과정(차수 > 0)만 남기고 수정 내용을 반영한 고객용 로드맵 */
export function proposalRoadmap(q: Pick<Quote, "roadmap" | "items">, proposal: ProposalEdits, sessions?: Record<string, number>): Roadmap {
  const include = new Set(q.items.filter((i) => (sessions?.[i.course_id] ?? i.sessions) > 0).map((i) => i.course_id));
  return applyProposal(q.roadmap, proposal, include);
}

export async function rejectQuote(quoteId: string, reason: string, approver: string) {
  const q = await getQuote(quoteId);
  if (!q) throw new HttpError(404, "견적을 찾을 수 없습니다");
  if (q.status !== "초안") throw new HttpError(409, `이미 ${q.status} 처리된 견적입니다`);
  if (!reason.trim()) throw new HttpError(400, "반려 사유를 입력해 주세요");
  await updateQuote(quoteId, { status: "반려", reject_reason: reason.trim(), approver });
}

/**
 * 고객용 견적서에 들어가는 값만 골라낸 모델 (T-08).
 * 시간당 단가·인원 계수·원가는 여기에 포함하지 않는다.
 */
export interface QuoteDocModel {
  docNo: string;
  issueDate: string;
  validUntil: string;
  recipient: { company: string; name: string; dept: string };
  lines: { name: string; hours: number; sessions: number; amount: number }[];
  materialFee: number;
  discount: number;
  supply: number;
  vat: number;
  total: number;
  note: string;
  supplier: { name: string; center: string; bizRegNo: string; ceo: string; address: string; phone: string; email: string };
}

export function toQuoteDocModel(lead: Pick<Lead, "company" | "name" | "dept">, q: Quote, settings: Settings): QuoteDocModel {
  if (q.totals.negotiation || q.totals.supply === null) throw new Error("별도 협의 견적은 견적서를 만들 수 없습니다");
  return {
    docNo: q.doc_no,
    issueDate: ymd(q.sent_at || q.created_at || new Date()),
    validUntil: q.valid_until,
    recipient: { company: lead.company, name: lead.name, dept: lead.dept },
    lines: q.items.map((i) => ({ name: i.name, hours: i.hours, sessions: i.sessions, amount: i.amount ?? 0 })),
    materialFee: q.totals.material_fee,
    discount: q.totals.discount,
    supply: q.totals.supply,
    vat: q.totals.vat ?? 0,
    total: q.totals.total ?? 0,
    note: q.adjustments.note,
    supplier: {
      name: settings.org_name ?? "",
      center: settings.center_name ?? "",
      bizRegNo: settings.biz_reg_no ?? "",
      ceo: settings.ceo_name ?? "",
      address: settings.biz_address ?? "",
      phone: settings.contact_phone ?? "",
      email: settings.contact_email ?? "",
    },
  };
}

// ── 내부 예산서 (F-08) ──

export async function defaultBudgetInputs(q: Pick<Quote, "items" | "format">): Promise<BudgetInputs> {
  const [courses, rules] = await Promise.all([getCourses(), getCostRules()]);
  const onsite = q.format === "onsite";
  return {
    region: onsite ? rules.travelPerDay.find((r) => r.code === "capital")?.code ?? rules.travelPerDay[0]?.code ?? "" : "none",
    travel_days: onsite ? defaultTravelDays(q.items) : 0,
    grades: Object.fromEntries(
      q.items.map((i) => [i.course_id, courses.find((c) => c.course_id === i.course_id)?.instructor_grade ?? "A"]),
    ),
    other_amount: null,
  };
}

export async function computeBudget(q: Quote, inputs: BudgetInputs): Promise<BudgetCalc> {
  const rules = await getCostRules();
  return calcBudget({ items: q.items, headcount: q.headcount, revenue: q.totals.supply ?? 0 }, inputs, rules);
}

export async function saveBudget(q: Quote, inputs: BudgetInputs, author: string): Promise<Budget> {
  if (q.status !== "발송") throw new HttpError(400, "발송(확정)된 견적만 예산서를 만들 수 있습니다");
  const calc = await computeBudget(q, inputs);
  const b: Budget = {
    budget_id: newId("b"),
    quote_id: q.quote_id,
    doc_no: q.doc_no,
    inputs,
    items: calc.items,
    cost_total: calc.cost_total,
    revenue: calc.revenue,
    margin: calc.margin,
    margin_rate: calc.margin_rate,
    author,
    created_at: new Date().toISOString(),
  };
  await createBudget(b);
  return b;
}

export async function budgetsForQuote(quoteId: string) {
  return (await listBudgets()).filter((b) => b.quote_id === quoteId);
}
