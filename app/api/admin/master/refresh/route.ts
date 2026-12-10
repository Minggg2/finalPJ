import { handle, json } from "@/lib/http";
import { clearMasterCache } from "@/lib/master";
import { requireSession } from "@/lib/session";

// 시트를 고친 직후 5분 캐시를 기다리지 않고 바로 반영
export async function POST() {
  return handle(async () => {
    await requireSession();
    clearMasterCache();
    return json({ ok: true });
  });
}
