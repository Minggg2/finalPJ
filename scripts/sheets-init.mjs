// 구글 시트 초기 설정: 탭 만들기 → 1행 헤더 쓰기 → 비어 있는 마스터 탭에 data/*.json 복사.
// 여러 번 실행해도 안전합니다. 이미 데이터가 있는 탭은 덮어쓰지 않고, 빠진 열만 오른쪽에 추가합니다.
//   npm run sheets:init            (설정 + 마스터 복사)
//   npm run sheets:init -- --check (연결·탭 상태만 확인)
import { readFileSync, existsSync } from "node:fs";
import { google } from "googleapis";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY } = process.env;
const CHECK_ONLY = process.argv.includes("--check");

if (!GOOGLE_SHEET_ID || !GOOGLE_SERVICE_ACCOUNT_EMAIL || !GOOGLE_PRIVATE_KEY) {
  console.error(".env.local 에 GOOGLE_SHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY 를 넣어 주세요.");
  process.exit(1);
}

const MASTER = {
  courses: [
    "course_id", "name", "category", "stage", "format_public", "format_online", "format_onsite", "lms_code", "detail_url",
    "industry_tags", "purpose_tags", "topic_tags", "target_tags", "default_hours", "hourly_rate", "instructor_grade",
    "curriculum_summary", "objectives", "curriculum", "expected_effects", "active",
  ],
  options: ["group", "code", "label", "order", "field"],
  price_rules: ["key", "min", "max", "value", "note"],
  cost_rules: ["key", "code", "label", "value"],
  blocked_domains: ["domain", "type", "note"],
  settings: ["key", "value"],
};
const RUNTIME = {
  leads: [
    "lead_id", "created_at", "proposal_no", "company", "name", "dept", "email", "phone", "consent", "consent_at",
    "email_verified", "domain_type", "needs_check", "selections", "interest_topics", "status", "assignee", "memo",
    "next_contact", "ip_hash",
  ],
  quotes: [
    "quote_id", "doc_no", "lead_id", "version", "status", "created_at", "headcount", "format", "roadmap", "items",
    "adjustments", "totals", "total", "valid_until", "approver", "sent_at", "reject_reason", "proposal",
  ],
  budgets: [
    "budget_id", "quote_id", "doc_no", "inputs", "items", "cost_total", "revenue", "margin", "margin_rate", "author", "created_at",
  ],
};

// 사람이 시트에서 고치기 쉬운 모양으로 바꿔 쓴다 (앱은 두 모양 모두 읽음)
function cell(tab, key, v) {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (tab === "courses" && Array.isArray(v)) {
    if (key === "curriculum") return v.map((m) => `${m.module} | ${m.hours}`).join("\n");
    if (key === "objectives" || key === "expected_effects") return v.join("\n");
    return v.join(", ");
  }
  if (typeof v === "object") return JSON.stringify(v);
  return v;
}

const auth = new google.auth.JWT({
  email: GOOGLE_SERVICE_ACCOUNT_EMAIL,
  key: GOOGLE_PRIVATE_KEY.replace(/\\n/g, "\n"),
  scopes: ["https://www.googleapis.com/auth/spreadsheets"],
});
const sheets = google.sheets({ version: "v4", auth });

let meta;
try {
  meta = (await sheets.spreadsheets.get({ spreadsheetId: GOOGLE_SHEET_ID })).data;
} catch (e) {
  console.error(`시트에 접근하지 못했습니다: ${e.message}`);
  console.error(`→ 시트를 ${GOOGLE_SERVICE_ACCOUNT_EMAIL} 에 '편집자'로 공유했는지, 시트 ID가 맞는지 확인하세요.`);
  process.exit(1);
}
console.log(`연결됨: "${meta.properties.title}"`);
const existing = new Set(meta.sheets.map((s) => s.properties.title));
const all = { ...MASTER, ...RUNTIME };

if (CHECK_ONLY) {
  for (const tab of Object.keys(all)) {
    if (!existing.has(tab)) { console.log(`  ${tab}: 탭 없음`); continue; }
    const rows = (await sheets.spreadsheets.values.get({ spreadsheetId: GOOGLE_SHEET_ID, range: `${tab}!A1:ZZ` })).data.values ?? [];
    console.log(`  ${tab}: ${Math.max(0, rows.length - 1)}행`);
  }
  process.exit(0);
}

const missing = Object.keys(all).filter((t) => !existing.has(t));
if (missing.length) {
  await sheets.spreadsheets.batchUpdate({
    spreadsheetId: GOOGLE_SHEET_ID,
    requestBody: { requests: missing.map((title) => ({ addSheet: { properties: { title, gridProperties: { frozenRowCount: 1 } } } })) },
  });
  console.log(`탭 생성: ${missing.join(", ")}`);
}

for (const [tab, wanted] of Object.entries(all)) {
  const values = (await sheets.spreadsheets.values.get({ spreadsheetId: GOOGLE_SHEET_ID, range: `${tab}!A1:ZZ` })).data.values ?? [];
  const header = (values[0] ?? []).map((h) => String(h).trim()).filter(Boolean);
  const add = wanted.filter((h) => !header.includes(h));
  const finalHeader = [...header, ...add];
  if (add.length) {
    await sheets.spreadsheets.values.update({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${tab}!A1`,
      valueInputOption: "RAW",
      requestBody: { values: [finalHeader] },
    });
    console.log(`  ${tab}: 열 추가 ${add.join(", ")}`);
  }

  const hasData = values.slice(1).some((r) => r.some((c) => c !== ""));
  if (tab in MASTER && !hasData) {
    const rows = JSON.parse(readFileSync(`data/${tab}.json`, "utf8"));
    await sheets.spreadsheets.values.update({
      spreadsheetId: GOOGLE_SHEET_ID,
      range: `${tab}!A2`,
      valueInputOption: "RAW",
      requestBody: { values: rows.map((r) => finalHeader.map((h) => cell(tab, h, r[h]))) },
    });
    console.log(`  ${tab}: data/${tab}.json 에서 ${rows.length}행 복사`);
  } else if (tab in MASTER) {
    console.log(`  ${tab}: 데이터가 있어 그대로 둠`);
  }
}
console.log("완료. 이제 .env.local 의 GOOGLE_SHEET_ID 가 설정된 상태로 서버를 다시 켜면 시트를 사용합니다.");
