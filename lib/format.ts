// 표기 규칙 (PRD 9장): 금액은 천 단위 쉼표 + "원", 날짜 YYYY.MM.DD

export function won(n: number | null | undefined): string {
  if (n === null || n === undefined) return "별도 협의";
  return `${Math.floor(n).toLocaleString("ko-KR")}원`;
}

export function num(n: number): string {
  return Math.floor(n).toLocaleString("ko-KR");
}

/** 한국 시간 기준 YYYY.MM.DD */
export function ymd(d: Date | string = new Date(), sep = "."): string {
  const date = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return "";
  const k = new Date(date.getTime() + 9 * 3600_000);
  const y = k.getUTCFullYear();
  const m = String(k.getUTCMonth() + 1).padStart(2, "0");
  const day = String(k.getUTCDate()).padStart(2, "0");
  return [y, m, day].join(sep);
}

/** 제안서 바닥글용 "2026. 12. 10" */
export function ymdSpaced(d: Date | string = new Date()): string {
  return ymd(d, ". ");
}

export function ymdhm(d: string): string {
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  const k = new Date(date.getTime() + 9 * 3600_000);
  return `${ymd(date)} ${String(k.getUTCHours()).padStart(2, "0")}:${String(k.getUTCMinutes()).padStart(2, "0")}`;
}

export function addDays(d: Date, days: number): Date {
  return new Date(d.getTime() + days * 86400_000);
}
