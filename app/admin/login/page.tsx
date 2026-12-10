"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Alert, Button, Card, Field, Input, Logo } from "@/components/ui";

// A-01 관리자 로그인
function LoginForm() {
  const router = useRouter();
  const next = useSearchParams().get("next") || "/admin/leads";
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const r = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, password }),
    });
    const data = await r.json().catch(() => ({}));
    setBusy(false);
    if (!r.ok) return setError(data.error || "로그인에 실패했습니다");
    router.replace(next.startsWith("/admin") ? next : "/admin/leads");
    router.refresh();
  }

  return (
    <Card className="w-full max-w-sm p-8">
      <Logo />
      <h1 className="mt-6 text-xl font-bold">직원 로그인</h1>
      <p className="mt-1 text-sm text-sub">교육사업센터 내부 화면입니다.</p>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <Field label="이름" hint="승인자·작성자로 기록됩니다">
          <Input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
        </Field>
        <Field label="비밀번호">
          <Input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
        </Field>
        {error ? <Alert tone="error">{error}</Alert> : null}
        <Button type="submit" className="w-full" disabled={busy}>
          로그인
        </Button>
      </form>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-section px-4">
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
