import { z } from "zod";
import { proposalSchema } from "@/lib/admin-schemas";
import { fail, handle, json, readBody } from "@/lib/http";
import { saveProposal } from "@/lib/quotes";
import { requireSession } from "@/lib/session";

const schema = z.object({ proposal: proposalSchema });

// 초안에 제안서 수정 내용 임시 저장
export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const parsed = schema.safeParse(await readBody(req));
    if (!parsed.success) return fail("제안서 내용을 확인해 주세요");
    await saveProposal((await params).id, parsed.data.proposal);
    return json({ ok: true });
  });
}
