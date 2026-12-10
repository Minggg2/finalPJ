"use client";

import { useEffect, useMemo, useState } from "react";
import { RoadmapView } from "@/components/RoadmapView";
import { Wizard } from "@/components/Wizard";
import { Alert, Button, Card, Field, Input, cn } from "@/components/ui";
import { num, won } from "@/lib/format";
import type { BudgetLine, Option, QuoteLine, QuoteTotals, Roadmap, Selections } from "@/lib/types";

type Result = {
  roadmap: Roadmap;
  items: QuoteLine[];
  totals: QuoteTotals;
  budget: { items: BudgetLine[]; cost_total: number; margin: number; margin_rate: number } | null;
};

export function SalesClient({ options }: { options: Option[] }) {
  const [selections, setSelections] = useState<Selections | null>(null);
  const [sessions, setSessions] = useState<Record<string, number>>({});
  const [discount, setDiscount] = useState(0);
  const [factor, setFactor] = useState("");
  const [showCost, setShowCost] = useState(false); // 고객 앞 노출 방지: 기본 숨김
  const [company, setCompany] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState("");

  const adjustments = useMemo(() => ({ sessions, discount, factor_override: factor.trim() === "" ? null : Number(factor), note: "" }), [sessions, discount, factor]);

  useEffect(() => {
    if (!selections) return;
    const t = setTimeout(async () => {
      const r = await fetch("/api/admin/sales/quote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selections, adjustments, includeCost: showCost }),
      });
      const data = await r.json();
      if (!r.ok) return setError(data.error);
      setError("");
      setResult(data);
    }, 200);
    return () => clearTimeout(t);
  }, [selections, adjustments, showCost]);

  async function pdf() {
    setError("");
    const r = await fetch("/api/admin/sales/pdf", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ selections, adjustments, company }),
    });
    if (!r.ok) return setError((await r.json()).error);
    window.open(URL.createObjectURL(await r.blob()), "_blank");
  }

  if (!selections) {
    return (
      <Card className="p-6 md:p-10">
        <h1 className="mb-1 text-xl font-bold">영업 모드</h1>
        <p className="mb-8 text-sm text-sub">고객 미팅 현장에서 조건을 함께 고르고, 로드맵과 견적 금액을 바로 보여줍니다.</p>
        <Wizard options={options} onComplete={setSelections} submitLabel="로드맵·견적 보기" />
      </Card>
    );
  }

  const t = result?.totals;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">영업 모드 · 현장 견적</h1>
        <div className="flex items-center gap-3">
          <label className="flex cursor-pointer items-center gap-2 rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm">
            <input type="checkbox" className="accent-kmr" checked={showCost} onChange={(e) => setShowCost(e.target.checked)} />
            원가·마진 보기
          </label>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setSelections(null);
              setResult(null);
              setSessions({});
            }}
          >
            조건 다시 선택
          </Button>
        </div>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {result?.roadmap.consult ? <Alert tone="warn">일치하는 과정이 없습니다. 맞춤 설계 상담으로 진행하세요.</Alert> : null}

      {result && !result.roadmap.consult ? (
        <div className="grid gap-4 xl:grid-cols-[1fr_420px]">
          <Card className="p-5">
            <RoadmapView roadmap={result.roadmap} />
          </Card>
          <Card className="h-fit space-y-4 p-5">
            <h2 className="font-bold">견적</h2>
            <table className="w-full text-sm">
              <tbody>
                {result.items.map((i) => (
                  <tr key={i.course_id} className="border-b border-gray-100">
                    <td className="py-2 pr-2">{i.name}</td>
                    <td className="w-16 py-2">
                      <Input
                        type="number"
                        min={0}
                        aria-label={`${i.name} 차수`}
                        className="h-8 text-right"
                        value={sessions[i.course_id] ?? i.sessions}
                        onChange={(e) => setSessions({ ...sessions, [i.course_id]: Math.max(0, Math.floor(Number(e.target.value)) || 0) })}
                      />
                    </td>
                    <td className="py-2 pl-2 text-right whitespace-nowrap">{i.sessions === 0 ? "제외" : i.amount === null ? "협의" : num(i.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="text-xs text-sub">숫자 칸은 차수입니다. 0이면 견적에서 제외됩니다.</p>
            <div className="grid grid-cols-2 gap-3">
              <Field label="할인(원)">
                <Input type="number" min={0} step={10000} value={discount} onChange={(e) => setDiscount(Math.max(0, Math.floor(Number(e.target.value)) || 0))} />
              </Field>
              <Field label="적용 계수" hint={t?.negotiation && !factor ? "별도 협의 구간: 입력 필요" : undefined}>
                <Input type="number" step="0.01" value={factor} onChange={(e) => setFactor(e.target.value)} placeholder="자동" />
              </Field>
            </div>
            {t ? (
              <dl className="space-y-1 rounded-md bg-section p-4 text-sm">
                <Line label="교육비" value={won(t.education_fee)} />
                <Line label="교재비" value={won(t.material_fee)} />
                {t.discount ? <Line label="할인" value={`-${won(t.discount)}`} /> : null}
                <Line label="공급가액 (부가세 별도)" value={won(t.supply)} bold />
                <Line label="부가세" value={won(t.vat)} />
                <Line label="합계 (부가세 포함)" value={won(t.total)} big />
              </dl>
            ) : null}

            {showCost && result.budget ? (
              <div className="rounded-md border border-dashed border-gray-300 p-4 text-sm" data-testid="cost-panel">
                <p className="mb-2 text-xs font-semibold text-kmr">내부용 · 고객 노출 주의</p>
                {result.budget.items.map((l) => (
                  <Line key={l.key} label={l.label} value={won(l.amount)} />
                ))}
                <Line label="원가 합계" value={won(result.budget.cost_total)} bold />
                <Line label="마진" value={`${won(result.budget.margin)} (${result.budget.margin_rate.toFixed(1)}%)`} bold />
                <p className="mt-2 text-xs text-sub">출강 지역(수도권)·강사 등급은 기본값 기준입니다. 정확한 원가는 내부 예산서에서 계산하세요.</p>
              </div>
            ) : null}

            <div className="space-y-2 border-t border-gray-100 pt-4">
              <Field label="고객사명 (견적서 수신처)">
                <Input value={company} onChange={(e) => setCompany(e.target.value)} />
              </Field>
              <Button onClick={pdf} disabled={!company.trim() || t?.negotiation} className="w-full">
                견적서 PDF 보기
              </Button>
            </div>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function Line({ label, value, bold, big }: { label: string; value: string; bold?: boolean; big?: boolean }) {
  return (
    <div className={cn("flex justify-between gap-2", bold && "font-semibold", big && "border-t border-gray-300 pt-2 text-base font-bold text-kmr")}>
      <dt>{label}</dt>
      <dd className="whitespace-nowrap">{value}</dd>
    </div>
  );
}
