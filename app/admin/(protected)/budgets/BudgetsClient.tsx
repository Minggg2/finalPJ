"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, Field, Input, Select, buttonClass, cn } from "@/components/ui";
import { num, won, ymdhm } from "@/lib/format";
import type { Budget, BudgetInputs, BudgetLine, Lead, Quote } from "@/lib/types";

type Rule = { code: string; label: string; value: number };
type Calc = { items: BudgetLine[]; cost_total: number; revenue: number; margin: number; margin_rate: number };

export function BudgetsClient({
  quotes,
  leads,
  budgets,
  defaults,
  grades,
  regions,
  initialQuote,
}: {
  quotes: Quote[];
  leads: Record<string, Lead>;
  budgets: Budget[];
  defaults: Record<string, BudgetInputs>;
  grades: Rule[];
  regions: Rule[];
  initialQuote: string | null;
}) {
  const [selected, setSelected] = useState<string | null>(initialQuote ?? quotes[0]?.quote_id ?? null);
  const current = quotes.find((q) => q.quote_id === selected) ?? null;

  return (
    <div>
      <div className="mb-4">
        <h1 className="text-xl font-bold">내부 예산서</h1>
        <p className="text-sm text-sub">발송(확정)된 견적을 기준으로 강사료·여비·교재비·기타 비용을 계산하고 내부 결재용 예(결)산서를 출력합니다.</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <Card className="max-h-[75vh] overflow-y-auto">
          {quotes.length === 0 ? <p className="p-6 text-sm text-sub">발송된 견적이 없습니다. 견적 승인함에서 먼저 승인·발송하세요.</p> : null}
          {quotes.map((q) => {
            const n = budgets.filter((b) => b.quote_id === q.quote_id).length;
            return (
              <button
                key={q.quote_id}
                onClick={() => setSelected(q.quote_id)}
                className={cn("block w-full border-b border-gray-100 px-4 py-3 text-left hover:bg-beige/40", selected === q.quote_id && "bg-beige/60")}
              >
                <div className="flex justify-between gap-2">
                  <span className="font-semibold">{leads[q.lead_id]?.company}</span>
                  {n ? <Badge tone="green">예산서 {n}</Badge> : <Badge tone="amber">미작성</Badge>}
                </div>
                <div className="text-xs text-sub">
                  {q.doc_no} · 공급가 {won(q.totals.supply)}
                </div>
              </button>
            );
          })}
        </Card>
        {current ? (
          <BudgetForm
            key={current.quote_id}
            quote={current}
            lead={leads[current.lead_id]}
            saved={budgets.filter((b) => b.quote_id === current.quote_id)}
            initial={defaults[current.quote_id]}
            grades={grades}
            regions={regions}
          />
        ) : null}
      </div>
    </div>
  );
}

