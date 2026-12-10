"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Alert, Button, Field, Input } from "@/components/ui";
import { loadSelections } from "@/lib/client-state";
import { contactSchema, type ContactInput } from "@/lib/schemas";
import type { Selections } from "@/lib/types";

type Contact = { center?: string; phone?: string; email?: string };

export function RequestForm({ contact, retention }: { contact: Contact; retention: string }) {
  const router = useRouter();
  const [selections, setSelections] = useState<Selections | null>(null);
  const [verifyToken, setVerifyToken] = useState("");
  const [code, setCode] = useState("");
  const [demoCode, setDemoCode] = useState("");
  const [verified, setVerified] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [website, setWebsite] = useState(""); // 허니팟

  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    watch,
    formState: { errors },
  } = useForm<ContactInput>({ resolver: zodResolver(contactSchema), defaultValues: { dept: "" } });

  useEffect(() => {
    const s = loadSelections();
    if (!s) router.replace("/wizard");
    else setSelections(s);
  }, [router]);

  // 이메일을 바꾸면 인증을 다시 받아야 한다
  const email = watch("email");
  useEffect(() => {
    setVerified(false);
    setVerifyToken("");
    setCode("");
  }, [email]);

  async function post(url: string, body: unknown) {
    const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(data.error || "요청을 처리하지 못했습니다."), { status: r.status });
    return data;
  }

  async function sendCode() {
    setError("");
    if (!(await trigger("email"))) return;
    setBusy(true);
    try {
      const data = await post("/api/verify", { action: "send", email: getValues("email") });
      setVerifyToken(data.token);
      setNotice(data.notice || "");
      setDemoCode(data.demoCode || "");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function checkCode() {
    setError("");
    setBusy(true);
    try {
      await post("/api/verify", { action: "check", email: getValues("email"), token: verifyToken, code });
      setVerified(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const onSubmit = handleSubmit(async (values) => {
    setError("");
    if (!verified) {
      setError("이메일 인증을 완료해 주세요.");
      return;
    }
    setBusy(true);
    try {
      const data = await post("/api/quote-request", { ...values, selections, verifyToken, code, website });
      router.push(`/done?no=${encodeURIComponent(data.proposalNo)}`);
    } catch (e) {
      const err = e as Error & { status?: number };
      setError(
        err.status && err.status >= 500
          ? `잠시 후 다시 시도해 주세요. 급하신 경우 ${contact.center ?? "교육사업센터"}(${contact.phone ?? ""} ${contact.email ?? ""})로 연락 주세요.`
          : err.message,
      );
    } finally {
      setBusy(false);
    }
  });

  if (!selections) return null;

  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="회사명" required error={errors.company?.message}>
          <Input autoComplete="organization" {...register("company")} />
        </Field>
        <Field label="부서" error={errors.dept?.message}>
          <Input {...register("dept")} />
        </Field>
        <Field label="담당자명" required error={errors.name?.message}>
          <Input autoComplete="name" {...register("name")} />
        </Field>
        <Field label="연락처" required error={errors.phone?.message}>
          <Input type="tel" autoComplete="tel" placeholder="010-0000-0000" {...register("phone")} />
        </Field>
      </div>

      <Field label="기업 이메일" required error={errors.email?.message} hint="회사 도메인 메일로 인증해 주세요. 견적서는 이 주소로만 발송됩니다.">
        <div className="flex gap-2">
          <Input type="email" autoComplete="email" placeholder="name@company.co.kr" {...register("email")} readOnly={verified} className={verified ? "bg-gray-50" : undefined} />
          <Button type="button" variant="dark" onClick={sendCode} disabled={busy || verified} className="shrink-0">
            {verifyToken ? "재발송" : "인증코드 받기"}
          </Button>
        </div>
      </Field>

      {verifyToken && !verified ? (
        <div className="rounded-md bg-section p-4">
          <p className="mb-2 text-sm">메일로 받은 6자리 인증코드를 입력해 주세요. (10분 안에 입력)</p>
          <div className="flex gap-2">
            <Input
              inputMode="numeric"
              maxLength={6}
              aria-label="인증코드"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
              className="w-36 tracking-widest"
            />
            <Button type="button" onClick={checkCode} disabled={busy || code.length !== 6}>
              확인
            </Button>
          </div>
          {demoCode ? (
            <p className="mt-2 rounded bg-amber-50 px-2 py-1 text-xs text-amber-800">
              [시연용] 실제 메일 대신 화면에 표시합니다 — 인증코드 <b className="tracking-widest">{demoCode}</b>
            </p>
          ) : null}
          {notice ? <p className="mt-2 text-xs text-amber-700">{notice}</p> : null}
        </div>
      ) : null}
      {verified ? <Alert tone="ok">이메일 인증이 완료되었습니다.</Alert> : null}

      {/* 허니팟: 사람에게는 보이지 않는 필드 */}
      <div aria-hidden className="absolute left-[-9999px] h-0 w-0 overflow-hidden">
        <label>
          웹사이트
          <input tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} name="website" />
        </label>
      </div>

      <div className="rounded-md border border-gray-200 p-4 text-sm">
        <p className="font-semibold">개인정보 수집·이용 동의 (필수)</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-sub">
          <li>수집 항목: 회사명, 부서, 담당자명, 이메일, 연락처, 선택하신 교육 조건</li>
          <li>수집 목적: 맞춤 교육 로드맵·견적서 발송 및 교육 상담</li>
          <li>보유 기간: {retention}</li>
          <li>동의를 거부할 수 있으며, 거부 시 견적 요청이 제한됩니다.</li>
        </ul>
        <label className="mt-3 flex items-center gap-2">
          <input type="checkbox" className="h-4 w-4 accent-kmr" {...register("consent")} />
          <span>위 내용을 확인했으며 개인정보 수집·이용에 동의합니다.</span>
        </label>
        {errors.consent ? <p className="mt-1 text-xs text-kmr">{errors.consent.message}</p> : null}
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Button type="submit" size="lg" className="w-full" disabled={busy}>
        {busy ? "처리 중…" : "견적·제안서 요청하기"}
      </Button>
    </form>
  );
}
