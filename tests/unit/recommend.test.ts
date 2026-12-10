import { describe, expect, it } from "vitest";
import courses from "@/data/courses.json";
import options from "@/data/options.json";
import { normalizeCourse } from "@/lib/master";
import { buildRoadmap, scoreCourse } from "@/lib/recommend";
import type { Option, Selections } from "@/lib/types";

const all = (courses as Record<string, unknown>[]).map(normalizeCourse);
const opts = options as Option[];

const base: Selections = {
  industry: "mfg",
  purposes: ["cert"],
  topics: ["iso_internal"],
  subtopics: [],
  targets: ["qes"],
  headcount: 20,
  format: "onsite",
  period: "m3",
};

describe("추천 점수 (PRD 5.1)", () => {
  it("주제 3 + 목적 2 + 대상 2 + 산업군 1", () => {
    const c = all.find((x) => x.course_id === "C001")!;
    expect(scoreCourse(c, base)).toBe(8);
    expect(scoreCourse(c, { ...base, purposes: [], targets: [] })).toBe(4);
  });
  it("주제가 맞지 않으면 0점", () => {
    const c = all.find((x) => x.course_id === "C016")!;
    expect(scoreCourse(c, base)).toBe(0);
  });
});

describe("로드맵 생성", () => {
  it("단계별 최대 2개, 기초→심화→적용 순서", () => {
    const r = buildRoadmap(all, opts, { ...base, topics: ["iso_internal", "iso_cert", "audit_career"], format: "public" });
    expect(r.consult).toBe(false);
    expect(r.stages.map((s) => s.stage)).toEqual([1, 2, 3]);
    for (const s of r.stages) expect(s.courses.length).toBeLessThanOrEqual(2);
  });
  it("일치 과정이 없는 단계는 생략", () => {
    const r = buildRoadmap(all, opts, base);
    expect(r.stages.map((s) => s.stage)).toEqual([1]);
  });
  it("고객이 고른 형태로 거른다 (온라인)", () => {
    const r = buildRoadmap(all, opts, { ...base, format: "online" });
    const ids = r.stages.flatMap((s) => s.courses.map((c) => c.course_id));
    expect(ids).toEqual(["C001"]);
  });
  it("세부 주제만 골라도 추천된다", () => {
    const r = buildRoadmap(all, opts, { ...base, topics: [], subtopics: ["serious_accident"] });
    expect(r.consult).toBe(false);
  });
});

describe("T-04 어느 과정과도 태그가 일치하지 않는 조건", () => {
  it("로드맵 대신 맞춤 설계 상담 필요", () => {
    const r = buildRoadmap(all, opts, { ...base, topics: ["ax"], format: "online" });
    expect(r.consult).toBe(true);
    expect(r.stages).toEqual([]);
  });
});

describe("T-05(로직) 추천 결과에 금액 없음", () => {
  it("공개 과정 카드에 단가·금액 필드가 없다", () => {
    const r = buildRoadmap(all, opts, { ...base, topics: opts.filter((o) => o.group === "topic").map((o) => o.code) });
    const json = JSON.stringify(r);
    expect(json).not.toMatch(/hourly_rate|price|amount|instructor_grade|"fee"/);
    expect(json).not.toMatch(/\d[\d,]*\s*원/);
  });
});
