// 공용 타입. 금액 관련 타입은 정의만 여기 두고, 계산은 lib/pricing.ts(서버 전용)에서만 한다.

export type Format = "onsite" | "public" | "online";
export type Stage = 1 | 2 | 3;

export interface Option {
  group: "industry" | "purpose" | "topic" | "subtopic" | "target" | "format" | "period";
  code: string;
  label: string;
  order: number;
  field?: string;
}

/** 과정 마스터 (courses 탭). hourly_rate·instructor_grade 는 서버 전용 필드 */
export interface Course {
  course_id: string;
  name: string;
  category: string;
  stage: Stage;
  format_public: boolean;
  format_online: boolean;
  format_onsite: boolean;
  lms_code: string;
  detail_url: string;
  industry_tags: string[];
  purpose_tags: string[];
  topic_tags: string[];
  target_tags: string[];
  default_hours: number;
  hourly_rate: number;
  instructor_grade: string;
  curriculum_summary: string;
  objectives: string[];
  curriculum: { module: string; hours: number }[];
  expected_effects: string[];
  active: boolean;
}

/** 고객 화면에 나가는 과정 카드 (금액 필드 없음) */
export interface PublicCourse {
  course_id: string;
  name: string;
  category: string;
  category_label: string;
  stage: Stage;
  hours: number;
  targets: string[];
  summary: string;
  objectives: string[];
  curriculum: { module: string; hours: number }[];
  expected_effects: string[];
  formats: Format[];
  detail_url: string;
}

export interface Selections {
  industry: string;
  purposes: string[];
  topics: string[];
  subtopics: string[];
  targets: string[];
  headcount: number;
  format: Format;
  period: string;
}

export interface RoadmapStage {
  stage: Stage;
  title: string;
  goal: string;
  courses: PublicCourse[];
}

export interface Roadmap {
  consult: boolean;
  stages: RoadmapStage[];
}

export type DomainType = "기업" | "무료" | "차단";
export type LeadStatus = "신규" | "견적발송" | "상담" | "수주" | "실주" | "보류";
export const LEAD_STATUSES: LeadStatus[] = ["신규", "견적발송", "상담", "수주", "실주", "보류"];

export interface Lead {
  lead_id: string;
  created_at: string;
  proposal_no: string;
  company: string;
  name: string;
  dept: string;
  email: string;
  phone: string;
  consent: boolean;
  consent_at: string;
  email_verified: boolean;
  domain_type: DomainType;
  needs_check: boolean;
  selections: Selections;
  interest_topics: string;
  status: LeadStatus;
  assignee: string;
  memo: string;
  next_contact: string;
  ip_hash: string;
}

export type QuoteStatus = "초안" | "승인" | "발송" | "반려";

export interface QuoteLine {
  course_id: string;
  name: string;
  hours: number;
  sessions: number;
  hourly_rate: number;
  amount: number | null;
}

export interface QuoteTotals {
  negotiation: boolean;
  factor: number | null;
  education_fee: number | null;
  material_fee: number;
  discount: number;
  supply: number | null;
  vat: number | null;
  total: number | null;
}

export interface Quote {
  quote_id: string;
  doc_no: string;
  lead_id: string;
  version: number;
  status: QuoteStatus;
  created_at: string;
  headcount: number;
  format: Format;
  roadmap: Roadmap;
  items: QuoteLine[];
  adjustments: { discount: number; factor_override: number | null; note: string };
  totals: QuoteTotals;
  total: number | null;
  valid_until: string;
  approver: string;
  sent_at: string;
  reject_reason: string;
  proposal: ProposalEdits;
}

/** 담당자가 고친 제안서 내용 (과정별). 값이 없는 항목은 과정 마스터 그대로 */
export interface CourseEdit {
  summary?: string;
  objectives?: string[];
  curriculum?: { module: string; hours: number }[];
  expected_effects?: string[];
}

export interface ProposalEdits {
  courses: Record<string, CourseEdit>;
}

export interface BudgetLine {
  key: string;
  label: string;
  basis: string;
  amount: number;
}

export interface Budget {
  budget_id: string;
  quote_id: string;
  doc_no: string;
  inputs: BudgetInputs;
  items: BudgetLine[];
  cost_total: number;
  revenue: number;
  margin: number;
  margin_rate: number;
  author: string;
  created_at: string;
}

export interface BudgetInputs {
  region: string;
  travel_days: number;
  grades: Record<string, string>; // course_id → 강사 등급
  other_amount: number | null; // null 이면 cost_rules 기준
}

export interface OutboxMail {
  id: string;
  at: string;
  to: string;
  subject: string;
  text: string;
  attachments: { filename: string; size: number }[];
}
