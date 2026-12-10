"use client";

import { Badge, Button, Field, Textarea } from "@/components/ui";
import { curriculumToText, linesToList, textToCurriculum } from "@/lib/proposal";
import type { ProposalEdits, PublicCourse, Quote } from "@/lib/types";

/** 편집 화면 상태: 과정별 텍스트 (줄바꿈 그대로 유지하려고 문자열로 보관) */
export interface CourseTexts {
  summary: string;
  objectives: string;
  curriculum: string;
  effects: string;
}
export type ProposalTexts = Record<string, CourseTexts>;

const fromCourse = (c: PublicCourse): CourseTexts => ({
  summary: c.summary,
  objectives: c.objectives.join("\n"),
  curriculum: curriculumToText(c.curriculum),
  effects: c.expected_effects.join("\n"),
});

export function roadmapCourses(quote: Pick<Quote, "roadmap">): PublicCourse[] {
  return quote.roadmap.stages.flatMap((s) => s.courses);
}

/** 저장된 수정본(quote.proposal)을 반영한 초기 텍스트 */
export function initialTexts(quote: Pick<Quote, "roadmap" | "proposal">): ProposalTexts {
  return Object.fromEntries(
    roadmapCourses(quote).map((c) => {
      const e = quote.proposal?.courses?.[c.course_id] ?? {};
      return [
        c.course_id,
        fromCourse({
          ...c,
          summary: e.summary ?? c.summary,
          objectives: e.objectives ?? c.objectives,
          curriculum: e.curriculum ?? c.curriculum,
          expected_effects: e.expected_effects ?? c.expected_effects,
        }),
      ];
    }),
  );
}

/** 원래 과정 내용과 다른 항목만 수정본으로 저장 */
export function textsToEdits(quote: Pick<Quote, "roadmap">, texts: ProposalTexts): ProposalEdits {
  const courses: ProposalEdits["courses"] = {};
  for (const c of roadmapCourses(quote)) {
    const t = texts[c.course_id];
    if (!t) continue;
    const base = fromCourse(c);
    const e: ProposalEdits["courses"][string] = {};
    if (t.summary.trim() !== base.summary.trim()) e.summary = t.summary.trim();
    if (t.objectives.trim() !== base.objectives.trim()) e.objectives = linesToList(t.objectives);
    if (t.curriculum.trim() !== base.curriculum.trim()) e.curriculum = textToCurriculum(t.curriculum);
    if (t.effects.trim() !== base.effects.trim()) e.expected_effects = linesToList(t.effects);
    if (Object.keys(e).length) courses[c.course_id] = e;
  }
  return { courses };
}

export function ProposalEditor({
  quote,
  texts,
  onChange,
  included,
  editable,
}: {
  quote: Pick<Quote, "roadmap">;
  texts: ProposalTexts;
  onChange: (next: ProposalTexts) => void;
  included: (courseId: string) => boolean;
  editable: boolean;
}) {
  const courses = roadmapCourses(quote);
  if (courses.length === 0) {
    return <p className="text-sm text-sub">추천 과정이 없어 제안서에 과정 상세 페이지가 없습니다(맞춤 설계 상담 안내 페이지로 구성).</p>;
  }

  return (
    <div className="space-y-2">
      {courses.map((c) => {
        const t = texts[c.course_id] ?? fromCourse(c);
        const base = fromCourse(c);
        const changed = (Object.keys(base) as (keyof CourseTexts)[]).some((k) => t[k].trim() !== base[k].trim());
        const curHours = textToCurriculum(t.curriculum).reduce((s, m) => s + m.hours, 0);
        const set = (k: keyof CourseTexts, v: string) => onChange({ ...texts, [c.course_id]: { ...t, [k]: v } });
        const on = included(c.course_id);
        return (
          <details key={c.course_id} className="rounded-md border border-gray-200 bg-white" open={false}>
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm">
              <span className="text-xs font-bold text-kmr">STEP {c.stage}</span>
              <span className="font-semibold">{c.name}</span>
              <span className="text-xs text-sub">{c.hours}시간</span>
              {changed ? <Badge tone="amber">수정됨</Badge> : null}
              {!on ? <Badge tone="gray">견적 제외 · 제안서에서도 빠짐</Badge> : null}
              <span className="ml-auto text-xs text-sub">펼치기</span>
            </summary>
            <div className="grid gap-3 border-t border-gray-100 p-4 md:grid-cols-2">
              <Field label="교육 목표 (과정 소개 문단)" className="md:col-span-2">
                <Textarea rows={3} value={t.summary} readOnly={!editable} onChange={(e) => set("summary", e.target.value)} aria-label={`${c.name} 교육 목표`} />
              </Field>
              <Field label="KEY VALUE · 학습 목표" hint="한 줄에 하나. 앞의 3개가 제안서 왼쪽에 표시됩니다">
                <Textarea rows={4} value={t.objectives} readOnly={!editable} onChange={(e) => set("objectives", e.target.value)} />
              </Field>
              <Field label="기대효과" hint="한 줄에 하나">
                <Textarea rows={4} value={t.effects} readOnly={!editable} onChange={(e) => set("effects", e.target.value)} />
              </Field>
              <Field
                label="커리큘럼"
                hint={`한 줄에 "모듈명 | 시간" · 합계 ${curHours}시간${curHours !== c.hours ? ` (과정 ${c.hours}시간과 다름 — 견적 시간은 바뀌지 않습니다)` : ""}`}
                className="md:col-span-2"
              >
                <Textarea rows={6} value={t.curriculum} readOnly={!editable} onChange={(e) => set("curriculum", e.target.value)} className="font-mono text-xs" />
              </Field>
              {editable && changed ? (
                <div className="md:col-span-2">
                  <Button variant="ghost" size="sm" onClick={() => onChange({ ...texts, [c.course_id]: base })}>
                    과정 기본 내용으로 되돌리기
                  </Button>
                </div>
              ) : null}
            </div>
          </details>
        );
      })}
    </div>
  );
}
