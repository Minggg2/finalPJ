import { z } from "zod";
import { fail, handle, json, readBody } from "@/lib/http";
import { getLead, updateLead } from "@/lib/repo";
import { requireSession } from "@/lib/session";
import { LEAD_STATUSES } from "@/lib/types";

const schema = z
  .object({
    status: z.enum(LEAD_STATUSES as [string, ...string[]]),
    assignee: z.string().max(30),
    memo: z.string().max(2000),
    next_contact: z.union([z.literal(""), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]),
  })
  .partial();

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const { id } = await params;
    const parsed = schema.safeParse(await readBody(req));
    if (!parsed.success) return fail("입력값을 확인해 주세요");
    if (!(await getLead(id))) return fail("리드를 찾을 수 없습니다", 404);
    await updateLead(id, parsed.data as Record<string, string>);
    return json({ lead: await getLead(id) });
  });
}
