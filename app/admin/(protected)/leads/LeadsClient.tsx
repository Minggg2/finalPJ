"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Alert, Badge, Button, Card, Field, Input, Select, Textarea, cn } from "@/components/ui";
import { ymd, ymdhm } from "@/lib/format";
import { LEAD_STATUSES, type Lead, type LeadStatus, type Option, type QuoteStatus } from "@/lib/types";

type QuoteState = Record<string, { id: string; status: QuoteStatus; doc_no: string } | null>;

export const STATUS_TONE: Record<string, "gray" | "red" | "beige" | "green" | "amber" | "blue"> = {
  신규: "red",
  견적발송: "blue",
  상담: "amber",
  수주: "green",
  실주: "gray",
  보류: "gray",
  초안: "amber",
  승인: "blue",
  발송: "green",
  반려: "gray",
};

const FORMAT_LABEL: Record<string, string> = { onsite: "기업방문", public: "공개", online: "온라인" };

export function LeadsClient({ leads, quoteState, options }: { leads: Lead[]; quoteState: QuoteState; options: Option[] }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [domain, setDomain] = useState("");
  const [selected, setSelected] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return leads.filter(
      (l) =>
        (!status || l.status === status) &&
        (!domain || l.domain_type === domain) &&
        (!kw || [l.company, l.name, l.email, l.dept, l.interest_topics, l.assignee].some((v) => v.toLowerCase().includes(kw))),
    );
  }, [leads, q, status, domain]);

  const counts = useMemo(() => Object.fromEntries(LEAD_STATUSES.map((s) => [s, leads.filter((l) => l.status === s).length])), [leads]);
  const current = leads.find((l) => l.lead_id === selected) ?? null;

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">리드 대시보드</h1>
          <p className="text-sm text-sub">견적 요청으로 들어온 고객 목록 (최신순)</p>
        </div>
        <div className="flex flex-wrap gap-2 text-xs">
          {LEAD_STATUSES.map((s) => (
            <button key={s} onClick={() => setStatus(status === s ? "" : s)} className={cn("rounded-full border px-3 py-1", status === s ? "border-kmr bg-kmr text-white" : "border-gray-200 bg-white")}>
              {s} {counts[s]}
            </button>
          ))}
        </div>
      </div>

      <Card className="mb-4 flex flex-wrap gap-2 p-3">
        <Input placeholder="회사명·담당자·이메일·주제 검색" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-xs" aria-label="검색" />
        <Select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="상태 필터">
          <option value="">전체 상태</option>
          {LEAD_STATUSES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </Select>
        <Select value={domain} onChange={(e) => setDomain(e.target.value)} aria-label="도메인 필터">
          <option value="">전체 도메인</option>
          <option>기업</option>
          <option>무료</option>
          <option>차단</option>
        </Select>
        <span className="ml-auto self-center text-sm text-sub">{filtered.length}건</span>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-section text-left text-xs text-sub">
              <tr>
                <th className="px-3 py-2">접수일시</th>
                <th className="px-3 py-2">회사 / 담당자</th>
                <th className="px-3 py-2">관심 주제</th>
                <th className="px-3 py-2">상태</th>
                <th className="px-3 py-2">견적</th>
                <th className="px-3 py-2">담당 직원</th>
                <th className="px-3 py-2">다음 연락</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-12 text-center text-sub">
                    리드가 없습니다.
                  </td>
                </tr>
              ) : null}
              {filtered.map((l) => {
                const qs = quoteState[l.lead_id];
                return (
                  <tr
                    key={l.lead_id}
                    onClick={() => setSelected(l.lead_id)}
                    className={cn("cursor-pointer border-t border-gray-100 hover:bg-beige/40", selected === l.lead_id && "bg-beige/60")}
                  >
                    <td className="px-3 py-2 whitespace-nowrap text-sub">{ymdhm(l.created_at)}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold">{l.company}</div>
                      <div className="text-xs text-sub">
                        {l.name} · {l.email}
                      </div>
                      {l.needs_check ? (
                        <Badge tone="amber" className="mt-1">
                          담당자 확인 필요 ({l.domain_type})
                        </Badge>
                      ) : null}
                    </td>
                    <td className="max-w-[220px] truncate px-3 py-2 text-xs">{l.interest_topics}</td>
                    <td className="px-3 py-2">
                      <Badge tone={STATUS_TONE[l.status]}>{l.status}</Badge>
                    </td>
                    <td className="px-3 py-2">{qs ? <Badge tone={STATUS_TONE[qs.status]}>{qs.status}</Badge> : <span className="text-xs text-sub">-</span>}</td>
                    <td className="px-3 py-2 text-xs">{l.assignee || <span className="text-sub">미지정</span>}</td>
                    <td className="px-3 py-2 text-xs whitespace-nowrap">{l.next_contact ? ymd(l.next_contact) : "-"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>

        {current ? (
          <LeadDetail key={current.lead_id} lead={current} quote={quoteState[current.lead_id]} options={options} />
        ) : (
          <Card className="hidden p-6 text-sm text-sub lg:block">목록에서 리드를 선택하면 상세 정보와 상태·메모를 편집할 수 있습니다.</Card>
        )}
      </div>
    </div>
  );
}

function LeadDetail({ lead, quote, options }: { lead: Lead; quote: QuoteState[string]; options: Option[] }) {
  const router = useRouter();
  const [form, setForm] = useState({ status: lead.status, assignee: lead.assignee, memo: lead.memo, next_contact: lead.next_contact });
  const [msg, setMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const label = (g: Option["group"], c: string) => options.find((o) => o.group === g && o.code === c)?.label ?? c;
  const s = lead.selections;

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await fetch(`/api/admin/leads/${lead.lead_id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setBusy(false);
    if (!r.ok) return setMsg({ tone: "error", text: (await r.json()).error });
    setMsg({ tone: "ok", text: "저장했습니다" });
    router.refresh();
  }

  return (
    <Card className="h-fit space-y-4 p-5 lg:sticky lg:top-4">
      <div>
        <p className="text-xs text-sub">{lead.proposal_no}</p>
        <h2 className="text-lg font-bold">{lead.company}</h2>
        <p className="text-sm">
          {lead.dept ? `${lead.dept} · ` : ""}
          {lead.name}
        </p>
        <p className="text-sm text-sub">
          {lead.email} · {lead.phone}
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          <Badge tone={lead.domain_type === "기업" ? "green" : "amber"}>{lead.domain_type} 메일</Badge>
          {lead.email_verified ? <Badge tone="blue">이메일 인증</Badge> : null}
          <Badge>동의 {ymdhm(lead.consent_at)}</Badge>
        </div>
      </div>

      {lead.needs_check ? <Alert tone="warn">무료 메일·차단 도메인 요청입니다. 견적 발송 전 전화 등으로 고객을 확인하세요.</Alert> : null}

      <dl className="grid grid-cols-[4.5rem_1fr] gap-y-1 rounded-md bg-section p-3 text-xs">
        <dt className="text-sub">산업군</dt>
        <dd>{label("industry", s.industry)}</dd>
        <dt className="text-sub">목적</dt>
        <dd>{s.purposes.map((c) => label("purpose", c)).join(", ")}</dd>
        <dt className="text-sub">주제</dt>
        <dd>{lead.interest_topics}</dd>
        <dt className="text-sub">대상</dt>
        <dd>{s.targets.map((c) => label("target", c)).join(", ")}</dd>
        <dt className="text-sub">인원·형태</dt>
        <dd>
          {s.headcount}명 · {FORMAT_LABEL[s.format]}
        </dd>
        <dt className="text-sub">시기</dt>
        <dd>{label("period", s.period)}</dd>
      </dl>

      {quote ? (
        <Link href={`/admin/quotes?id=${quote.id}`} className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2 text-sm hover:border-kmr">
          <span>
            견적 {quote.doc_no} <Badge tone={STATUS_TONE[quote.status]}>{quote.status}</Badge>
          </span>
          <span className="text-kmr">승인함 열기 →</span>
        </Link>
      ) : null}

      <div className="grid grid-cols-2 gap-3">
        <Field label="상태">
          <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as LeadStatus })} className="w-full">
            {LEAD_STATUSES.map((st) => (
              <option key={st}>{st}</option>
            ))}
          </Select>
        </Field>
        <Field label="담당 직원">
          <Input value={form.assignee} onChange={(e) => setForm({ ...form, assignee: e.target.value })} />
        </Field>
        <Field label="다음 연락일" className="col-span-2">
          <Input type="date" value={form.next_contact} onChange={(e) => setForm({ ...form, next_contact: e.target.value })} />
        </Field>
        <Field label="메모" className="col-span-2">
          <Textarea rows={4} value={form.memo} onChange={(e) => setForm({ ...form, memo: e.target.value })} />
        </Field>
      </div>
      {msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}
      <Button onClick={save} disabled={busy} className="w-full">
        저장
      </Button>
    </Card>
  );
}
