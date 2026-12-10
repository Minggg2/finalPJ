import { expect, test, type Page } from "@playwright/test";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { MONEY_RE, mailsTo, readJson, requestQuote } from "./helpers";

async function pdfText(buf: Buffer) {
  const pdf = await getDocument({ data: new Uint8Array(buf) }).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) text += (await (await pdf.getPage(i)).getTextContent()).items.map((it) => ("str" in it ? it.str : "")).join("");
  return text;
}

test.describe.configure({ mode: "serial" });

async function login(page: Page) {
  await page.goto("/admin/login");
  await page.getByLabel("이름").fill("박승인");
  await page.getByLabel("비밀번호").fill("test-admin-pw");
  await page.getByRole("button", { name: "로그인" }).click();
  await expect(page).toHaveURL(/\/admin\/leads/);
}

test("T-07 로그인 없이 /admin, /api/admin/leads, /admin/sales 접근 차단", async ({ page, request }) => {
  for (const path of ["/admin", "/admin/sales", "/admin/quotes"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/admin\/login/);
  }
  expect((await request.get("/api/admin/leads")).status()).toBe(401);
  expect((await request.post("/api/admin/sales/quote", { data: {} })).status()).toBe(401);
  // 위조 쿠키도 차단
  const forged = await request.get("/api/admin/leads", { headers: { cookie: "kmr_admin=eyJrIjoic2Vzc2lvbiJ9.forged" } });
  expect(forged.status()).toBe(401);
  // 잘못된 비밀번호
  const bad = await request.post("/api/admin/login", { data: { name: "x", password: "wrong" } });
  expect(bad.status()).toBe(401);
});

test("T-12 승인 전/후 메일 + 1회 발송 + 예산서", async ({ page, request }) => {
  const email = "buyer@approve-e2e.co.kr";
  expect((await requestQuote(request, email, "승인테스트(주)")).status()).toBe(200);
  expect(mailsTo(email).filter((m) => m.subject.includes("견적서"))).toHaveLength(0);

  const lead = readJson<{ lead_id: string; email: string }[]>("leads").find((l) => l.email === email)!;
  const draft = readJson<{ quote_id: string; lead_id: string; status: string }[]>("quotes").find((q) => q.lead_id === lead.lead_id)!;

  await login(page);
  // 리드 대시보드: 상태·담당자 편집
  await page.getByRole("cell", { name: /승인테스트\(주\)/ }).click();
  await page.getByLabel("담당 직원").fill("박승인");
  await page.getByRole("button", { name: "저장" }).click();
  await expect(page.getByText("저장했습니다")).toBeVisible();

  // 견적 승인함: 차수 2로 조정 후 승인
  await page.goto(`/admin/quotes?id=${draft.quote_id}`);
  await expect(page.getByRole("heading", { name: "승인테스트(주)" })).toBeVisible();
  const sessionInput = page.getByLabel(/ISO 9001:2015 내부심사원 양성과정 차수/);
  await sessionInput.fill("2");
  await page.getByLabel("할인 금액(원, 공급가에서 차감)").fill("100000");

  // 제안서 수정: 과정 교육 목표 문단을 고객 맞춤으로 바꾸고 임시 저장
  const EDITED = "승인테스트 맞춤 문구: 귀사 품질팀 내부심사 역량 강화";
  await page.locator("summary", { hasText: "ISO 9001:2015 내부심사원 양성과정" }).click();
  await page.getByLabel("ISO 9001:2015 내부심사원 양성과정 교육 목표").fill(EDITED);
  await page.getByRole("button", { name: "수정 내용 저장" }).click();
  await expect(page.getByText("제안서 수정 내용을 저장했습니다")).toBeVisible();
  const saved = readJson<{ quote_id: string; proposal: { courses: Record<string, { summary?: string }> } }[]>("quotes").find((q) => q.quote_id === draft.quote_id)!;
  expect(Object.values(saved.proposal.courses).some((c) => c.summary === EDITED)).toBe(true);

  // 관리자용 PPT 다운로드 (수정 가능한 파일)
  const [pptx] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "제안서 PPT 다운로드" }).click()]);
  expect(pptx.suggestedFilename()).toMatch(/\.pptx$/);

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "승인하고 제안서·견적서 발송" }).click();
  await expect(page.getByText(`제안서와 견적서를 ${email}로 발송했습니다`)).toBeVisible();

  const quoteMails = mailsTo(email).filter((m) => m.subject.includes("견적서"));
  expect(quoteMails).toHaveLength(1);
  const files = quoteMails[0].attachments.map((a) => a.filename);
  expect(files).toHaveLength(2);
  expect(files.some((f) => /^KMR_맞춤교육로드맵_제안서_.+\.pdf$/.test(f))).toBe(true);
  expect(files.some((f) => /^KMR_견적서_Q-\d{4}-\d{4}\.pdf$/.test(f))).toBe(true);

  const rows = readJson<{ quote_id: string; lead_id: string; status: string; version: number; items: { sessions: number }[] }[]>("quotes").filter(
    (q) => q.lead_id === lead.lead_id,
  );
  expect(rows.find((q) => q.version === 1)?.status).toBe("승인"); // 고객 최초 초안 보존
  const sent = rows.find((q) => q.version === 2)!;
  expect(sent.status).toBe("발송");
  expect(sent.items.some((i) => i.sessions === 2)).toBe(true);
  expect(readJson<{ lead_id: string; status: string }[]>("leads").find((l) => l.lead_id === lead.lead_id)?.status).toBe("견적발송");

  // 발송된 제안서에 수정 문구가 들어가고 금액은 없음
  const proposalRes = await page.request.get(`/api/admin/quotes/${sent.quote_id}/proposal`);
  expect(proposalRes.status()).toBe(200);
  const proposalText = await pdfText(await proposalRes.body());
  expect(proposalText.replace(/\s/g, "")).toContain(EDITED.replace(/\s/g, ""));
  expect(proposalText).not.toMatch(MONEY_RE);

  // 다시 승인해도 중복 발송 없음
  const again = await page.request.post(`/api/admin/quotes/${draft.quote_id}/approve`, { data: { adjustments: {}, proposal: { courses: {} }, confirmed: true } });
  expect(again.status()).toBe(409);
  expect(mailsTo(email).filter((m) => m.subject.includes("견적서"))).toHaveLength(1);

  // 내부 예산서
  await page.goto(`/admin/budgets?quote=${sent.quote_id}`);
  await expect(page.getByRole("heading", { name: "승인테스트(주)" })).toBeVisible();
  await expect(page.getByText("마진율")).toBeVisible();
  const popup = page.waitForEvent("popup");
  await page.getByRole("button", { name: "저장하고 예(결)산서 PDF 출력" }).click();
  await (await popup).close();
  await expect(page.getByText("예산서를 저장했습니다")).toBeVisible();
  const budget = readJson<{ quote_id: string; cost_total: number; margin_rate: number }[]>("budgets").find((b) => b.quote_id === sent.quote_id)!;
  expect(budget.cost_total).toBeGreaterThan(0);
});

