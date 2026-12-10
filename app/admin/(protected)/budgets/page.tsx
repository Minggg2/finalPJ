import { getCostRules } from "@/lib/master";
import { defaultBudgetInputs } from "@/lib/quotes";
import { listBudgets, listLeads, listQuotes } from "@/lib/repo";
import { BudgetsClient } from "./BudgetsClient";

// A-04 내부 예산서
export default async function BudgetsPage({ searchParams }: { searchParams: Promise<{ quote?: string }> }) {
  const [{ quote: quoteId }, quotes, leads, budgets, rules] = await Promise.all([searchParams, listQuotes(), listLeads(), listBudgets(), getCostRules()]);
  const sent = quotes.filter((q) => q.status === "발송");
  const leadMap = Object.fromEntries(leads.map((l) => [l.lead_id, l]));
  const defaults = Object.fromEntries(await Promise.all(sent.map(async (q) => [q.quote_id, await defaultBudgetInputs(q)] as const)));
  return (
    <BudgetsClient
      quotes={sent}
      leads={leadMap}
      budgets={budgets}
      defaults={defaults}
      grades={rules.instructorHourly}
      regions={rules.travelPerDay}
      initialQuote={quoteId ?? null}
    />
  );
}
