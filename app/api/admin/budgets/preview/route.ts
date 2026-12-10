import { z } from "zod";
import { budgetInputsSchema } from "@/lib/admin-schemas";
import { fail, handle, json, readBody } from "@/lib/http";
import { computeBudget } from "@/lib/quotes";
import { getQuote } from "@/lib/repo";
import { requireSession } from "@/lib/session";

export async function POST(req: Request) {
  return handle(async () => {
    await requireSession();
    const parsed = z.object({ quoteId: z.string(), inputs: budgetInputsSchema }).safeParse(await readBody(req));
    if (!parsed.success) return fail("입력값을 확인해 주세요");
    const q = await getQuote(parsed.data.quoteId);
    if (!q) return fail("견적을 찾을 수 없습니다", 404);
    return json(await computeBudget(q, parsed.data.inputs));
  });
}
