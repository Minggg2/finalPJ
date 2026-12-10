import type { Selections } from "./types";

// 고객이 고른 조건은 브라우저 sessionStorage 에만 둔다 (로그인 없음)
const KEY = "kmr.selections";

export function saveSelections(s: Selections) {
  sessionStorage.setItem(KEY, JSON.stringify(s));
}

export function loadSelections(): Selections | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Selections) : null;
  } catch {
    return null;
  }
}
