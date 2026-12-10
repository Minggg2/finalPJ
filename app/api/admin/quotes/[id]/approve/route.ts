import { z } from "zod";
import { adjustmentsSchema, proposalSchema } from "@/lib/admin-schemas";
import { fail, handle, json, readBody } from "@/lib/http";
import { approveAndSend } from "@/lib/quotes";
import { requireSession } from "@/lib/session";
import { renderQuoteMailAttachments } from "@/pdf/render";

const schema = z.object({ adjustments: adjustmentsSchema, proposal: proposalSchema, confirmed: z.boolean().default(false) });

// 1클릭 승인 → 제안서 PDF + 견적서 PDF 를 인증된 기업 이메일로 발송 (F-06, T-12)
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    const session = await requireSession();
    const parsed = schema.safeParse(await readBody(req));
    if (!parsed.success) return fail("조정값을 확인해 주세요");
    const sent = await approveAndSend(
      (await params).id,
      parsed.data.adjustments,
      parsed.data.proposal,
      session.n,
      parsed.data.confirmed,
      renderQuoteMailAttachments,
    );
    return json({ quote: sent });
  });
}
