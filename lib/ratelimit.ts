// 메모리 기반 간이 레이트리밋 (인증코드 발송·인증 시도 횟수).
// 서버리스 인스턴스 간에는 공유되지 않으므로, 견적 요청 횟수 제한은 leads 데이터 기준으로 따로 센다.
const hits = new Map<string, number[]>();

export function allow(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (list.length >= limit) {
    hits.set(key, list);
    return false;
  }
  list.push(now);
  hits.set(key, list);
  return true;
}

export const DAY_MS = 24 * 3600_000;

export function limits() {
  return {
    requestsPerEmail: Number(process.env.RATE_LIMIT_EMAIL_PER_DAY || 3),
    requestsPerIp: Number(process.env.RATE_LIMIT_IP_PER_DAY || 10),
    codeSendsPerEmail: 5,
    codeAttempts: 5,
  };
}
