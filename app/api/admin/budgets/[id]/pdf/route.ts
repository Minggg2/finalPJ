import { fail, handle } from "@/lib/http";
import { getBudget, getLead, getQuote } from "@/lib/repo";
import { requireSession } from "@/lib/session";
import { pdfResponse, renderBudgetPdf } from "@/pdf/render";

// 내부 결재용 예(결)산서 PDF
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const b = await getBudget((await params).id);
    if (!b) return fail("예산서를 찾을 수 없습니다", 404);
    const q = await getQuote(b.quote_id);
    const lead = q ? await getLead(q.lead_id) : null;
    if (!q || !lead) return fail("견적·리드를 찾을 수 없습니다", 404);
    return pdfResponse(await renderBudgetPdf(lead, q, b), `KMR_예결산서_${q.doc_no}.pdf`, true);
  });
}
