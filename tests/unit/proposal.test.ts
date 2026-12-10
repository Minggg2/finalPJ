import { describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import JSZip from "jszip";
import { applyProposal, curriculumToText, textToCurriculum } from "@/lib/proposal";
import { buildRoadmap } from "@/lib/recommend";
import { getCourses, getOptions, parseCurriculum } from "@/lib/master";
import { renderRoadmapPptx } from "@/pdf/pptx";
import type { Selections } from "@/lib/types";

const sel: Selections = {
  industry: "mfg",
  purposes: ["cert", "audit"],
  topics: ["iso_internal", "iso_cert", "audit_career"],
  subtopics: ["internal_auditor"],
  targets: ["qes"],
  headcount: 20,
  format: "onsite",
  period: "m3",
};

async function roadmap() {
  const [courses, options] = await Promise.all([getCourses(), getOptions()]);
  return buildRoadmap(courses, options, sel);
}

describe("제안서 수정 반영", () => {
  it("수정한 항목만 덮어쓰고 나머지는 과정 기본값 유지", async () => {
    const r = await roadmap();
    const first = r.stages[0].courses[0];
    const out = applyProposal(r, { courses: { [first.course_id]: { summary: "맞춤 문구", curriculum: [{ module: "현장 실습", hours: 8 }] } } });
    const c = out.stages[0].courses[0];
    expect(c.summary).toBe("맞춤 문구");
    expect(c.curriculum).toEqual([{ module: "현장 실습", hours: 8 }]);
    expect(c.objectives).toEqual(first.objectives);
    expect(c.hours).toBe(first.hours);
  });

  it("견적에서 뺀 과정(차수 0)은 제안서에서도 빠지고, 빈 단계는 사라짐", async () => {
    const r = await roadmap();
    const keep = r.stages[0].courses[0].course_id;
    const out = applyProposal(r, { courses: {} }, new Set([keep]));
    expect(out.stages.flatMap((s) => s.courses).map((c) => c.course_id)).toEqual([keep]);
    expect(out.stages).toHaveLength(1);
    expect(applyProposal(r, { courses: {} }, new Set()).consult).toBe(true);
  });

  it("커리큘럼 텍스트 ↔ 목록 변환 (시트·편집 화면 공통 형식)", () => {
    const list = [
      { module: "ISO 9001 | 요구사항 해설", hours: 4 },
      { module: "심사 실습", hours: 3.5 },
    ];
    expect(textToCurriculum(curriculumToText(list))).toEqual(list);
    expect(textToCurriculum("모듈만 있음\n\n  잘못된 시간 | abc ")).toEqual([
      { module: "모듈만 있음", hours: 0 },
      { module: "잘못된 시간", hours: 0 },
    ]);
    expect(parseCurriculum("개요 | 2\n실습 | 6")).toEqual([
      { module: "개요", hours: 2 },
      { module: "실습", hours: 6 },
    ]);
    expect(parseCurriculum([{ module: "a", hours: 1 }])).toEqual([{ module: "a", hours: 1 }]);
  });
});

describe("제안서 PPT", () => {
  it("과정 수만큼 상세 슬라이드가 있고, 수정 문구가 들어가며 금액은 없음", async () => {
    const r = await roadmap();
    const target = r.stages[0].courses[0];
    const edited = applyProposal(r, { courses: { [target.course_id]: { summary: "PPT 맞춤 문구 확인" } } });
    const buf = await renderRoadmapPptx({ company: "테스트(주)", docNo: "P-2026-0001", date: "2026-12-10", selections: sel, roadmap: edited });
    mkdirSync("tests/output", { recursive: true });
    writeFileSync("tests/output/roadmap.pptx", buf);

    const zip = await JSZip.loadAsync(buf);
    const slides = Object.keys(zip.files).filter((f) => /^ppt\/slides\/slide\d+\.xml$/.test(f));
    const courseCount = edited.stages.flatMap((s) => s.courses).length;
    expect(slides).toHaveLength(8 + courseCount); // 표지·목차·소개·서비스·요구분석·로드맵·운영·마무리 + 과정별
    const xml = (await Promise.all(slides.map((f) => zip.file(f)!.async("string")))).join("");
    expect(xml).toContain("PPT 맞춤 문구 확인");
    expect(xml).toContain("테스트(주)");
    expect(xml).not.toMatch(/\d{1,3}(,\d{3})+\s*원/);
    expect(xml).not.toContain("300000");
  });
});
