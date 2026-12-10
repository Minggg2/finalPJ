import "server-only";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import { sheetsStore } from "./sheets";

/**
 * 데이터 저장소 추상화.
 * - GOOGLE_SHEET_ID 가 있으면 구글 시트(lib/sheets.ts)
 * - 없으면 개발용 JSON: 마스터는 data/*.json, 런타임 데이터는 DATA_DIR(기본 data/runtime)
 */
export type Row = Record<string, unknown>;

export type MasterTab = "courses" | "options" | "price_rules" | "cost_rules" | "blocked_domains" | "settings";
export type RuntimeTab = "leads" | "quotes" | "budgets";
export type Tab = MasterTab | RuntimeTab;

export interface Store {
  list(tab: Tab): Promise<Row[]>;
  append(tab: RuntimeTab, row: Row): Promise<void>;
  update(tab: RuntimeTab, keyCol: string, id: string, patch: Row): Promise<void>;
}

const MASTER_TABS: MasterTab[] = ["courses", "options", "price_rules", "cost_rules", "blocked_domains", "settings"];

export function dataDir(): string {
  if (process.env.DATA_DIR) return path.resolve(process.cwd(), process.env.DATA_DIR);
  // Vercel 서버리스는 /tmp 만 쓸 수 있다 (인스턴스가 바뀌면 사라짐 — 시연용. 운영은 구글 시트)
  if (process.env.VERCEL) return path.join(os.tmpdir(), "kmr-runtime");
  return path.resolve(process.cwd(), "data/runtime");
}

function fileFor(tab: Tab): string {
  if ((MASTER_TABS as string[]).includes(tab)) return path.resolve(process.cwd(), "data", `${tab}.json`);
  return path.join(dataDir(), `${tab}.json`);
}

// 파일별 직렬 실행 (동시 쓰기로 인한 유실 방지)
const locks = new Map<string, Promise<unknown>>();
function withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const prev = locks.get(key) ?? Promise.resolve();
  const next = prev.then(fn, fn);
  locks.set(
    key,
    next.catch(() => undefined),
  );
  return next;
}

/**
 * 시연용 Vercel 배포: 함수(페이지·API)마다 /tmp 가 따로라 데이터를 공유하지 못한다.
 * BLOB_READ_WRITE_TOKEN 이 있으면 런타임 데이터(leads·quotes·budgets·outbox)를 비공개 Vercel Blob 에 둔다.
 * 운영은 구글 시트 모드를 쓴다.
 */
const useBlob = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN) && !usingSheets();
function blobKey(file: string): string | null {
  const rel = path.relative(dataDir(), file);
  if (rel.startsWith("..") || path.isAbsolute(rel)) return null;
  return `kmr-runtime/${rel.split(path.sep).join("/")}`;
}

export async function readJsonFile<T>(file: string, fallback: T): Promise<T> {
  const key = useBlob() ? blobKey(file) : null;
  if (key) {
    const { get } = await import("@vercel/blob");
    const r = await get(key, { access: "private", useCache: false }).catch((e: Error) => {
      if (e.name === "BlobNotFoundError") return null;
      throw e;
    });
    if (!r || r.statusCode !== 200) return fallback;
    return JSON.parse(await new Response(r.stream).text()) as T;
  }
  try {
    return JSON.parse(await fs.readFile(file, "utf8")) as T;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return fallback;
    throw e;
  }
}

export async function writeJsonFile(file: string, data: unknown): Promise<void> {
  const key = useBlob() ? blobKey(file) : null;
  if (key) {
    const { put } = await import("@vercel/blob");
    await put(key, JSON.stringify(data), { access: "private", allowOverwrite: true, addRandomSuffix: false, contentType: "application/json" });
    return;
  }
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(tmp, file);
}

const jsonStore: Store = {
  async list(tab) {
    return readJsonFile<Row[]>(fileFor(tab), []);
  },
  async append(tab, row) {
    const file = fileFor(tab);
    await withLock(file, async () => {
      const rows = await readJsonFile<Row[]>(file, []);
      rows.push(row);
      await writeJsonFile(file, rows);
    });
  },
  async update(tab, keyCol, id, patch) {
    const file = fileFor(tab);
    await withLock(file, async () => {
      const rows = await readJsonFile<Row[]>(file, []);
      const idx = rows.findIndex((r) => String(r[keyCol]) === id);
      if (idx < 0) throw new Error(`${tab}: ${id} 없음`);
      rows[idx] = { ...rows[idx], ...patch };
      await writeJsonFile(file, rows);
    });
  },
};

export function usingSheets(): boolean {
  return Boolean(process.env.GOOGLE_SHEET_ID);
}

export function store(): Store {
  return usingSheets() ? sheetsStore : jsonStore;
}

/** 일시적 오류 대비 재시도 (PRD 9장: 리드 데이터 유실 방지) */
export async function withRetry<T>(fn: () => Promise<T>, attempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 300 * (i + 1)));
    }
  }
  throw lastErr;
}