test("무료 메일 요청은 확인 체크 전 승인 불가", async ({ page }) => {
  const lead = readJson<{ lead_id: string; email: string }[]>("leads").find((l) => l.email === "someone.e2e@gmail.com");
  test.skip(!lead, "customer.spec 의 T-10 이 먼저 실행되어야 함");
  const draft = readJson<{ quote_id: string; lead_id: string }[]>("quotes").find((q) => q.lead_id === lead!.lead_id)!;
  await login(page);
  const res = await page.request.post(`/api/admin/quotes/${draft.quote_id}/approve`, { data: { adjustments: {}, confirmed: false } });
  expect(res.status()).toBe(400);
  expect((await res.json()).error).toContain("확인");
});

test("영업 모드: 견적 금액 즉시 표시, 원가·마진은 기본 숨김", async ({ page }) => {
  await login(page);
  await page.goto("/admin/sales");
  await page.getByRole("button", { name: "자동차·부품" }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "품질·생산성 향상" }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "자동차 산업", exact: true }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByRole("button", { name: "생산·현장 담당" }).click();
  await page.getByRole("button", { name: "다음" }).click();
  await page.getByLabel("교육 인원").fill("31");
  await page.getByRole("button", { name: "미정" }).click();
  await page.getByRole("button", { name: "로드맵·견적 보기" }).click();

  await expect(page.getByText("IATF 16949 내부심사원 양성과정").first()).toBeVisible();
  // T-03: 31명은 별도 협의
  await expect(page.getByText("별도 협의").first()).toBeVisible();
  await page.getByLabel("적용 계수").fill("1.1");
  await expect(page.getByText(/합계 \(부가세 포함\)/)).toBeVisible();
  await expect(page.getByTestId("cost-panel")).toHaveCount(0);
  await page.getByLabel("원가·마진 보기").check();
  await expect(page.getByTestId("cost-panel")).toBeVisible();
  await expect(page.getByTestId("cost-panel")).toContainText("마진");
});
