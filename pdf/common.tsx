import fs from "node:fs";
import path from "node:path";
import React from "react";
import { Image, Polygon, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { brand } from "@/lib/brand";

export { brand };

/** public/brand/ 에 원본 파일이 있으면 사용 (logo.png, stamp.png, cover-line.png) */
export function brandAsset(name: string): string | null {
  const p = path.join(process.cwd(), "public", "brand", name);
  return fs.existsSync(p) ? p : null;
}

export const base = StyleSheet.create({
  page: { fontFamily: "Pretendard", color: brand.ink, backgroundColor: brand.page, fontSize: 11 },
  bold: { fontWeight: "bold" },
  sub: { color: brand.inkSub },
});

/** KMR 로고 — 원본 이미지가 없으면 텍스트 로고로 대체 */
export function Logo({ height = 28 }: { height?: number }) {
  const file = brandAsset("logo.png");
  if (file) return <Image src={file} style={{ height }} />;
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-end" }}>
      <Text style={{ fontSize: height, fontWeight: "bold", color: brand.red, lineHeight: 1 }}>KMR</Text>
      <Text style={{ fontSize: height * 0.36, color: brand.inkSub, marginLeft: 6, marginBottom: 2 }}>한국경영인증원</Text>
    </View>
  );
}

/** 16:9 본문 페이지 공통 머리: 빨간 세로 탭 + 빨간 굵은 제목 + 알약형 영문 부제 + 리드 문장 */
export function SlideHeader({ title, en, lead }: { title: string; en: string; lead?: React.ReactNode }) {
  return (
    <View>
      <View style={{ position: "absolute", left: -48, top: 2, width: 10, height: 34, backgroundColor: brand.red }} />
      <View style={{ flexDirection: "row", alignItems: "center" }}>
        <Text style={{ fontSize: 26, fontWeight: "bold", color: brand.red }}>{title}</Text>
        <Text
          style={{
            marginLeft: 12,
            fontSize: 10,
            color: brand.inkSub,
            borderWidth: 1,
            borderColor: "#BBBBBB",
            borderRadius: 10,
            paddingVertical: 3,
            paddingHorizontal: 10,
          }}
        >
          {en}
        </Text>
      </View>
      {lead ? <Text style={{ marginTop: 10, fontSize: 13, lineHeight: 1.5, color: brand.ink }}>{lead}</Text> : null}
    </View>
  );
}

/** 바닥글: 왼쪽 "제안일 [문서번호]", 오른쪽 페이지 번호 (연한 회색 작은 글씨) */
export function SlideFooter({ date, docNo }: { date: string; docNo: string }) {
  return (
    <View
      fixed
      style={{ position: "absolute", left: 48, right: 48, bottom: 18, flexDirection: "row", justifyContent: "space-between" }}
    >
      <Text style={{ fontSize: 8, color: "#AAAAAA" }}>
        {date} [{docNo}]
      </Text>
      <Text style={{ fontSize: 8, color: "#AAAAAA" }} render={({ pageNumber }) => String(pageNumber)} />
    </View>
  );
}

/** 번호 원 + 오각형 화살표 */
export function ArrowStep({
  index,
  label,
  color,
  textColor,
  width,
  height = 56,
}: {
  index: number;
  label: string;
  color: string;
  textColor: string;
  width: number;
  height?: number;
}) {
  const tip = 18;
  return (
    <View style={{ width, height, position: "relative" }}>
      <Svg width={width} height={height} style={{ position: "absolute", left: 0, top: 0 }}>
        <Polygon
          points={`0,0 ${width - tip},0 ${width},${height / 2} ${width - tip},${height} 0,${height} ${tip},${height / 2}`}
          fill={color}
        />
      </Svg>
      <View
        style={{
          position: "absolute",
          left: tip + 4,
          right: tip,
          top: 0,
          bottom: 0,
          flexDirection: "row",
          alignItems: "center",
        }}
      >
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: "#FFFFFF",
            alignItems: "center",
            justifyContent: "center",
            marginRight: 6,
          }}
        >
          <Text style={{ fontSize: 10, fontWeight: "bold", color: brand.red }}>{index}</Text>
        </View>
        <Text style={{ fontSize: 12, fontWeight: "bold", color: textColor }}>{label}</Text>
      </View>
    </View>
  );
}

/** 빨간 라벨 박스 */
export function RedLabel({ children }: { children: string }) {
  return (
    <View style={{ alignSelf: "flex-start", backgroundColor: brand.red, paddingVertical: 3, paddingHorizontal: 8, marginBottom: 6 }}>
      <Text style={{ color: "#FFFFFF", fontSize: 10, fontWeight: "bold" }}>{children}</Text>
    </View>
  );
}

/** 단계 색 (밝음 → 진함) */
export function stepColor(i: number, n: number): { bg: string; fg: string } {
  const palette = [
    { bg: brand.step1, fg: brand.ink },
    { bg: brand.step2, fg: brand.ink },
    { bg: brand.step3, fg: "#FFFFFF" },
  ];
  if (n <= 3) return palette[Math.min(i + (3 - n), 2)];
  // 5칸 이상: 밝은색 → 진한색 보간
  const mix = (a: string, b: string, t: number) => {
    const p = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16));
    const [x, y] = [p(a), p(b)];
    return `#${x.map((v, j) => Math.round(v + (y[j] - v) * t).toString(16).padStart(2, "0")).join("")}`;
  };
  const t = i / (n - 1);
  const bg = t < 0.5 ? mix(brand.step1, brand.step2, t * 2) : mix(brand.step2, brand.step3, (t - 0.5) * 2);
  return { bg, fg: t > 0.7 ? "#FFFFFF" : brand.ink };
}
