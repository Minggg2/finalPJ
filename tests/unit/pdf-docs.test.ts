import { beforeAll, describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { renderBudgetPdf, renderQuotePdf, renderRoadmapPdf } from "@/pdf/render";
import { buildRoadmap } from "@/lib/recommend";
import { getCourses, getOptions, getPriceRules } from "@/lib/master";
import { calcQuote } from "@/lib/pricing";
import type { Budget, Quote, Selections } from "@/lib/types";

async function pdfText(buf: Buffer): Promise<string> {
  const doc = await getDocument({ data: new Uint8Array(buf), useSystemFonts: false }).promise;
  const pages: string[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const tc = await (await doc.getPage(i)).getTextContent();
    pages.push(tc.items.map((it) => ("str" in it ? it.str : "")).join(""));
  }
  return pages.join("\n");
}

// T-09: 회사명 40자 이상 + 특수문자
const COMPANY = "주식회사 한국글로벌스마트제조혁신 품질경영컨설팅그룹 홀딩스·파트너스(→ESG 100%)";

const sel: Selections = {
  industry: "mfg",
  purposes: ["cert", "audit"],
  topics: ["iso_internal", "iso_cert", "audit_career"],
  subtopics: ["internal_auditor"],
  targets: ["qes"],
  headcount: 20,
  format: "public",
  period: "m3",
};

let quote: Quote;

beforeAll(async () => {
  mkdirSync("tests/output", { recursive: true });
  const [courses, options, rules] = await Promise.all([getCourses(), getOptions(), getPriceRules()]);
  const roadmap = buildRoadmap(courses, options, sel);
  const c = courses.find((x) => x.course_id === "C001")!;
  const calc = calcQuote(
    { lines: [{ course_id: c.course_id, name: c.name, hours: 8, sessions: 1, hourly_rate: 300000 }], headcount: 20 },
    rules,
  );
  quote = {
    quote_id: "q_test",
    doc_no: "Q-2026-0123",
    lead_id: "l_test",
    version: 2,
    status: "발송",
    created_at: new Date().toISOString(),
    headcount: 20,
    format: "onsite",
    roadmap,
    items: calc.items,
    adjustments: { discount: 0, factor_override: null, note: "" },
    totals: calc.totals,
    total: calc.totals.total,
    valid_until: "2027.01.09",
    approver: "테스터",
    sent_at: new Date().toISOString(),
    reject_reason: "",
    proposal: { courses: {} },
  };
});

describe("T-08 · T-09 PDF 검사", () => {
  it("로드맵 제안서: 한글 정상 출력, 금액 없음", async () => {
    const buf = await renderRoadmapPdf({ company: COMPANY, docNo: "P-2026-0123", date: new Date(), selections: sel, roadmap: quote.roadmap });
    writeFileSync("tests/output/roadmap.pdf", buf);
    const text = await pdfText(buf);
    expect(text).toContain("맞춤형 교육 로드맵 제안서");
    expect(text).toContain("ISO 9001:2015 내부심사원 양성과정");
    expect(text.replace(/\s/g, "")).toContain(COMPANY.replace(/\s/g, ""));
    expect(text).not.toMatch(/\d[\d,]*\s*원/);
    expect(text).not.toMatch(/단가|견적|금액|₩/);
  });

  it("견적서: 수신 회사명·문서번호·유효기간, 산정 규칙·원가 없음", async () => {
    const buf = await renderQuotePdf({ company: COMPANY, name: "홍길동", dept: "인사팀" }, quote);
    writeFileSync("tests/output/quote.pdf", buf);
    const text = await pdfText(buf);
    expect(text).toContain("Q-2026-0123");
    expect(text).toContain("2027.01.09");
    expect(text).toContain("3,080,000");
    expect(text).toContain("2,800,000");
    expect(text).not.toMatch(/강사료|여비|원가|마진|단가|계수|300,000|1\.1/);
  });

  it("내부 예산서: 원가·마진 표시", async () => {
    const budget: Budget = {
      budget_id: "b_test",
      quote_id: quote.quote_id,
      doc_no: quote.doc_no,
      inputs: { region: "regional", travel_days: 1, grades: {}, other_amount: null },
      items: [
        { key: "instructor", label: "강사료", basis: "A급 150,000원 × 8시간 × 1차수", amount: 1_200_000 },
        { key: "travel", label: "여비(교통비·숙박비·일비)", basis: "지방 100,000원 × 1일", amount: 100_000 },
        { key: "material", label: "교재 제작비", basis: "1인 8,000원 × 20명", amount: 160_000 },
        { key: "other", label: "기타 운영비", basis: "정액", amount: 100_000 },
      ],
      cost_total: 1_560_000,
      revenue: 2_800_000,
      margin: 1_240_000,
      margin_rate: 44.3,
      author: "테스터",
      created_at: new Date().toISOString(),
    };
    const buf = await renderBudgetPdf({ company: COMPANY }, quote, budget);
    writeFileSync("tests/output/budget.pdf", buf);
    const text = await pdfText(buf);
    expect(text).toContain("1,560,000");
    expect(text).toContain("44.3%");
  });
});
