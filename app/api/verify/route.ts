import { z } from "zod";
import { signToken } from "@/lib/auth";
import { checkVerification } from "@/lib/verify";
import { classifyEmail } from "@/lib/domain";
import { mailConfigured, sendVerificationCode } from "@/lib/mail";
import { demoMode } from "@/lib/demo";
import { DAY_MS, allow, limits } from "@/lib/ratelimit";
import { clientIp, fail, handle, json, readBody } from "@/lib/http";

// 기업 이메일 인증코드 발송·확인 (코드는 서버에 저장하지 않고 서명 토큰에만 섞는다)
const CODE_TTL_MS = 10 * 60 * 1000;

const sendSchema = z.object({ action: z.literal("send"), email: z.string().trim().toLowerCase().email() });
const checkSchema = z.object({
  action: z.literal("check"),
  email: z.string().trim().toLowerCase().email(),
  token: z.string().min(1),
  code: z.string().regex(/^\d{6}$/),
});

export async function POST(req: Request) {
  return handle(async () => {
    const body = await readBody<{ action?: string }>(req);
    const ip = clientIp(req);

    if (body?.action === "send") {
      const parsed = sendSchema.safeParse(body);
      if (!parsed.success) return fail("올바른 이메일 주소를 입력해 주세요");
      const { email } = parsed.data;
      const L = limits();
      if (!allow(`send:${email}`, L.codeSendsPerEmail, DAY_MS) || !allow(`send-ip:${ip}`, L.codeSendsPerEmail * 4, DAY_MS)) {
        return fail("인증코드 요청 횟수를 초과했습니다. 내일 다시 시도하시거나 담당자에게 문의해 주세요.", 429);
      }
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
      const token = await signToken({ k: "verify", e: email, exp: Date.now() + CODE_TTL_MS }, code);
      await sendVerificationCode(email, code);
      // 차단 도메인 여부는 알려주지 않는다. 무료 메일만 안내
      const domainType = await classifyEmail(email);
      return json({
        token,
        // 시연용 배포에서만: 메일 대신 화면에 코드 표시
        ...(demoMode() && !mailConfigured() ? { demoCode: code } : {}),
        notice: domainType === "무료" ? "개인 메일로 요청하시면 담당자 확인 후 견적서가 발송됩니다. 가능하면 회사 메일을 사용해 주세요." : "",
      });
    }

    if (body?.action === "check") {
      const parsed = checkSchema.safeParse(body);
      if (!parsed.success) return fail("6자리 인증코드를 입력해 주세요");
      const { email, token, code } = parsed.data;
      if (!allow(`check:${token}`, limits().codeAttempts, CODE_TTL_MS)) {
        return fail("인증 시도 횟수를 초과했습니다. 인증코드를 다시 받아 주세요.", 429);
      }
      if (!(await checkVerification(email, token, code))) {
        return fail("인증코드가 일치하지 않거나 만료되었습니다(10분).");
      }
      return json({ ok: true });
    }

    return fail("잘못된 요청입니다");
  });
}
