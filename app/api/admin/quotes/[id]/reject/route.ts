import { z } from "zod";
import { fail, handle, json, readBody } from "@/lib/http";
import { rejectQuote } from "@/lib/quotes";
import { requireSession } from "@/lib/session";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const session = await requireSession();
    const parsed = z.object({ reason: z.string().max(500) }).safeParse(await readBody(req));
    if (!parsed.success) return fail("반려 사유를 입력해 주세요");
    await rejectQuote((await params).id, parsed.data.reason, session.n);
    return json({ ok: true });
  });
}
