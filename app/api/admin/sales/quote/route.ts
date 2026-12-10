import { z } from "zod";
import { adjustmentsSchema } from "@/lib/admin-schemas";
import { fail, handle, json, readBody } from "@/lib/http";
import { computeBudget, defaultBudgetInputs, draftFromSelections } from "@/lib/quotes";
import { selectionsSchema } from "@/lib/schemas";
import { requireSession } from "@/lib/session";
import type { Quote } from "@/lib/types";

const schema = z.object({ selections: selectionsSchema, adjustments: adjustmentsSchema.default({ sessions: {}, discount: 0, factor_override: null, note: "" }), includeCost: z.boolean().default(false) });

// 영업 모드: 로그인한 직원에게만 로드맵 + 견적 금액 (+ 요청 시 원가·마진)
export async function POST(req: Request) {
  return handle(async () => {
    await requireSession();
    const parsed = schema.safeParse(await readBody(req));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요");
    const { selections, adjustments, includeCost } = parsed.data;
    const { roadmap, calc } = await draftFromSelections(selections, adjustments);
    let budget = null;
    if (includeCost && !calc.totals.negotiation) {
      const q = { items: calc.items.filter((i) => i.sessions > 0), headcount: selections.headcount, format: selections.format, totals: calc.totals } as Quote;
      budget = await computeBudget(q, await defaultBudgetInputs(q));
    }
    return json({ roadmap, items: calc.items, totals: calc.totals, budget });
  });
}
