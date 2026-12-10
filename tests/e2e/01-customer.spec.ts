import { expect, test } from "@playwright/test";
import { MONEY_KEYS_RE, MONEY_RE, latestCode, mailsTo, readJson, requestQuote } from "./helpers";

test.describe.configure({ mode: "serial" });

test("전체 고객 흐름 P-01→P-05 + T-05 금액 비노출", async ({ page }) => {
  const leaks: string[] = [];
  page.on("response", async (res) => {
    const type = res.headers()["content-type"] ?? "";
    if (!/json|html|text\/x-component/.test(type)) return;
    const body = await res.text().catch(() => "");
    if (MONEY_RE.test(body)) leaks.push(`금액 표기: ${res.url()}`);
    if (type.includes("json") && MONEY_KEYS_RE.test(body)) leaks.push(`금액 필드: ${res.url()}`);
  });

  // P-01
  await page.goto("/");
  await page.getByRole("link", { name: "맞춤 로드맵 받아보기" }).first().click();

  // P-02 마법사
  await expect(page).toHaveURL(/\/wizard/);
  await page.getByRole("button", { name: "다음" }).click();
  await expect(page.getByText("산업군을 선택해 주세요")).toBeVisible();
  await page.getByRole("button", { name: "제조", exact: true }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "ISO 인증 취득·유지" }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "ISO 내부심사원", exact: true }).click();
  await page.getByRole("button", { name: "ISO 인증심사원", exact: true }).click();
  await page.getByRole("button", { name: "다음" }).click();
  // 이전 단계로 돌아가기
  await page.getByRole("button", { name: "이전" }).click();
  await expect(page.getByText("3 / 5")).toBeVisible();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "품질·환경·안전 담당" }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByLabel("교육 인원").fill("20");
  await page.getByRole("button", { name: "공개교육" }).click();
  await page.getByRole("button", { name: "1~3개월 이내" }).click();
  await page.getByRole("button", { name: "맞춤 로드맵 보기" }).click();

  // P-03 로드맵 (금액 없음)
  await expect(page).toHaveURL(/\/result/);
  await expect(page.getByRole("heading", { name: "맞춤 교육 로드맵" })).toBeVisible();
  await expect(page.getByText("ISO 9001:2015 내부심사원 양성과정")).toBeVisible();
  await expect(page.getByText("ISO 14001 인증심사원 양성과정(자격확대)")).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/\d{1,3}(,\d{3})+\s*원/);
  await page.getByRole("link", { name: "맞춤 견적서 기업 메일로 받기" }).click();

  // P-04 견적 요청
  await expect(page).toHaveURL(/\/request/);
  const email = "hr.manager@acme-e2e.co.kr";
  await page.getByLabel("회사명").fill("주식회사 에이크미 스마트제조혁신 품질경영컨설팅그룹·파트너스(→ESG 100%)");
  await page.getByLabel("담당자명").fill("이교육");
  await page.getByLabel("부서").fill("HRD팀");
  await page.getByLabel("연락처").fill("02-1234-5678");
  await page.getByLabel("기업 이메일").fill(email);

  // T-11: 동의·인증 없이 제출 불가
  await page.getByRole("button", { name: "견적·제안서 요청하기" }).click();
  await expect(page.getByText("개인정보 수집·이용에 동의해 주세요")).toBeVisible();

  await page.getByRole("button", { name: "인증코드 받기" }).click();
  await expect(page.getByLabel("인증코드", { exact: true })).toBeVisible();
  // T-11: 인증코드 불일치
  await page.getByLabel("인증코드", { exact: true }).fill(latestCode(email) === "000000" ? "111111" : "000000");
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await expect(page.getByText(/인증코드가 일치하지 않거나 만료/)).toBeVisible();

  await page.getByLabel("인증코드", { exact: true }).fill(latestCode(email));
  await page.getByRole("button", { name: "확인", exact: true }).click();
  await expect(page.getByText("이메일 인증이 완료되었습니다")).toBeVisible();
  await page.getByLabel(/개인정보 수집·이용에 동의합니다/).check();
  await page.getByRole("button", { name: "견적·제안서 요청하기" }).click();

  // P-05 접수 완료 — 제안서·견적서는 승인 후 메일로만 (고객 화면에서 바로 내려받지 않음)
  await expect(page).toHaveURL(/\/done\?no=P-\d{4}-\d{4}/);
  await expect(page.getByText("맞춤 교육 로드맵 제안서와 견적서를 인증하신 기업 메일로 함께 보내드립니다")).toBeVisible();
  await expect(page.getByRole("link", { name: /PDF 다운로드/ })).toHaveCount(0);
  expect((await page.request.get("/api/pdf/roadmap")).status()).toBe(404);

  // 서버에는 초안이 저장됨 (금액은 서버에만)
  const lead = readJson<{ lead_id: string; email: string; domain_type: string }[]>("leads").find((l) => l.email === email)!;
  expect(lead.domain_type).toBe("기업");
  const quote = readJson<{ lead_id: string; status: string; total: number }[]>("quotes").find((q) => q.lead_id === lead.lead_id)!;
  expect(quote.status).toBe("초안");
  expect(quote.total).toBeGreaterThan(0);

  // T-12(승인 전): 고객에게는 접수 확인 메일만
  const mails = mailsTo(email);
  expect(mails.some((m) => m.subject.includes("접수"))).toBe(true);
  expect(mails.some((m) => m.subject.includes("견적서") || m.attachments.length > 0)).toBe(false);

  expect(leaks).toEqual([]);
});

