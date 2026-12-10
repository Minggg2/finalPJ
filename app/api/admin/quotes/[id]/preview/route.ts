import { adjustmentsSchema } from "@/lib/admin-schemas";
import { fail, handle, json, readBody } from "@/lib/http";
import { recalcQuote } from "@/lib/quotes";
import { getQuote } from "@/lib/repo";
import { requireSession } from "@/lib/session";

// 조정값 반영 재계산 (저장하지 않음)
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const q = await getQuote((await params).id);
    if (!q) return fail("견적을 찾을 수 없습니다", 404);
    const adj = adjustmentsSchema.safeParse((await readBody<{ adjustments?: unknown }>(req))?.adjustments ?? {});
    if (!adj.success) return fail("조정값을 확인해 주세요");
    return json(await recalcQuote(q, adj.data));
  });
}
