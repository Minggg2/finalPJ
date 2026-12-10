"use client";

import { useMemo, useState } from "react";
import type { Format, Option, Selections } from "@/lib/types";
import { Alert, Button, Chip, Input } from "./ui";

/**
 * F-01 조건 선택 마법사 (P-02 고객용, A-06 영업 모드 공용).
 * 5단계: 산업군 → 교육 목적 → 주요 주제(+세부 주제) → 대상 → 규모·형태·시기
 */

const STEPS = ["산업군", "교육 목적", "주요 주제", "교육 대상", "규모·일정"] as const;

export const EMPTY_SELECTIONS: Selections = {
  industry: "",
  purposes: [],
  topics: [],
  subtopics: [],
  targets: [],
  headcount: 0,
  format: "onsite",
  period: "",
};

function toggle(list: string[], v: string) {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

export function Wizard({
  options,
  initial,
  onComplete,
  submitLabel = "맞춤 로드맵 보기",
  busy,
}: {
  options: Option[];
  initial?: Selections | null;
  onComplete: (s: Selections) => void;
  submitLabel?: string;
  busy?: boolean;
}) {
  const [step, setStep] = useState(0);
  const [s, setS] = useState<Selections>(initial ?? EMPTY_SELECTIONS);
  const [error, setError] = useState("");

  const by = (g: Option["group"]) => options.filter((o) => o.group === g);
  const fields = useMemo(
    () => new Set(options.filter((o) => o.group === "topic" && s.topics.includes(o.code)).map((o) => o.field)),
    [options, s.topics],
  );
  const subtopics = by("subtopic").filter((o) => fields.has(o.field));

  function validate(i: number): string {
    if (i === 0 && !s.industry) return "산업군을 선택해 주세요";
    if (i === 1 && s.purposes.length === 0) return "교육 목적을 하나 이상 선택해 주세요";
    if (i === 2 && s.topics.length === 0) return "주요 주제를 하나 이상 선택해 주세요";
    if (i === 3 && s.targets.length === 0) return "교육 대상을 하나 이상 선택해 주세요";
    if (i === 4) {
      if (!Number.isInteger(s.headcount) || s.headcount < 1) return "교육 인원을 1명 이상 입력해 주세요";
      if (!s.period) return "희망 시기를 선택해 주세요";
    }
    return "";
  }

  function next() {
    const e = validate(step);
    setError(e);
    if (e) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else
      onComplete({
        ...s,
        // 선택 해제된 주제의 세부 주제는 제거
        subtopics: s.subtopics.filter((c) => subtopics.some((o) => o.code === c)),
      });
  }

  function back() {
    setError("");
    setStep(Math.max(0, step - 1));
  }

  const pct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="mx-auto w-full max-w-3xl">
      <div className="mb-6">
        <div className="mb-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-kmr">
            {step + 1} / {STEPS.length} · {STEPS[step]}
          </span>
          <span className="text-sub">{pct}%</span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-section" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-kmr transition-all" style={{ width: `${pct}%` }} />
        </div>
        <ol className="mt-3 hidden gap-2 text-xs text-sub sm:flex">
          {STEPS.map((t, i) => (
            <li key={t} className={i === step ? "font-semibold text-ink" : i < step ? "text-kmr" : ""}>
              {i + 1}. {t}
              {i < STEPS.length - 1 ? <span className="ml-2 text-gray-300">›</span> : null}
            </li>
          ))}
        </ol>
      </div>

      <div className="min-h-[280px]">
        {step === 0 && (
          <Section title="어떤 산업군에 속해 있나요?">
            {by("industry").map((o) => (
              <Chip key={o.code} selected={s.industry === o.code} onClick={() => setS({ ...s, industry: o.code })}>
                {o.label}
              </Chip>
            ))}
          </Section>
        )}
        {step === 1 && (
          <Section title="교육 목적을 골라주세요" hint="복수 선택 가능">
            {by("purpose").map((o) => (
              <Chip key={o.code} selected={s.purposes.includes(o.code)} onClick={() => setS({ ...s, purposes: toggle(s.purposes, o.code) })}>
                {o.label}
              </Chip>
            ))}
          </Section>
        )}
        {step === 2 && (
          <>
            <Section title="관심 있는 교육 주제는?" hint="복수 선택 가능">
              {by("topic").map((o) => (
                <Chip key={o.code} selected={s.topics.includes(o.code)} onClick={() => setS({ ...s, topics: toggle(s.topics, o.code) })}>
                  {o.label}
                </Chip>
              ))}
            </Section>
            {subtopics.length > 0 && (
              <Section title="세부 주제를 고르면 더 정확하게 추천해 드려요" hint="선택 사항" className="mt-8">
                {subtopics.map((o) => (
                  <Chip
                    key={`${o.field}-${o.code}`}
                    selected={s.subtopics.includes(o.code)}
                    onClick={() => setS({ ...s, subtopics: toggle(s.subtopics, o.code) })}
                    className="py-1.5 text-xs"
                  >
                    {o.label}
                  </Chip>
                ))}
              </Section>
            )}
          </>
        )}
        {step === 3 && (
          <Section title="교육 대상(직급·직무)은?" hint="복수 선택 가능">
            {by("target").map((o) => (
              <Chip key={o.code} selected={s.targets.includes(o.code)} onClick={() => setS({ ...s, targets: toggle(s.targets, o.code) })}>
                {o.label}
              </Chip>
            ))}
          </Section>
        )}
        {step === 4 && (
          <div className="space-y-8">
            <div>
              <h2 className="mb-3 text-lg font-bold">교육 인원</h2>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  aria-label="교육 인원"
                  className="w-32 text-right"
                  value={s.headcount || ""}
                  onChange={(e) => setS({ ...s, headcount: Math.floor(Number(e.target.value)) || 0 })}
                />
                <span className="text-sm">명</span>
              </div>
            </div>
            <Section title="희망 교육 형태">
              {by("format").map((o) => (
                <Chip key={o.code} selected={s.format === o.code} onClick={() => setS({ ...s, format: o.code as Format })}>
                  {o.label}
                </Chip>
              ))}
            </Section>
            <Section title="희망 시기">
              {by("period").map((o) => (
                <Chip key={o.code} selected={s.period === o.code} onClick={() => setS({ ...s, period: o.code })}>
                  {o.label}
                </Chip>
              ))}
            </Section>
          </div>
        )}
      </div>

      {error ? (
        <Alert tone="error" className="mt-6">
          {error}
        </Alert>
      ) : null}

      <div className="mt-8 flex items-center justify-between border-t border-gray-100 pt-6">
        <Button variant="outline" onClick={back} disabled={step === 0}>
          이전
        </Button>
        <Button onClick={next} size="lg" disabled={busy}>
          {step === STEPS.length - 1 ? submitLabel : "다음"}
        </Button>
      </div>
    </div>
  );
}

function Section({ title, hint, children, className }: { title: string; hint?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={className}>
      <h2 className="mb-1 text-lg font-bold">{title}</h2>
      {hint ? <p className="mb-3 text-sm text-sub">{hint}</p> : <div className="mb-3" />}
      <div className="flex flex-wrap gap-2">{children}</div>
    </section>
  );
}
