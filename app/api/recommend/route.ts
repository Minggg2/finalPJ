import { getCourses, getOptions } from "@/lib/master";
import { buildRoadmap } from "@/lib/recommend";
import { selectionsSchema, firstError } from "@/lib/schemas";
import { fail, handle, json, readBody } from "@/lib/http";

// 공개 API: 로드맵만 반환 (금액 없음 — T-05)
export async function POST(req: Request) {
  return handle(async () => {
    const parsed = selectionsSchema.safeParse(await readBody(req));
    if (!parsed.success) return fail(firstError(parsed.error));
    const [courses, options] = await Promise.all([getCourses(), getOptions()]);
    return json({ roadmap: buildRoadmap(courses, options, parsed.data) });
  });
}
