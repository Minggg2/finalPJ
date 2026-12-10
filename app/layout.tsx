import type { Metadata, Viewport } from "next";
import "./globals.css";
import { demoMode } from "@/lib/demo";

export const metadata: Metadata = {
  title: "KMR 교육 로드맵 & 원클릭 제안서",
  description: "조건만 고르면 우리 회사 맞춤 교육 로드맵과 제안서를 바로 받아보세요. — 한국경영인증원 교육사업센터",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="bg-white font-sans text-ink">
        {demoMode() ? (
          <div className="bg-amber-100 px-4 py-1.5 text-center text-xs text-amber-900">
            시연용 데모입니다 — 입력한 정보는 잠시 후 사라지며 실제 메일은 발송되지 않습니다. 실제 정보를 입력하지 마세요.
          </div>
        ) : null}
        {children}
      </body>
    </html>
  );
}
