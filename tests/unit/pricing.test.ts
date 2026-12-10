import { describe, expect, it } from "vitest";
import { calcBudget, calcQuote, defaultTravelDays, headcountFactor, type CostRules, type PriceRules } from "@/lib/pricing";

// PRD 11장 예시값 기준
const priceRules: PriceRules = {
  bands: [
    { min: 1, max: 20, factor: 1.0 },
    { min: 21, max: 30, factor: 1.1 },
    { min: 31, max: null, factor: null },
  ],
  materialPerPerson: 20000,
  validityDays: 30,
  vatRate: 0.1,
};

const costRules: CostRules = {
  instructorHourly: [{ code: "A", label: "A급", value: 150000 }],
  travelPerDay: [
    { code: "capital", label: "수도권", value: 30000 },
    { code: "regional", label: "지방", value: 100000 },
  ],
  materialProductionPerPerson: 8000,
  otherCost: { type: "fixed", value: 100000 },
};

const line8h = { course_id: "X1", name: "8시간 과정", hours: 8, sessions: 1, hourly_rate: 300000 };

describe("T-01 8시간 과정 1차수, 20명", () => {
  it("교육비 2,400,000 + 교재비 400,000 = 공급가 2,800,000, 부가세 280,000", () => {
    const { totals } = calcQuote({ lines: [line8h], headcount: 20 }, priceRules);
    expect(totals.education_fee).toBe(2_400_000);
    expect(totals.material_fee).toBe(400_000);
    expect(totals.supply).toBe(2_800_000);
    expect(totals.vat).toBe(280_000);
    expect(totals.total).toBe(3_080_000);
  });
});

describe("T-02 같은 과정, 21명", () => {
  it("계수 1.1: 교육비 2,640,000 + 교재비 420,000 = 3,060,000", () => {
    const { totals } = calcQuote({ lines: [line8h], headcount: 21 }, priceRules);
    expect(totals.factor).toBe(1.1);
    expect(totals.education_fee).toBe(2_640_000);
    expect(totals.material_fee).toBe(420_000);
    expect(totals.supply).toBe(3_060_000);
  });
});

describe("T-03 30명 / 31명 경계", () => {
  it("30명은 계수 1.1", () => {
    expect(headcountFactor(30, priceRules)).toBe(1.1);
    const { totals } = calcQuote({ lines: [line8h], headcount: 30 }, priceRules);
    expect(totals.negotiation).toBe(false);
    expect(totals.education_fee).toBe(2_640_000);
  });
  it("31명은 금액 대신 별도 협의", () => {
    const { totals, items } = calcQuote({ lines: [line8h], headcount: 31 }, priceRules);
    expect(totals.negotiation).toBe(true);
    expect(totals.supply).toBeNull();
    expect(totals.total).toBeNull();
    expect(items[0].amount).toBeNull();
  });
  it("별도 협의 구간도 직원이 계수를 정하면 계산된다", () => {
    const { totals } = calcQuote({ lines: [line8h], headcount: 31, factorOverride: 1.2 }, priceRules);
    expect(totals.education_fee).toBe(2_880_000);
  });
  it("20/21명 경계", () => {
    expect(headcountFactor(20, priceRules)).toBe(1.0);
    expect(headcountFactor(21, priceRules)).toBe(1.1);
  });
});

describe("견적 조정", () => {
  it("차수와 할인 반영, 원 단위 절사", () => {
    const { totals } = calcQuote(
      { lines: [{ ...line8h, sessions: 2, hourly_rate: 333333 }], headcount: 25, discount: 50000 },
      priceRules,
    );
    // 333,333 × 8 × 2 = 5,333,328 × 1.1 = 5,866,660.8 → 5,866,660
    expect(totals.education_fee).toBe(5_866_660);
    expect(totals.supply).toBe(5_866_660 + 500_000 - 50_000);
    expect(totals.vat).toBe(Math.floor(totals.supply! / 10));
  });
});

describe("T-06 T-01 확정, 지방 출강 1일", () => {
  it("강사료 1,200,000 + 여비 100,000 + 교재 제작 160,000 + 기타 100,000 = 원가 1,560,000, 마진 1,240,000(44.3%)", () => {
    const { items, totals } = calcQuote({ lines: [line8h], headcount: 20 }, priceRules);
    expect(defaultTravelDays(items)).toBe(1);
    const b = calcBudget(
      { items, headcount: 20, revenue: totals.supply! },
      { region: "regional", travel_days: 1, grades: { X1: "A" }, other_amount: null },
      costRules,
    );
    const by = Object.fromEntries(b.items.map((l) => [l.key, l.amount]));
    expect(by.instructor).toBe(1_200_000);
    expect(by.travel).toBe(100_000);
    expect(by.material).toBe(160_000);
    expect(by.other).toBe(100_000);
    expect(b.cost_total).toBe(1_560_000);
    expect(b.margin).toBe(1_240_000);
    expect(b.margin_rate).toBe(44.3);
  });
});
