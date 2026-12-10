import { handle, json } from "@/lib/http";
import { listLeads } from "@/lib/repo";
import { requireSession } from "@/lib/session";

export async function GET() {
  return handle(async () => {
    await requireSession();
    return json({ leads: await listLeads() });
  });
}
