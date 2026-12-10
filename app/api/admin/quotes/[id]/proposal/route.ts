import { z } from "zod";
import { adjustmentsSchema, proposalSchema } from "@/lib/admin-schemas";
import { fail, handle, readBody } from "@/lib/http";
import { getLead, getQuote } from "@/lib/repo";
import { HttpError } from "@/lib/quotes";
import { requireSession } from "@/lib/session";
import { pdfResponse, proposalFileName, proposalInput, renderRoadmapPdf } from "@/pdf/render";
import { pptxResponse, renderRoadmapPptx } from "@/pdf/pptx";

const formatOf = (v: string | null) => (v === "pptx" ? "pptx" : "pdf");

async function load(id: string) {
  const q = await getQuote(id);
  if (!q) throw new HttpError(404, "견적을 찾을 수 없습니다");
  const lead = await getLead(q.lead_id);
  if (!lead) throw new HttpError(404, "리드를 찾을 수 없습니다");
  return { q, lead };
}

// 저장된 제안서 (발송본이면 고객이 받은 그대로) — ?format=pdf|pptx
export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const r = await load((await params).id);
    const input = proposalInput(r.lead, r.q);
    if (formatOf(new URL(req.url).searchParams.get("format")) === "pptx") {
      return pptxResponse(await renderRoadmapPptx(input), proposalFileName(r.lead, "pptx"));
    }
    return pdfResponse(await renderRoadmapPdf(input), proposalFileName(r.lead, "pdf"), true);
  });
}

const previewSchema = z.object({
  adjustments: adjustmentsSchema.default({ sessions: {}, discount: 0, factor_override: null, note: "" }),
  proposal: proposalSchema,
  format: z.enum(["pdf", "pptx"]).default("pdf"),
});

// 편집 중인 내용(저장 전)으로 미리보기 / PPT 받기
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handle(async () => {
    await requireSession();
    const r = await load((await params).id);
    const parsed = previewSchema.safeParse(await readBody(req));
    if (!parsed.success) return fail("제안서 내용을 확인해 주세요");
    const { adjustments, proposal, format } = parsed.data;
    const input = proposalInput(r.lead, r.q, proposal, adjustments.sessions);
    if (format === "pptx") return pptxResponse(await renderRoadmapPptx(input), proposalFileName(r.lead, "pptx"));
    return pdfResponse(await renderRoadmapPdf(input), proposalFileName(r.lead, "pdf"), true);
  });
}
