import "server-only";
import { store, withRetry, type Row } from "./store";
import { toBool, toJson, toNum, toNumOrNull, toStr } from "./coerce";
import type { ProposalEdits, Budget, BudgetInputs, BudgetLine, Lead, LeadStatus, Quote, QuoteStatus, Selections } from "./types";

// 런타임 데이터(leads·quotes·budgets) 읽기·쓰기 + 타입 정규화

const EMPTY_SELECTIONS: Selections = {
  industry: "",
  purposes: [],
  topics: [],
  subtopics: [],
  targets: [],
  headcount: 0,
  format: "onsite",
  period: "",
};

export function normalizeLead(r: Row): Lead {
  return {
    lead_id: toStr(r.lead_id),
    created_at: toStr(r.created_at),
    proposal_no: toStr(r.proposal_no),
    company: toStr(r.company),
    name: toStr(r.name),
    dept: toStr(r.dept),
    email: toStr(r.email),
    phone: toStr(r.phone),
    consent: toBool(r.consent),
    consent_at: toStr(r.consent_at),
    email_verified: toBool(r.email_verified),
    domain_type: (toStr(r.domain_type) || "기업") as Lead["domain_type"],
    needs_check: toBool(r.needs_check),
    selections: toJson<Selections>(r.selections, EMPTY_SELECTIONS),
    interest_topics: toStr(r.interest_topics),
    status: (toStr(r.status) || "신규") as LeadStatus,
    assignee: toStr(r.assignee),
    memo: toStr(r.memo),
    next_contact: toStr(r.next_contact),
    ip_hash: toStr(r.ip_hash),
  };
}

export function normalizeQuote(r: Row): Quote {
  return {
    quote_id: toStr(r.quote_id),
    doc_no: toStr(r.doc_no),
    lead_id: toStr(r.lead_id),
    version: toNum(r.version, 1),
    status: (toStr(r.status) || "초안") as QuoteStatus,
    created_at: toStr(r.created_at),
    headcount: toNum(r.headcount),
    format: (toStr(r.format) || "onsite") as Quote["format"],
    roadmap: toJson(r.roadmap, { consult: true, stages: [] }),
    items: toJson(r.items, []),
    adjustments: toJson(r.adjustments, { discount: 0, factor_override: null, note: "" }),
    totals: toJson(r.totals, {
      negotiation: true,
      factor: null,
      education_fee: null,
      material_fee: 0,
      discount: 0,
      supply: null,
      vat: null,
      total: null,
    }),
    total: toNumOrNull(r.total),
    valid_until: toStr(r.valid_until),
    approver: toStr(r.approver),
    sent_at: toStr(r.sent_at),
    reject_reason: toStr(r.reject_reason),
    proposal: toJson<ProposalEdits>(r.proposal, { courses: {} }),
  };
}

export function normalizeBudget(r: Row): Budget {
  return {
    budget_id: toStr(r.budget_id),
    quote_id: toStr(r.quote_id),
    doc_no: toStr(r.doc_no),
    inputs: toJson<BudgetInputs>(r.inputs, { region: "none", travel_days: 0, grades: {}, other_amount: null }),
    items: toJson<BudgetLine[]>(r.items, []),
    cost_total: toNum(r.cost_total),
    revenue: toNum(r.revenue),
    margin: toNum(r.margin),
    margin_rate: toNum(r.margin_rate),
    author: toStr(r.author),
    created_at: toStr(r.created_at),
  };
}

const byNewest = <T extends { created_at: string }>(a: T, b: T) => b.created_at.localeCompare(a.created_at);

export async function listLeads(): Promise<Lead[]> {
  return (await withRetry(() => store().list("leads"))).map(normalizeLead).sort(byNewest);
}
export async function getLead(id: string): Promise<Lead | null> {
  return (await listLeads()).find((l) => l.lead_id === id) ?? null;
}
export async function createLead(lead: Lead) {
  await withRetry(() => store().append("leads", lead as unknown as Row));
}
export async function updateLead(id: string, patch: Partial<Lead>) {
  await withRetry(() => store().update("leads", "lead_id", id, patch as Row));
}

export async function listQuotes(): Promise<Quote[]> {
  return (await withRetry(() => store().list("quotes"))).map(normalizeQuote).sort(byNewest);
}
export async function getQuote(id: string): Promise<Quote | null> {
  return (await listQuotes()).find((q) => q.quote_id === id) ?? null;
}
export async function createQuote(q: Quote) {
  await withRetry(() => store().append("quotes", q as unknown as Row));
}
export async function updateQuote(id: string, patch: Partial<Quote>) {
  await withRetry(() => store().update("quotes", "quote_id", id, patch as Row));
}

export async function listBudgets(): Promise<Budget[]> {
  return (await withRetry(() => store().list("budgets"))).map(normalizeBudget).sort(byNewest);
}
export async function getBudget(id: string): Promise<Budget | null> {
  return (await listBudgets()).find((b) => b.budget_id === id) ?? null;
}
export async function createBudget(b: Budget) {
  await withRetry(() => store().append("budgets", b as unknown as Row));
}

/** 문서번호: P-2026-0001 / Q-2026-0001 */
export function nextDocNo(prefix: "P" | "Q", existing: string[], now = new Date()): string {
  const year = now.getFullYear();
  const head = `${prefix}-${year}-`;
  const max = existing
    .filter((n) => n.startsWith(head))
    .map((n) => Number(n.slice(head.length)))
    .filter(Number.isFinite)
    .reduce((m, n) => Math.max(m, n), 0);
  return `${head}${String(max + 1).padStart(4, "0")}`;
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;
}
