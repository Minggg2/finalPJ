import { defineConfig } from "@playwright/test";

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: `http://localhost:${PORT}`,
    // 로컬에 설치된 Edge/Chrome 사용 (브라우저 별도 다운로드 불필요)
    channel: process.env.PW_CHANNEL ?? "msedge",
  },
  webServer: {
    command: `npx next start -p ${PORT}`,
    port: PORT,
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      ADMIN_PASSWORD: "test-admin-pw",
      SESSION_SECRET: "e2e-session-secret-0123456789abcdef",
      DATA_DIR: "data/runtime-e2e",
      // 테스트 서버는 http://localhost 이므로 Secure 쿠키를 끈다
      ALLOW_INSECURE_COOKIE: "1",
      RESEND_API_KEY: "",
      GOOGLE_SHEET_ID: "",
    },
  },
});
