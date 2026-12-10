import { describe, expect, it } from "vitest";
import { mkdirSync, writeFileSync } from "node:fs";
import React from "react";
import { Document, Page, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { registerFonts } from "@/pdf/fonts";

// T-09 사전 점검: 한글·특수문자·긴 회사명 (결과 PDF는 tests/output 에서 눈으로 확인)
const LONG_COMPANY = "주식회사한국글로벌스마트제조혁신품질경영컨설팅그룹홀딩스·파트너스(→ESG%)";

describe("PDF 한글 폰트", () => {
  it("한글·특수문자·긴 회사명이 들어간 PDF 생성", async () => {
    registerFonts();
    const buf = await renderToBuffer(
      <Document>
        <Page size="A4" style={{ fontFamily: "Pretendard", padding: 40, fontSize: 12 }}>
          <Text style={{ fontWeight: "bold", fontSize: 20 }}>한글 굵은 제목 테스트 (Bold)</Text>
          <Text>본문 일반 글씨: 가나다라마바사 아자차카타파하 · → ㎝ % ‘따옴표’ “큰따옴표” ※ ① ② ③</Text>
          <View style={{ width: 200, borderWidth: 1, padding: 6, marginTop: 10 }}>
            <Text>{LONG_COMPANY}</Text>
          </View>
          <View style={{ flexDirection: "row", marginTop: 10, borderWidth: 1 }}>
            <Text style={{ width: 120, padding: 4, borderRightWidth: 1 }}>표 셀: 과정명</Text>
            <Text style={{ flex: 1, padding: 4 }}>ISO 9001:2015 내부심사원 양성과정 → 심화 과정 (16시간, 100%)</Text>
          </View>
        </Page>
      </Document>,
    );
    expect(buf.length).toBeGreaterThan(1000);
    mkdirSync("tests/output", { recursive: true });
    writeFileSync("tests/output/font-test.pdf", buf);
  });
});
