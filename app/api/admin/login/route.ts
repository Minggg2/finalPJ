import { z } from "zod";
import { SESSION_COOKIE, SESSION_HOURS, checkAdminPassword, createSessionToken } from "@/lib/auth";
import { DAY_MS, allow } from "@/lib/ratelimit";
import { clientIp, fail, handle, json, readBody } from "@/lib/http";

const schema = z.object({ name: z.string().trim().min(1, "이름을 입력해 주세요").max(30), password: z.string().min(1) });

export async function POST(req: Request) {
  return handle(async () => {
    if (!allow(`login:${clientIp(req)}`, 20, DAY_MS / 24)) return fail("로그인 시도가 너무 많습니다. 잠시 후 다시 시도해 주세요.", 429);
    const parsed = schema.safeParse(await readBody(req));
    if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "입력값을 확인해 주세요");
    if (!process.env.ADMIN_PASSWORD) return fail("ADMIN_PASSWORD 환경변수가 설정되지 않았습니다", 500);
    if (!checkAdminPassword(parsed.data.password)) return fail("비밀번호가 올바르지 않습니다", 401);

    const res = json({ ok: true });
    res.cookies.set(SESSION_COOKIE, await createSessionToken(parsed.data.name), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production" && !process.env.ALLOW_INSECURE_COOKIE,
      path: "/",
      maxAge: SESSION_HOURS * 3600,
    });
    return res;
  });
}