test("T-05 /api/recommend 응답에 금액 없음", async ({ request }) => {
  const res = await request.post("/api/recommend", {
    data: { industry: "mfg", purposes: ["cert"], topics: ["iso_internal", "safety", "esg", "quality"], subtopics: [], targets: ["qes"], headcount: 25, format: "onsite", period: "m3" },
  });
  expect(res.ok()).toBe(true);
  const body = await res.text();
  expect(body).not.toMatch(MONEY_RE);
  expect(body).not.toMatch(MONEY_KEYS_RE);
});

test("T-04 일치 과정이 없으면 맞춤 설계 상담 안내", async ({ page }) => {
  await page.goto("/wizard");
  await page.evaluate(() =>
    sessionStorage.setItem(
      "kmr.selections",
      JSON.stringify({ industry: "it", purposes: ["ax"], topics: ["ax"], subtopics: [], targets: ["staff"], headcount: 10, format: "online", period: "tbd" }),
    ),
  );
  await page.goto("/result");
  await expect(page.getByRole("heading", { name: "맞춤 설계 상담 필요" })).toBeVisible();
  await expect(page.getByRole("link", { name: "맞춤 설계 상담 요청하기" })).toHaveAttribute("href", "/request");
});

test("T-10 무료 메일·차단 도메인: 접수·저장은 되고 '담당자 확인 필요'", async ({ request }) => {
  for (const [email, type] of [
    ["someone.e2e@gmail.com", "무료"],
    ["spy@blocked-edu.example", "차단"],
  ] as const) {
    const res = await requestQuote(request, email);
    expect(res.status()).toBe(200);
    const lead = readJson<{ email: string; domain_type: string; needs_check: boolean }[]>("leads").find((l) => l.email === email)!;
    expect(lead.domain_type).toBe(type);
    expect(lead.needs_check).toBe(true);
    // 자동 발송 없음: 견적서 메일이 없다
    expect(mailsTo(email).some((m) => m.subject.includes("견적서"))).toBe(false);
  }
});

test("T-11 허니팟·잘못된 코드로는 제출 불가", async ({ request }) => {
  const email = "bot@acme-e2e.co.kr";
  const send = await request.post("/api/verify", { data: { action: "send", email } });
  const { token } = await send.json();
  const base = { company: "봇", name: "봇", dept: "", email, phone: "010-0000-0000", consent: true, selections: { industry: "mfg", purposes: ["cert"], topics: ["iso_internal"], subtopics: [], targets: ["qes"], headcount: 20, format: "onsite", period: "m3" }, verifyToken: token };
  const wrongCode = latestCode(email) === "123456" ? "654321" : "123456";
  expect((await request.post("/api/quote-request", { data: { ...base, code: wrongCode, website: "" } })).status()).toBe(400);
  expect((await request.post("/api/quote-request", { data: { ...base, code: latestCode(email), website: "http://spam" } })).status()).toBe(400);
  expect((await request.post("/api/quote-request", { data: { ...base, consent: false, code: latestCode(email), website: "" } })).status()).toBe(400);
  expect(readJson<{ email: string }[]>("leads").some((l) => l.email === email)).toBe(false);
});

test("T-13 같은 이메일 하루 제한 초과 시 차단", async ({ request }) => {
  const email = "repeat@limit-e2e.co.kr";
  for (let i = 0; i < 3; i++) expect((await requestQuote(request, email)).status()).toBe(200);
  const blocked = await requestQuote(request, email);
  expect(blocked.status()).toBe(429);
  expect((await blocked.json()).error).toContain("횟수를 초과");
});
