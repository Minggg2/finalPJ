"use client";

import { useState } from "react";
import type { PublicCourse, Roadmap } from "@/lib/types";
import { Badge, cn } from "./ui";

/** 단계별 로드맵 + 과정 카드 (과정명·시간·대상·핵심 내용). 금액 없음 (F-02) */

const FORMAT_LABEL: Record<string, string> = { onsite: "기업방문", public: "공개", online: "온라인" };
const STAGE_BG = ["bg-step1", "bg-step2", "bg-step3 text-white"];

export function RoadmapView({ roadmap }: { roadmap: Roadmap }) {
  return (
    <div className="space-y-8">
      <div className="hidden md:flex">
        {roadmap.stages.map((s, i) => (
          <div
            key={s.stage}
            className={cn("relative flex h-14 flex-1 items-center pl-8 font-bold", STAGE_BG[i + (3 - roadmap.stages.length)])}
            style={{ clipPath: "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%, 18px 50%)", marginRight: 4 }}
          >
            <span className="mr-2 inline-flex h-6 w-6 items-center justify-center rounded-full bg-white text-xs text-kmr">{s.stage}</span>
            {s.title} 단계
          </div>
        ))}
      </div>
      <div className={cn("grid gap-6", roadmap.stages.length === 3 ? "md:grid-cols-3" : roadmap.stages.length === 2 ? "md:grid-cols-2" : "")}>
        {roadmap.stages.map((s) => (
          <section key={s.stage}>
            <h3 className="mb-1 font-bold md:hidden">
              STEP {s.stage}. {s.title}
            </h3>
            <p className="mb-3 text-sm text-sub">{s.goal}</p>
            <div className="space-y-3">
              {s.courses.map((c) => (
                <CourseCard key={c.course_id} course={c} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function CourseCard({ course }: { course: PublicCourse }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-lg border border-gray-200 border-l-4 border-l-kmr bg-white p-4 shadow-sm">
      <div className="mb-1 flex flex-wrap gap-1">
        <Badge tone="beige">{course.category_label}</Badge>
        {course.formats.map((f) => (
          <Badge key={f}>{FORMAT_LABEL[f]}</Badge>
        ))}
      </div>
      <h4 className="font-bold leading-snug">{course.name}</h4>
      <dl className="mt-2 grid grid-cols-[3.5rem_1fr] gap-y-1 text-sm">
        <dt className="text-sub">시간</dt>
        <dd>{course.hours}시간</dd>
        <dt className="text-sub">대상</dt>
        <dd>{course.targets.join(", ")}</dd>
      </dl>
      <p className="mt-2 text-sm leading-relaxed">{course.summary}</p>
      <button type="button" onClick={() => setOpen(!open)} className="mt-2 text-sm font-semibold text-kmr" aria-expanded={open}>
        {open ? "커리큘럼 닫기" : "커리큘럼 보기"}
      </button>
      {open && (
        <div className="mt-2 space-y-3 text-sm">
          <ol className="divide-y divide-gray-100 rounded border border-gray-100">
            {course.curriculum.map((m, i) => (
              <li key={i} className="flex justify-between gap-2 px-3 py-1.5">
                <span>
                  {i + 1}. {m.module}
                </span>
                <span className="text-sub">{m.hours}h</span>
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-1">
            {course.expected_effects.map((e) => (
              <Badge key={e} tone="beige">
                {e}
              </Badge>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
