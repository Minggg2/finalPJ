import { getOptions } from "@/lib/master";
import { listLeads, listQuotes } from "@/lib/repo";
import { LeadsClient } from "./LeadsClient";

// A-02 리드 대시보드 (CRM)
export default async function LeadsPage() {
  const [leads, quotes, options] = await Promise.all([listLeads(), listQuotes(), getOptions()]);
  // 리드별 최신 견적 상태
  const quoteState = Object.fromEntries(
    leads.map((l) => {
      const qs = quotes.filter((q) => q.lead_id === l.lead_id).sort((a, b) => b.version - a.version);
      return [l.lead_id, qs[0] ? { id: qs.find((q) => q.status === "초안")?.quote_id ?? qs[0].quote_id, status: qs[0].status, doc_no: qs[0].doc_no } : null];
    }),
  );
  return <LeadsClient leads={leads} quoteState={quoteState} options={options} />;
}
