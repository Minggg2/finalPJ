import { rmSync } from "node:fs";

// 테스트 전용 런타임 데이터(리드·견적·메일함) 초기화
export default function globalSetup() {
  rmSync("data/runtime-e2e", { recursive: true, force: true });
}
