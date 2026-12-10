import { z } from "zod";
import { adjustmentsSchema } from "@/lib/admin-schemas";
import { addDays, ymd } from "@/lib/format";
import { fail, handle, readBody } from "@/lib/http";
import { getPriceRules } from "@/lib/master";
import { draftFromSelections } from "@/lib/quotes";
import { selectionsSchema } from "@/lib/schemas";
import { requireSession } from "@/lib/session";
import type { Quote } from "@/lib/types";
import { pdfResponse, renderQuotePdf } from "@/pdf/render";

const schema = z.object({
  selections: selectionsSchema,
  adjustments: adjustmentsSchema,
  company: z.string().trim().min(1, "고객사명을 입력해 주세요").max(100),
  name: z.string().trim().max(50).default(""),
});

// 영업 모드 현장 견적서 PDF (저장·발송하지 않음)
export async function POST(req: Request) {
  return handle(async () => {
    await requireSession();
    const parsed = schema.safeParse(await readBody(req));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요");
    const { selections, adjustments, company, name } = parsed.data;
    const { roadmap, calc } = await draftFromSelections(selections, adjustments);
    if (calc.totals.negotiation) return fail("별도 협의 구간입니다. 적용 계수를 입력해 주세요");
    const now = new Date();
    const rules = await getPriceRules();
    const quote: Quote = {
      quote_id: "sales",
      doc_no: `S-${ymd(now, "")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}`,
      lead_id: "",
      version: 1,
      status: "초안",
      created_at: now.toISOString(),
      headcount: selections.headcount,
      format: selections.format,
      roadmap,
      items: calc.items.filter((i) => i.sessions > 0),
      adjustments: { discount: adjustments.discount, factor_override: adjustments.factor_override, note: adjustments.note },
      totals: calc.totals,
      total: calc.totals.total,
      valid_until: ymd(addDays(now, rules.validityDays)),
      approver: "",
      sent_at: now.toISOString(),
      reject_reason: "",
    proposal: { courses: {} },
    };
    return pdfResponse(await renderQuotePdf({ company, name, dept: "" }, quote), `KMR_현장견적서_${company}.pdf`, true);
  });
}
