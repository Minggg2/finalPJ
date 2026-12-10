import "server-only";
import type { BudgetInputs, BudgetLine, QuoteLine, QuoteTotals } from "./types";

/**
 * PRD 5.2 판매가 · 5.3 원가 계산. 금액 계산은 이 파일에만 둔다 (서버 전용).
 * - 모든 금액은 정수(원), 원 단위 미만 절사
 * - 계수·세율은 부동소수 오차를 피하기 위해 천분율 정수로 바꿔 계산
 */

export interface PriceRules {
  bands: { min: number; max: number | null; factor: number | null }[];
  materialPerPerson: number;
  validityDays: number;
  vatRate: number;
}

export interface CostRules {
  instructorHourly: { code: string; label: string; value: number }[];
  travelPerDay: { code: string; label: string; value: number }[];
  materialProductionPerPerson: number;
  otherCost: { type: "fixed" | "rate"; value: number };
}

const permille = (x: number) => Math.round(x * 1000);
/** amount × rate 를 원 단위 절사 */
export function mulFloor(amount: number, rate: number): number {
  return Math.floor((amount * permille(rate)) / 1000);
}

/** 인원 구간 계수. 해당 구간의 계수가 비어 있으면(null) 별도 협의 */
export function headcountFactor(headcount: number, rules: PriceRules): number | null {
  const band = rules.bands.find((b) => headcount >= b.min && (b.max === null || headcount <= b.max));
  return band ? band.factor : null;
}

export interface QuoteInput {
  lines: Omit<QuoteLine, "amount">[];
  headcount: number;
  discount?: number;
  /** 별도 협의 구간 등에서 직원이 직접 정한 계수 */
  factorOverride?: number | null;
}

export interface QuoteCalc {
  items: QuoteLine[];
  totals: QuoteTotals;
}

export function calcQuote(input: QuoteInput, rules: PriceRules): QuoteCalc {
  const headcount = Math.max(0, Math.floor(input.headcount));
  const factor = input.factorOverride ?? headcountFactor(headcount, rules);
  const negotiation = factor === null;

  const items: QuoteLine[] = input.lines.map((l) => {
    const sessions = Math.max(0, Math.floor(l.sessions));
    const base = l.hourly_rate * l.hours * sessions;
    return { ...l, sessions, amount: negotiation ? null : mulFloor(base, factor) };
  });

  const material_fee = rules.materialPerPerson * headcount;
  if (negotiation) {
    return {
      items,
      totals: {
        negotiation: true,
        factor: null,
        education_fee: null,
        material_fee,
        discount: 0,
        supply: null,
        vat: null,
        total: null,
      },
    };
  }

  const education_fee = items.reduce((s, i) => s + (i.amount ?? 0), 0);
  const gross = education_fee + material_fee;
  const discount = Math.min(gross, Math.max(0, Math.floor(input.discount ?? 0)));
  const supply = gross - discount;
  const vat = mulFloor(supply, rules.vatRate);
  return {
    items,
    totals: { negotiation: false, factor, education_fee, material_fee, discount, supply, vat, total: supply + vat },
  };
}

/** 출강 일수 기본값: 과정별 ceil(시간/8) × 차수 합 */
export function defaultTravelDays(items: Pick<QuoteLine, "hours" | "sessions">[]): number {
  return items.reduce((s, i) => s + Math.ceil(i.hours / 8) * i.sessions, 0);
}

export interface BudgetCalc {
  items: BudgetLine[];
  cost_total: number;
  revenue: number;
  margin: number;
  margin_rate: number; // %, 소수 첫째 자리
}

const won = (n: number) => n.toLocaleString("ko-KR");

export function calcBudget(
  quote: { items: QuoteLine[]; headcount: number; revenue: number },
  inputs: BudgetInputs,
  rules: CostRules,
): BudgetCalc {
  const gradeRate = (code: string) => rules.instructorHourly.find((g) => g.code === code)?.value ?? 0;
  const lines: BudgetLine[] = [];

  let instructor = 0;
  const instructorBasis: string[] = [];
  for (const item of quote.items) {
    const grade = inputs.grades[item.course_id] ?? rules.instructorHourly[0]?.code ?? "";
    const amt = gradeRate(grade) * item.hours * item.sessions;
    instructor += amt;
    instructorBasis.push(`${item.name}: ${grade}급 ${won(gradeRate(grade))}원 × ${item.hours}시간 × ${item.sessions}차수`);
  }
  lines.push({ key: "instructor", label: "강사료", basis: instructorBasis.join(" / "), amount: instructor });

  const region = rules.travelPerDay.find((r) => r.code === inputs.region);
  const travel = (region?.value ?? 0) * Math.max(0, Math.floor(inputs.travel_days));
  lines.push({
    key: "travel",
    label: "여비(교통비·숙박비·일비)",
    basis: `${region?.label ?? "-"} ${won(region?.value ?? 0)}원 × ${inputs.travel_days}일`,
    amount: travel,
  });

  const material = rules.materialProductionPerPerson * quote.headcount;
  lines.push({
    key: "material",
    label: "교재 제작비",
    basis: `1인 ${won(rules.materialProductionPerPerson)}원 × ${quote.headcount}명`,
    amount: material,
  });

  let other: number;
  let otherBasis: string;
  if (inputs.other_amount !== null && inputs.other_amount !== undefined) {
    other = Math.max(0, Math.floor(inputs.other_amount));
    otherBasis = "직접 입력";
  } else if (rules.otherCost.type === "rate") {
    other = mulFloor(quote.revenue, rules.otherCost.value);
    otherBasis = `매출 × ${(rules.otherCost.value * 100).toFixed(1)}%`;
  } else {
    other = rules.otherCost.value;
    otherBasis = "정액";
  }
  lines.push({ key: "other", label: "기타 운영비", basis: otherBasis, amount: other });

  const cost_total = lines.reduce((s, l) => s + l.amount, 0);
  const margin = quote.revenue - cost_total;
  const margin_rate = quote.revenue > 0 ? Math.round((margin / quote.revenue) * 1000) / 10 : 0;
  return { items: lines, cost_total, revenue: quote.revenue, margin, margin_rate };
}
