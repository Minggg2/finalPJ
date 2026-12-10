import type { Course, Format, Option, PublicCourse, Roadmap, RoadmapStage, Selections, Stage } from "./types";

/**
 * PRD 5.1 로드맵 추천 규칙 (금액과 무관, 결과에 금액 필드 없음)
 * - 후보: 활성 + 고객이 고른 교육 형태 제공 + 주제(분류 또는 세부 주제) 일치
 * - 점수: 주제 3 (+세부 주제 일치 1), 목적 2, 대상 2, 산업군 1 ("all" 태그는 전 업종)
 * - 단계별 상위 N개(기본 2), 일치 과정이 없는 단계는 생략
 * - 전체 일치 과정이 없으면 consult=true ("맞춤 설계 상담 필요")
 */

export const SCORE = { topic: 3, subtopic: 1, purpose: 2, target: 2, industry: 1 } as const;

export const STAGE_META: Record<Stage, { title: string; goal: string }> = {
  1: { title: "기초", goal: "핵심 요구사항과 기본 개념을 이해하고 공통 역량을 갖춥니다." },
  2: { title: "심화", goal: "전문 역량을 심화해 실무 문제를 스스로 해결합니다." },
  3: { title: "적용·내재화", goal: "현업에 적용하고 조직 내 체계로 내재화합니다." },
};

export function offersFormat(c: Course, f: Format): boolean {
  return f === "onsite" ? c.format_onsite : f === "public" ? c.format_public : c.format_online;
}

const intersects = (a: string[], b: string[]) => a.some((x) => b.includes(x));

export function scoreCourse(c: Course, s: Selections): number {
  const topicHit = s.topics.includes(c.category);
  const subHit = intersects(c.topic_tags, s.subtopics);
  if (!topicHit && !subHit) return 0;
  let score = SCORE.topic;
  if (subHit) score += SCORE.subtopic;
  if (intersects(c.purpose_tags, s.purposes)) score += SCORE.purpose;
  if (intersects(c.target_tags, s.targets)) score += SCORE.target;
  if (c.industry_tags.includes("all") || c.industry_tags.includes(s.industry)) score += SCORE.industry;
  return score;
}

export function toPublicCourse(c: Course, options: Option[]): PublicCourse {
  const label = (group: Option["group"], code: string) =>
    options.find((o) => o.group === group && o.code === code)?.label ?? code;
  const formats: Format[] = [];
  if (c.format_onsite) formats.push("onsite");
  if (c.format_public) formats.push("public");
  if (c.format_online) formats.push("online");
  // 의도적으로 hourly_rate·instructor_grade 등 내부 필드는 복사하지 않는다
  return {
    course_id: c.course_id,
    name: c.name,
    category: c.category,
    category_label: label("topic", c.category),
    stage: c.stage,
    hours: c.default_hours,
    targets: c.target_tags.map((t) => label("target", t)),
    summary: c.curriculum_summary,
    objectives: c.objectives,
    curriculum: c.curriculum,
    expected_effects: c.expected_effects,
    formats,
    detail_url: c.detail_url,
  };
}

export function recommendCourses(
  courses: Course[],
  s: Selections,
  perStage = 2,
): { stage: Stage; courses: (Course & { score: number })[] }[] {
  const scored = courses
    .filter((c) => c.active && offersFormat(c, s.format))
    .map((c) => ({ ...c, score: scoreCourse(c, s) }))
    .filter((c) => c.score > 0);

  return ([1, 2, 3] as Stage[])
    .map((stage) => ({
      stage,
      courses: scored
        .filter((c) => c.stage === stage)
        .sort((a, b) => b.score - a.score || a.course_id.localeCompare(b.course_id))
        .slice(0, perStage),
    }))
    .filter((g) => g.courses.length > 0);
}

export function buildRoadmap(courses: Course[], options: Option[], s: Selections): Roadmap {
  const groups = recommendCourses(courses, s);
  const stages: RoadmapStage[] = groups.map((g) => ({
    stage: g.stage,
    title: STAGE_META[g.stage].title,
    goal: STAGE_META[g.stage].goal,
    courses: g.courses.map((c) => toPublicCourse(c, options)),
  }));
  return { consult: stages.length === 0, stages };
}

export function roadmapCourseIds(r: Roadmap): string[] {
  return r.stages.flatMap((s) => s.courses.map((c) => c.course_id));
}
