import { adjustmentsSchema } from "@/lib/admin-schemas";
import { addDays, ymd } from "@/lib/format";
import { fail, handle, readBody } from "@/lib/http";
import { getPriceRules } from "@/lib/master";
import { recalcQuote } from "@/lib/quotes";
import { getLead, getQuote } from "@/lib/repo";
import { requireSession } from "@/lib/session";
import { pdfResponse, renderQuotePdf } from "@/pdf/render";

// 발송된 견적서 PDF 다시 보기
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const q = await getQuote((await params).id);
    if (!q || q.status !== "발송") return fail("발송된 견적서만 볼 수 있습니다", 404);
    const lead = await getLead(q.lead_id);
    if (!lead) return fail("리드를 찾을 수 없습니다", 404);
    return pdfResponse(await renderQuotePdf(lead, q), `KMR_견적서_${q.doc_no}.pdf`, true);
  });
}

// 초안 + 조정값으로 견적서 미리보기 (발송·저장하지 않음)
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const q = await getQuote((await params).id);
    if (!q) return fail("견적을 찾을 수 없습니다", 404);
    const lead = await getLead(q.lead_id);
    if (!lead) return fail("리드를 찾을 수 없습니다", 404);
    const adj = adjustmentsSchema.safeParse((await readBody<{ adjustments?: unknown }>(req))?.adjustments ?? {});
    if (!adj.success) return fail("조정값을 확인해 주세요");
    const calc = await recalcQuote(q, adj.data);
    if (calc.totals.negotiation) return fail("별도 협의 구간입니다. 적용 계수를 입력해 주세요");
    const rules = await getPriceRules();
    const now = new Date();
    const preview = {
      ...q,
      items: calc.items,
      totals: calc.totals,
      adjustments: { discount: adj.data.discount, factor_override: adj.data.factor_override, note: adj.data.note },
      sent_at: now.toISOString(),
      valid_until: ymd(addDays(now, rules.validityDays)),
    };
    return pdfResponse(await renderQuotePdf(lead, preview), `미리보기_${q.doc_no}.pdf`, true);
  });
}
