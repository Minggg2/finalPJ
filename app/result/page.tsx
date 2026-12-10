"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RoadmapView } from "@/components/RoadmapView";
import { SiteHeader } from "@/components/SiteChrome";
import { Alert, buttonClass } from "@/components/ui";
import { loadSelections } from "@/lib/client-state";
import type { Roadmap } from "@/lib/types";

// P-03 로드맵 결과 (금액 없음)
export default function ResultPage() {
  const router = useRouter();
  const [roadmap, setRoadmap] = useState<Roadmap | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const s = loadSelections();
    if (!s) {
      router.replace("/wizard");
      return;
    }
    fetch("/api/recommend", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(s) })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        setRoadmap(data.roadmap);
      })
      .catch((e: Error) => setError(e.message || "잠시 후 다시 시도해 주세요."));
  }, [router]);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold tracking-widest text-kmr">ROADMAP</p>
            <h1 className="mt-1 text-2xl font-bold">맞춤 교육 로드맵</h1>
          </div>
          <Link href="/wizard" className={buttonClass("outline", "sm")}>
            조건 다시 선택
          </Link>
        </div>

        {error ? <Alert tone="error">{error}</Alert> : null}
        {!roadmap && !error ? <p className="py-20 text-center text-sub">로드맵을 만들고 있습니다…</p> : null}

        {roadmap?.consult ? (
          <div className="rounded-lg bg-beige p-8 text-center">
            <h2 className="text-xl font-bold text-kmr">맞춤 설계 상담 필요</h2>
            <p className="mt-3 text-sm leading-relaxed">
              선택하신 조건에 꼭 맞는 기성 과정이 없습니다.
              <br />
              담당자가 귀사 상황에 맞춰 과정을 직접 설계해 드릴게요. 연락처를 남겨 주세요.
            </p>
            <Link href="/request" className={buttonClass("primary", "lg", "mt-6")}>
              맞춤 설계 상담 요청하기
            </Link>
          </div>
        ) : null}

        {roadmap && !roadmap.consult ? (
          <>
            <RoadmapView roadmap={roadmap} />
            <div className="mt-12 rounded-lg border border-kmr/20 bg-beige/60 p-6 md:flex md:items-center md:justify-between">
              <div>
                <h2 className="text-lg font-bold">이 로드맵으로 제안서와 견적서를 받아보세요</h2>
                <p className="mt-1 text-sm text-sub">
                  기업 메일 인증 후 요청하시면 담당자가 검토해 <b>로드맵 제안서와 견적서</b>를 메일로 보내드립니다.
                </p>
              </div>
              <Link href="/request" className={buttonClass("primary", "lg", "mt-4 md:mt-0")}>
                맞춤 견적서 기업 메일로 받기
              </Link>
            </div>
          </>
        ) : null}
      </main>
    </>
  );
}
