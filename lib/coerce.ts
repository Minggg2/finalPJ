// 시트(문자열)·JSON(원래 타입) 양쪽에서 읽은 값을 같은 타입으로 맞춘다.

export function toStr(v: unknown): string {
  if (v === null || v === undefined) return "";
  return String(v);
}

export function toNum(v: unknown, fallback = 0): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : fallback;
  const s = toStr(v).replace(/,/g, "").trim();
  if (s === "") return fallback;
  const n = Number(s);
  return Number.isFinite(n) ? n : fallback;
}

export function toNumOrNull(v: unknown): number | null {
  const s = toStr(v).trim();
  if (s === "") return null;
  const n = toNum(v, NaN);
  return Number.isFinite(n) ? n : null;
}

export function toBool(v: unknown): boolean {
  if (typeof v === "boolean") return v;
  const s = toStr(v).trim().toLowerCase();
  return s === "true" || s === "1" || s === "y" || s === "yes" || s === "o";
}

/** 배열 · JSON 배열 문자열 · "a, b" 쉼표 문자열 모두 허용 */
export function toList(v: unknown): string[] {
  if (Array.isArray(v)) return v.map((x) => toStr(x).trim()).filter(Boolean);
  const s = toStr(v).trim();
  if (!s) return [];
  if (s.startsWith("[")) {
    try {
      return toList(JSON.parse(s));
    } catch {
      /* 쉼표 분리로 진행 */
    }
  }
  return s
    .split(/[,\n]/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function toJson<T>(v: unknown, fallback: T): T {
  if (v === null || v === undefined || v === "") return fallback;
  if (typeof v === "object") return v as T;
  try {
    return JSON.parse(String(v)) as T;
  } catch {
    return fallback;
  }
}
