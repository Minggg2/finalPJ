import "server-only";

/**
 * 시연용 배포 모드 (DEMO_MODE=1). 메일 발송 키가 없을 때만 의미가 있다.
 * - 인증코드를 화면에 바로 보여 준다 (실제 메일 발송 대신)
 * - 상단에 '시연용' 안내 띠를 표시한다
 * 운영 배포에서는 DEMO_MODE 를 넣지 않는다.
 */
export function demoMode(): boolean {
  return process.env.DEMO_MODE === "1";
}
