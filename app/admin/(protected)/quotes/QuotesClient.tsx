"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Field, Input, Textarea, buttonClass, cn } from "@/components/ui";
import { num, won, ymd, ymdhm } from "@/lib/format";
import type { Lead, Quote, QuoteLine, QuoteTotals } from "@/lib/types";
import { STATUS_TONE } from "../leads/LeadsClient";
import { ProposalEditor, initialTexts, textsToEdits, type ProposalTexts } from "./ProposalEditor";

const TABS = ["초안", "발송", "반려", "전체"] as const;

export function QuotesClient({ quotes, leads, initialId }: { quotes: Quote[]; leads: Record<string, Lead>; initialId: string | null }) {
  const [tab, setTab] = useState<(typeof TABS)[number]>(() => {
    const q = quotes.find((x) => x.quote_id === initialId);
    return q && q.status !== "승인" ? (q.status as (typeof TABS)[number]) : "초안";
  });
  const [selected, setSelected] = useState<string | null>(initialId);
  const [flash, setFlash] = useState("");

  function select(id: string) {
    setFlash("");
    setSelected(id);
  }

  // '승인' 행은 발송본(새 버전)이 따로 있으므로 목록에서는 원본 보존용으로만 둔다
  const list = useMemo(() => quotes.filter((q) => (tab === "전체" ? true : q.status === tab)), [quotes, tab]);
  const current = quotes.find((q) => q.quote_id === selected) ?? null;
  const pending = quotes.filter((q) => q.status === "초안").length;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">견적 승인함</h1>
          <p className="text-sm text-sub">서버가 자동 계산한 견적 초안을 확인·조정한 뒤 1클릭으로 승인·발송합니다.</p>
        </div>
        <div className="flex gap-1">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={cn("rounded-md px-3 py-1.5 text-sm", tab === t ? "bg-ink text-white" : "bg-white text-sub hover:text-ink")}
            >
              {t}
              {t === "초안" && pending ? <span className="ml-1 rounded-full bg-kmr px-1.5 text-xs text-white">{pending}</span> : null}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
        <Card className="max-h-[75vh] overflow-y-auto">
          {list.length === 0 ? <p className="p-6 text-center text-sm text-sub">해당하는 견적이 없습니다.</p> : null}
          {list.map((q) => {
            const l = leads[q.lead_id];
            return (
              <button
                key={q.quote_id}
                onClick={() => select(q.quote_id)}
                className={cn("block w-full border-b border-gray-100 px-4 py-3 text-left hover:bg-beige/40", selected === q.quote_id && "bg-beige/60")}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{l?.company ?? "(리드 없음)"}</span>
                  <Badge tone={STATUS_TONE[q.status]}>{q.status}</Badge>
                </div>
                <div className="mt-0.5 flex items-center justify-between text-xs text-sub">
                  <span>
                    {q.doc_no} · v{q.version} · {ymdhm(q.created_at)}
                  </span>
                  <span>{q.totals.negotiation ? "별도 협의" : won(q.total)}</span>
                </div>
                {l?.needs_check ? (
                  <Badge tone="amber" className="mt-1">
                    담당자 확인 필요
                  </Badge>
                ) : null}
              </button>
            );
          })}
        </Card>

        <div className="space-y-3">
          {flash ? <Alert tone="ok">{flash}</Alert> : null}
          {current ? (
            <QuoteDetail
              key={current.quote_id}
              quote={current}
              lead={leads[current.lead_id]}
              history={quotes.filter((q) => q.doc_no === current.doc_no)}
              onSelect={select}
              onDone={(id, message, nextTab) => {
                setSelected(id);
                setFlash(message);
                setTab(nextTab);
              }}
            />
          ) : selected ? (
            <Card className="p-8 text-sm text-sub">불러오는 중…</Card>
          ) : (
            <Card className="p-8 text-sm text-sub">왼쪽 목록에서 견적을 선택하세요.</Card>
          )}
        </div>
      </div>
    </div>
  );
}

