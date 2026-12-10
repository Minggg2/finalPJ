import type { ProposalEdits, PublicCourse, Roadmap } from "./types";

/**
 * 담당자가 고친 제안서 내용(과정별 교육 목표·학습 목표·커리큘럼·기대효과)을 로드맵에 덮어쓴다.
 * 금액과 무관한 데이터만 다루므로 서버·클라이언트 모두에서 쓸 수 있다.
 */
export const EMPTY_PROPOSAL: ProposalEdits = { courses: {} };

export function applyProposal(roadmap: Roadmap, edits: ProposalEdits | null | undefined, includeIds?: Set<string>): Roadmap {
  const patch = (c: PublicCourse): PublicCourse => {
    const e = edits?.courses?.[c.course_id];
    if (!e) return c;
    return {
      ...c,
      summary: e.summary ?? c.summary,
      objectives: e.objectives ?? c.objectives,
      curriculum: e.curriculum ?? c.curriculum,
      expected_effects: e.expected_effects ?? c.expected_effects,
    };
  };
  if (roadmap.consult) return roadmap;
  const stages = roadmap.stages
    .map((s) => ({ ...s, courses: s.courses.filter((c) => !includeIds || includeIds.has(c.course_id)).map(patch) }))
    .filter((s) => s.courses.length > 0);
  return { ...roadmap, stages, consult: stages.length === 0 };
}

// ── 관리자 편집 화면용 텍스트 변환 (줄 단위) ──

export const linesToList = (s: string) =>
  s
    .split("\n")
    .map((x) => x.trim())
    .filter(Boolean);

export const curriculumToText = (c: { module: string; hours: number }[]) => c.map((m) => `${m.module} | ${m.hours}`).join("\n");

export function textToCurriculum(s: string): { module: string; hours: number }[] {
  return linesToList(s).map((line) => {
    const i = line.lastIndexOf("|");
    if (i < 0) return { module: line, hours: 0 };
    const hours = Number(line.slice(i + 1).trim());
    return { module: line.slice(0, i).trim(), hours: Number.isFinite(hours) && hours >= 0 ? hours : 0 };
  });
}
