import "server-only";
import type { Row, Store, Tab } from "./store";

/**
 * 구글 시트 저장소 (서비스 계정). 각 탭의 1행은 열 이름(헤더), 2행부터 데이터.
 * 배열·객체 값은 JSON 문자열로, 불리언은 TRUE/FALSE 로 저장한다.
 * 읽을 때는 lib/coerce.ts 가 문자열을 원래 타입으로 되돌린다.
 */

type SheetsApi = import("googleapis").sheets_v4.Sheets;
let client: SheetsApi | null = null;

async function api(): Promise<SheetsApi> {
  if (client) return client;
  const { google } = await import("googleapis");
  const auth = new google.auth.JWT({
    email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
    key: (process.env.GOOGLE_PRIVATE_KEY || "").replace(/\\n/g, "\n"),
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });
  client = google.sheets({ version: "v4", auth });
  return client;
}

const sheetId = () => process.env.GOOGLE_SHEET_ID as string;

function colLetter(n: number): string {
  let s = "";
  for (let i = n; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s;
  return s;
}

function serialize(v: unknown): string | number {
  if (v === null || v === undefined) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return v;
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

async function readAll(tab: Tab): Promise<{ header: string[]; rows: string[][] }> {
  const res = await (await api()).spreadsheets.values.get({
    spreadsheetId: sheetId(),
    range: `${tab}!A1:ZZ`,
    valueRenderOption: "UNFORMATTED_VALUE",
  });
  const values = (res.data.values ?? []) as unknown[][];
  const header = (values[0] ?? []).map((h) => String(h).trim());
  const rows = values.slice(1).map((r) => r.map((c) => (c === null || c === undefined ? "" : String(c))));
  return { header, rows };
}

export const sheetsStore: Store = {
  async list(tab) {
    const { header, rows } = await readAll(tab);
    return rows
      .filter((r) => r.some((c) => c !== ""))
      .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ""])) as Row);
  },

  async append(tab, row) {
    const { header } = await readAll(tab);
    if (header.length === 0) throw new Error(`시트 탭 ${tab} 에 헤더 행이 없습니다`);
    await (await api()).spreadsheets.values.append({
      spreadsheetId: sheetId(),
      range: `${tab}!A1`,
      valueInputOption: "RAW",
      insertDataOption: "INSERT_ROWS",
      requestBody: { values: [header.map((h) => serialize(row[h]))] },
    });
  },

  async update(tab, keyCol, id, patch) {
    const { header, rows } = await readAll(tab);
    const keyIdx = header.indexOf(keyCol);
    const idx = rows.findIndex((r) => r[keyIdx] === id);
    if (idx < 0) throw new Error(`${tab}: ${id} 없음`);
    const current = Object.fromEntries(header.map((h, i) => [h, rows[idx][i] ?? ""]));
    const merged = { ...current, ...patch };
    const rowNo = idx + 2;
    await (await api()).spreadsheets.values.update({
      spreadsheetId: sheetId(),
      range: `${tab}!A${rowNo}:${colLetter(header.length)}${rowNo}`,
      valueInputOption: "RAW",
      requestBody: { values: [header.map((h) => serialize(merged[h]))] },
    });
  },
};