function QuoteDetail({
  quote,
  lead,
  history,
  onSelect,
  onDone,
}: {
  quote: Quote;
  lead?: Lead;
  history: Quote[];
  onSelect: (id: string) => void;
  onDone: (id: string, message: string, tab: (typeof TABS)[number]) => void;
}) {
  const router = useRouter();
  const editable = quote.status === "초안";
  const [sessions, setSessions] = useState<Record<string, number>>(Object.fromEntries(quote.items.map((i) => [i.course_id, i.sessions])));
  const [discount, setDiscount] = useState(quote.adjustments.discount);
  const [factor, setFactor] = useState<string>(quote.adjustments.factor_override?.toString() ?? "");
  const [note, setNote] = useState(quote.adjustments.note);
  const [confirmed, setConfirmed] = useState(false);
  const [calc, setCalc] = useState<{ items: QuoteLine[]; totals: QuoteTotals }>({ items: quote.items, totals: quote.totals });
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [texts, setTexts] = useState<ProposalTexts>(() => initialTexts(quote));
  const proposal = useMemo(() => textsToEdits(quote, texts), [quote, texts]);
  const [savedProposal, setSavedProposal] = useState(() => JSON.stringify(textsToEdits(quote, initialTexts(quote))));
  const dirty = editable && JSON.stringify(proposal) !== savedProposal;

  const adjustments = useMemo(
    () => ({ sessions, discount, factor_override: factor.trim() === "" ? null : Number(factor), note }),
    [sessions, discount, factor, note],
  );

  // 조정값이 바뀌면 서버에서 다시 계산 (계산 로직은 서버에만 있음)
  useEffect(() => {
    if (!editable) return;
    const t = setTimeout(async () => {
      const r = await fetch(`/api/admin/quotes/${quote.quote_id}/preview`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ adjustments }),
      });
      if (r.ok) setCalc(await r.json());
    }, 250);
    return () => clearTimeout(t);
  }, [adjustments, editable, quote.quote_id]);

  async function previewPdf() {
    setMsg(null);
    const r = await fetch(`/api/admin/quotes/${quote.quote_id}/pdf`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adjustments }),
    });
    if (!r.ok) return setMsg({ tone: "error", text: (await r.json()).error });
    window.open(URL.createObjectURL(await r.blob()), "_blank");
  }

  async function proposalFile(format: "pdf" | "pptx") {
    setMsg(null);
    setBusy(true);
    const r = editable
      ? await fetch(`/api/admin/quotes/${quote.quote_id}/proposal`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adjustments, proposal, format }),
        })
      : await fetch(`/api/admin/quotes/${quote.quote_id}/proposal?format=${format}`);
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: (await r.json()).error });
    const url = URL.createObjectURL(await r.blob());
    if (format === "pdf") return void window.open(url, "_blank");
    const a = document.createElement("a");
    a.href = url;
    a.download = decodeURIComponent(r.headers.get("Content-Disposition")?.split("''")[1] ?? "제안서.pptx");
    a.click();
  }

  async function saveDraft() {
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/admin/quotes/${quote.quote_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ proposal }),
    });
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: (await r.json()).error });
    setSavedProposal(JSON.stringify(proposal));
    setMsg({ tone: "ok", text: "제안서 수정 내용을 저장했습니다." });
  }

  async function approve() {
    if (!lead) return;
    if (!window.confirm(`${lead.company}(${lead.email})로 제안서와 견적서를 발송합니다. 계속할까요?`)) return;
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/admin/quotes/${quote.quote_id}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ adjustments, proposal, confirmed }),
    });
    const data = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: data.error });
    onDone(data.quote.quote_id, `제안서와 견적서를 ${lead.email}로 발송했습니다.`, "발송");
    router.refresh();
  }

  async function reject() {
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/admin/quotes/${quote.quote_id}/reject`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ reason: rejectReason }),
    });
    const data = await r.json();
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: data.error });
    setShowReject(false);
    onDone(quote.quote_id, "견적을 반려했습니다.", "반려");
    router.refresh();
  }

  const t = calc.totals;

  return (
    <Card className="space-y-5 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs text-sub">
            {quote.doc_no} · v{quote.version} · {ymdhm(quote.created_at)}
          </p>
          <h2 className="text-lg font-bold">{lead?.company}</h2>
          <p className="text-sm text-sub">
            {lead?.name} · {lead?.email} · {lead?.phone}
          </p>
        </div>
        <Badge tone={STATUS_TONE[quote.status]} className="text-sm">
          {quote.status}
        </Badge>
      </div>

      {lead?.needs_check && editable ? (
        <Alert tone="warn">
          <p className="font-semibold">담당자 확인 필요 — {lead.domain_type} 메일</p>
          <p className="mt-1">무료 메일·차단 도메인 요청은 자동 발송하지 않습니다. 전화 등으로 고객을 확인한 뒤 발송하세요.</p>
          <label className="mt-2 flex items-center gap-2">
            <input type="checkbox" className="accent-kmr" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            고객 확인을 완료했습니다
          </label>
        </Alert>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-y border-gray-200 bg-section text-xs text-sub">
            <tr>
              <th className="px-3 py-2 text-left">과정</th>
              <th className="px-3 py-2 text-right">시간</th>
              <th className="px-3 py-2 text-right">시간당 단가</th>
              <th className="px-3 py-2 text-right">차수</th>
              <th className="px-3 py-2 text-right">금액</th>
            </tr>
          </thead>
          <tbody>
            {quote.items.map((i) => {
              const c = calc.items.find((x) => x.course_id === i.course_id);
              return (
                <tr key={i.course_id} className="border-b border-gray-100">
                  <td className="px-3 py-2">{i.name}</td>
                  <td className="px-3 py-2 text-right">{i.hours}h</td>
                  <td className="px-3 py-2 text-right text-sub">{num(i.hourly_rate)}</td>
                  <td className="px-3 py-2 text-right">
                    {editable ? (
                      <Input
                        type="number"
                        min={0}
                        className="ml-auto h-8 w-16 text-right"
                        value={sessions[i.course_id] ?? 0}
                        aria-label={`${i.name} 차수`}
                        onChange={(e) => setSessions({ ...sessions, [i.course_id]: Math.max(0, Math.floor(Number(e.target.value)) || 0) })}
                      />
                    ) : (
                      i.sessions
                    )}
                  </td>
                  <td className="px-3 py-2 text-right font-semibold">{c ? (c.amount === null ? "협의" : num(c.amount)) : <span className="text-sub">제외</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {quote.items.length === 0 ? <p className="py-4 text-center text-sm text-sub">추천 과정이 없는 요청입니다(맞춤 설계 상담). 견적은 별도로 작성해 주세요.</p> : null}
        <p className="mt-1 text-xs text-sub">차수를 0으로 바꾸면 해당 과정을 견적에서 뺍니다. 시간당 단가·계수는 내부 화면에만 표시되며 견적서에는 쓰지 않습니다.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-3">
          <p className="text-sm">
            인원 <b>{quote.headcount}명</b> · 인원 구간 계수{" "}
            <b>{t.negotiation ? <span className="text-kmr">별도 협의</span> : t.factor}</b>
          </p>
          {editable ? (
            <>
              <Field label="적용 계수 (직접 입력)" hint={t.negotiation && !factor ? "31명 이상 등 별도 협의 구간은 계수를 입력해야 승인할 수 있습니다" : "비워두면 인원 구간 계수를 씁니다"}>
                <Input type="number" step="0.01" min="0.1" value={factor} onChange={(e) => setFactor(e.target.value)} className="w-32" />
              </Field>
              <Field label="할인 금액(원, 공급가에서 차감)">
                <Input type="number" min={0} step={10000} value={discount} onChange={(e) => setDiscount(Math.max(0, Math.floor(Number(e.target.value)) || 0))} className="w-40" />
              </Field>
              <Field label="견적서 비고 (고객에게 표시)">
                <Textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            </>
          ) : (
            <>
              {quote.approver ? <p className="text-sm">승인자: {quote.approver}</p> : null}
              {quote.sent_at ? <p className="text-sm">발송일시: {ymdhm(quote.sent_at)}</p> : null}
              {quote.valid_until ? <p className="text-sm">유효기간: {quote.valid_until}</p> : null}
              {quote.reject_reason ? <Alert>반려 사유: {quote.reject_reason}</Alert> : null}
            </>
          )}
        </div>
        <dl className="space-y-1 rounded-md bg-section p-4 text-sm">
          <Row label="교육비" value={won(t.education_fee)} />
          <Row label="교재비" value={won(t.material_fee)} />
          {t.discount ? <Row label="할인" value={`-${won(t.discount)}`} /> : null}
          <Row label="공급가액 (부가세 별도)" value={won(t.supply)} bold />
          <Row label="부가세" value={won(t.vat)} />
          <Row label="합계 (부가세 포함)" value={won(t.total)} bold big />
        </dl>
      </div>

      <section className="space-y-3 border-t border-gray-100 pt-4">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h3 className="font-semibold">로드맵 제안서</h3>
            <p className="text-xs text-sub">
              {editable
                ? "과정별 내용을 고객에 맞게 고친 뒤 승인하면, 수정한 제안서 PDF가 견적서와 함께 발송됩니다. 과정 마스터는 바뀌지 않습니다."
                : "고객에게 발송된 제안서 내용입니다."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => proposalFile("pdf")} disabled={busy}>
              제안서 PDF 미리보기
            </Button>
            <Button variant="outline" size="sm" onClick={() => proposalFile("pptx")} disabled={busy}>
              제안서 PPT 다운로드
            </Button>
            {editable ? (
              <Button variant="dark" size="sm" onClick={saveDraft} disabled={busy || !dirty}>
                {dirty ? "수정 내용 저장" : "저장됨"}
              </Button>
            ) : null}
          </div>
        </div>
        <ProposalEditor quote={quote} texts={texts} onChange={setTexts} editable={editable} included={(id) => (sessions[id] ?? 0) > 0} />
        {editable ? <p className="text-xs text-sub">PPT는 내부 검토·오프라인 수정용입니다. 고객에게는 이 화면의 내용으로 만든 PDF가 발송됩니다.</p> : null}
      </section>

      {msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}

      {editable ? (
        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
          <Button onClick={approve} disabled={busy || t.negotiation || calc.items.length === 0 || (lead?.needs_check && !confirmed)} size="lg">
            승인하고 제안서·견적서 발송
          </Button>
          <Button variant="outline" onClick={previewPdf} disabled={busy || t.negotiation}>
            견적서 PDF 미리보기
          </Button>
          <Button variant="danger" onClick={() => setShowReject(!showReject)} disabled={busy} className="ml-auto">
            반려
          </Button>
        </div>
      ) : null}
      {quote.status === "발송" ? (
        <div className="flex flex-wrap gap-2 border-t border-gray-100 pt-4">
          <a href={`/api/admin/quotes/${quote.quote_id}/pdf`} target="_blank" className={buttonClass("outline")}>
            발송한 견적서 PDF
          </a>
          <Link href={`/admin/budgets?quote=${quote.quote_id}`} className={buttonClass("dark")}>
            내부 예산서 작성
          </Link>
        </div>
      ) : null}
      {showReject ? (
        <div className="space-y-2 rounded-md border border-red-200 p-4">
          <Field label="반려 사유" required>
            <Textarea rows={2} value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} />
          </Field>
          <Button variant="danger" onClick={reject} disabled={busy || !rejectReason.trim()}>
            반려 확정
          </Button>
        </div>
      ) : null}

      {history.length > 1 ? (
        <div className="border-t border-gray-100 pt-4">
          <p className="mb-2 text-xs font-semibold text-sub">버전 이력 (고객 최초 초안과 발송본 모두 보존)</p>
          <ul className="space-y-1 text-xs">
            {history
              .sort((a, b) => a.version - b.version)
              .map((h) => (
                <li key={h.quote_id}>
                  <button onClick={() => onSelect(h.quote_id)} className={cn("hover:underline", h.quote_id === quote.quote_id && "font-bold")}>
                    v{h.version} · {h.status} · {ymd(h.created_at)} · {h.totals.negotiation ? "별도 협의" : won(h.total)}
                  </button>
                </li>
              ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

function Row({ label, value, bold, big }: { label: string; value: string; bold?: boolean; big?: boolean }) {
  return (
    <div className={cn("flex justify-between", bold && "font-semibold", big && "border-t border-gray-300 pt-2 text-base text-kmr")}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