function BudgetForm({
  quote,
  lead,
  saved,
  initial,
  grades,
  regions,
}: {
  quote: Quote;
  lead?: Lead;
  saved: Budget[];
  initial: BudgetInputs;
  grades: Rule[];
  regions: Rule[];
}) {
  const router = useRouter();
  const [inputs, setInputs] = useState<BudgetInputs>(initial);
  const [otherText, setOtherText] = useState("");
  const [calc, setCalc] = useState<Calc | null>(null);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const body = { quoteId: quote.quote_id, inputs: { ...inputs, other_amount: otherText.trim() === "" ? null : Number(otherText) } };
    const t = setTimeout(async () => {
      const r = await fetch("/api/admin/budgets/preview", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (r.ok) setCalc(await r.json());
    }, 200);
    return () => clearTimeout(t);
  }, [inputs, otherText, quote.quote_id]);

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await fetch("/api/admin/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ quoteId: quote.quote_id, inputs: { ...inputs, other_amount: otherText.trim() === "" ? null : Number(otherText) } }),
    });
    const data = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: data.error });
    setMsg({ tone: "ok", text: "예산서를 저장했습니다." });
    window.open(`/api/admin/budgets/${data.budget.budget_id}/pdf`, "_blank");
    router.refresh();
  }

  return (
    <Card className="space-y-5 p-6">
      <div>
        <p className="text-xs text-sub">{quote.doc_no}</p>
        <h2 className="text-lg font-bold">{lead?.company}</h2>
        <p className="text-sm text-sub">
          인원 {quote.headcount}명 · 확정 공급가 {won(quote.totals.supply)} (부가세 별도)
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Field label="출강 지역">
          <Select className="w-full" value={inputs.region} onChange={(e) => setInputs({ ...inputs, region: e.target.value })}>
            {regions.map((r) => (
              <option key={r.code} value={r.code}>
                {r.label} ({num(r.value)}원/일)
              </option>
            ))}
          </Select>
        </Field>
        <Field label="출강 일수">
          <Input type="number" min={0} value={inputs.travel_days} onChange={(e) => setInputs({ ...inputs, travel_days: Math.max(0, Math.floor(Number(e.target.value)) || 0) })} />
        </Field>
        <Field label="기타 운영비(원)" hint="비워두면 기준값 적용">
          <Input type="number" min={0} value={otherText} onChange={(e) => setOtherText(e.target.value)} placeholder="기준값" />
        </Field>
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">과정별 강사 등급</p>
        <div className="space-y-2">
          {quote.items.map((i) => (
            <div key={i.course_id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-section px-3 py-2 text-sm">
              <span>
                {i.name} <span className="text-sub">({i.hours}시간 × {i.sessions}차수)</span>
              </span>
              <Select value={inputs.grades[i.course_id] ?? grades[0]?.code} onChange={(e) => setInputs({ ...inputs, grades: { ...inputs.grades, [i.course_id]: e.target.value } })}>
                {grades.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.label} ({num(g.value)}원/시간)
                  </option>
                ))}
              </Select>
            </div>
          ))}
        </div>
      </div>

      {calc ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-y border-gray-200 bg-section text-xs text-sub">
              <tr>
                <th className="px-3 py-2 text-left">항목</th>
                <th className="px-3 py-2 text-left">산출 근거</th>
                <th className="px-3 py-2 text-right">금액</th>
              </tr>
            </thead>
            <tbody>
              {calc.items.map((l) => (
                <tr key={l.key} className="border-b border-gray-100">
                  <td className="px-3 py-2 whitespace-nowrap">{l.label}</td>
                  <td className="px-3 py-2 text-xs text-sub">{l.basis}</td>
                  <td className="px-3 py-2 text-right">{won(l.amount)}</td>
                </tr>
              ))}
              <tr className="border-b border-gray-200 font-semibold">
                <td className="px-3 py-2">원가 합계</td>
                <td />
                <td className="px-3 py-2 text-right">{won(calc.cost_total)}</td>
              </tr>
            </tbody>
          </table>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <Stat label="매출(공급가)" value={won(calc.revenue)} />
            <Stat label="마진" value={won(calc.margin)} tone={calc.margin < 0 ? "neg" : "pos"} />
            <Stat label="마진율" value={`${calc.margin_rate.toFixed(1)}%`} tone={calc.margin < 0 ? "neg" : "pos"} />
          </div>
        </div>
      ) : null}

      {msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}
      <Button onClick={save} disabled={busy} size="lg">
        저장하고 예(결)산서 PDF 출력
      </Button>

      {saved.length ? (
        <div className="border-t border-gray-100 pt-4">
          <p className="mb-2 text-xs font-semibold text-sub">저장된 예산서</p>
          <ul className="space-y-1 text-sm">
            {saved.map((b) => (
              <li key={b.budget_id} className="flex items-center justify-between gap-2">
                <span>
                  {ymdhm(b.created_at)} · {b.author} · 원가 {won(b.cost_total)} · 마진율 {b.margin_rate.toFixed(1)}%
                </span>
                <a href={`/api/admin/budgets/${b.budget_id}/pdf`} target="_blank" className={buttonClass("outline", "sm")}>
                  PDF
                </a>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: "pos" | "neg" }) {
  return (
    <div className="rounded-md bg-section p-3">
      <p className="text-xs text-sub">{label}</p>
      <p className={cn("mt-1 text-lg font-bold", tone === "neg" && "text-kmr", tone === "pos" && "text-ink")}>{value}</p>
    </div>
  );
}
