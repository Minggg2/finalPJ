import { sha256 } from "@/lib/auth";
import { classifyEmail } from "@/lib/domain";
import { fail, handle, json, readBody, clientIp } from "@/lib/http";
import { notifyStaff, sendReceipt } from "@/lib/mail";
import { getOptions } from "@/lib/master";
import { draftFromSelections } from "@/lib/quotes";
import { DAY_MS, limits } from "@/lib/ratelimit";
import { createLead, createQuote, listLeads, listQuotes, newId, nextDocNo } from "@/lib/repo";
import { firstError, quoteRequestSchema } from "@/lib/schemas";
import { checkVerification } from "@/lib/verify";
import type { Lead, Quote } from "@/lib/types";

/**
 * 견적 요청 (공개, 쓰기 전용 — F-03·F-04·F-10)
 * 리드 저장 → 서버에서 견적 초안 계산·저장 → 담당자 알림·고객 접수 확인 메일.
 * 응답에는 금액이 없다: 리드 ID 와 로드맵 PDF 다운로드 토큰만 돌려준다.
 */
export async function POST(req: Request) {
  return handle(async () => {
    const body = await readBody<Record<string, unknown>>(req);
    if (!body) return fail("잘못된 요청입니다");
    if (typeof body.website === "string" && body.website.trim() !== "") {
      return fail("요청을 처리할 수 없습니다"); // 허니팟
    }
    const parsed = quoteRequestSchema.safeParse(body);
    if (!parsed.success) return fail(firstError(parsed.error));
    const input = parsed.data;

    if (!(await checkVerification(input.email, input.verifyToken, input.code))) {
      return fail("이메일 인증이 만료되었거나 올바르지 않습니다. 인증코드를 다시 받아 주세요.");
    }

    // 동일 이메일·IP 하루 요청 횟수 제한 (T-13)
    const ipHash = await sha256(clientIp(req));
    const since = Date.now() - DAY_MS;
    const allLeads = await listLeads();
    const recent = allLeads.filter((l) => new Date(l.created_at).getTime() > since);
    const L = limits();
    if (recent.filter((l) => l.email === input.email).length >= L.requestsPerEmail || recent.filter((l) => l.ip_hash === ipHash).length >= L.requestsPerIp) {
      return fail("오늘 요청 가능한 횟수를 초과했습니다. 추가 요청은 담당자에게 직접 문의해 주세요.", 429);
    }

    const [domainType, options, { roadmap, calc }] = await Promise.all([
      classifyEmail(input.email),
      getOptions(),
      draftFromSelections(input.selections),
    ]);
    const now = new Date();
    const topicLabels = [...input.selections.topics, ...input.selections.subtopics]
      .map((c) => options.find((o) => (o.group === "topic" || o.group === "subtopic") && o.code === c)?.label ?? c)
      .join(", ");

    const lead: Lead = {
      lead_id: newId("l"),
      created_at: now.toISOString(),
      proposal_no: nextDocNo("P", allLeads.map((l) => l.proposal_no), now),
      company: input.company,
      name: input.name,
      dept: input.dept,
      email: input.email,
      phone: input.phone,
      consent: true,
      consent_at: now.toISOString(),
      email_verified: true,
      domain_type: domainType,
      needs_check: domainType !== "기업",
      selections: input.selections,
      interest_topics: topicLabels,
      status: "신규",
      assignee: "",
      memo: "",
      next_contact: "",
      ip_hash: ipHash,
    };

    try {
      await createLead(lead);
    } catch (e) {
      console.error("리드 저장 실패", e, JSON.stringify({ ...lead, ip_hash: undefined }));
      return fail("저장소 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.", 503);
    }

    const quotes = await listQuotes();
    const quote: Quote = {
      quote_id: newId("q"),
      doc_no: nextDocNo("Q", quotes.map((q) => q.doc_no), now),
      lead_id: lead.lead_id,
      version: 1,
      status: "초안",
      created_at: now.toISOString(),
      headcount: input.selections.headcount,
      format: input.selections.format,
      roadmap,
      items: calc.items,
      adjustments: { discount: 0, factor_override: null, note: "" },
      totals: calc.totals,
      total: calc.totals.total,
      valid_until: "",
      approver: "",
      sent_at: "",
      reject_reason: "",
      proposal: { courses: {} },
    };
    try {
      await createQuote(quote);
    } catch (e) {
      // 리드는 이미 저장됨 — 초안은 관리자 화면에서 다시 만들 수 있으므로 고객 흐름은 계속 진행
      console.error("견적 초안 저장 실패", e);
    }

    // 승인 전에는 고객에게 접수 확인 메일만 (T-12)
    await Promise.allSettled([sendReceipt(lead), notifyStaff(lead, quote)]).then((rs) =>
      rs.forEach((r) => r.status === "rejected" && console.error("메일 발송 실패", r.reason)),
    );

    // 제안서·견적서는 담당자 승인 후 인증된 기업 메일로만 발송 (승인 후 발송 흐름)
    return json({ proposalNo: lead.proposal_no });
  });
}
