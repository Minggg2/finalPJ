import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // react-pdf는 Node 런타임에서 그대로 실행 (번들링 제외)
  serverExternalPackages: ["@react-pdf/renderer", "pdfkit"],
  // PDF 생성 라우트에 한글 폰트·브랜드 이미지 포함 (Vercel 서버리스)
  outputFileTracingIncludes: {
    // pdfkit 은 표준 글꼴(Helvetica 등)·색상 프로필을 동적 require 로 읽어 자동 추적되지 않는다
    "/api/**": ["./public/fonts/**", "./public/brand/**", "./data/*.json", "./node_modules/pdfkit/js/**"],
    // 페이지에서도 마스터 JSON(설정·과정)을 읽는다
    "/**": ["./data/*.json"],
  },
};

export default nextConfig;
