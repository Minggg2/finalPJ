import { listLeads, listQuotes } from "@/lib/repo";
import { QuotesClient } from "./QuotesClient";

// A-03 견적 승인함
export default async function QuotesPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const [{ id }, quotes, leads] = await Promise.all([searchParams, listQuotes(), listLeads()]);
  const leadMap = Object.fromEntries(leads.map((l) => [l.lead_id, l]));
  return <QuotesClient quotes={quotes} leads={leadMap} initialId={id ?? null} />;
}
