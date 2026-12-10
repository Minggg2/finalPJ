import React from "react";
import { Document, Image, Page, Text, View } from "@react-pdf/renderer";
import type { QuoteDocModel } from "@/lib/quotes";
import { num } from "@/lib/format";
import { Logo, base, brand, brandAsset } from "./common";

/**
 * 고객용 견적서 — A4 세로 (PRD 9.1).
 * 입력은 QuoteDocModel 하나뿐이며, 이 모델에는 시간당 단가·인원 계수·원가가 없다 (T-08).
 */

const KOR_DIGITS = ["", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
const KOR_UNITS = ["", "십", "백", "천"];
const KOR_BIG = ["", "만", "억", "조"];

/** 금액 한글 표기 (일금 삼백팔만원정) */
export function koreanAmount(n: number): string {
  if (n === 0) return "영";
  let out = "";
  let group = 0;
  let v = Math.floor(n);
  while (v > 0) {
    const chunk = v % 10000;
    if (chunk > 0) {
      let s = "";
      String(chunk)
        .padStart(4, "0")
        .split("")
        .forEach((d, i) => {
          const digit = Number(d);
          if (digit) s += (digit === 1 && i < 3 ? "" : KOR_DIGITS[digit]) + KOR_UNITS[3 - i];
        });
      out = s + KOR_BIG[group] + out;
    }
    v = Math.floor(v / 10000);
    group++;
  }
  return out;
}

const cell = { paddingVertical: 6, paddingHorizontal: 6, fontSize: 10 } as const;

function Row({ cols, bold, bg }: { cols: [string, string, string, string, string]; bold?: boolean; bg?: string }) {
  const w = [30, undefined, 60, 50, 100];
  return (
    <View style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#CCCCCC", backgroundColor: bg }}>
      {cols.map((c, i) => (
        <Text
          key={i}
          style={[
            cell,
            w[i] ? { width: w[i] } : { flex: 1 },
            { textAlign: i === 1 ? "left" : i === 4 ? "right" : "center" },
            bold ? { fontWeight: "bold" } : {},
          ]}
        >
          {c}
        </Text>
      ))}
    </View>
  );
}

function Stamp({ name }: { name: string }) {
  const file = brandAsset("stamp.png");
  if (file) return <Image src={file} style={{ width: 54, height: 54 }} />;
  return (
    <View
      style={{
        width: 54,
        height: 54,
        borderRadius: 27,
        borderWidth: 2,
        borderColor: brand.red,
        alignItems: "center",
        justifyContent: "center",
        opacity: 0.8,
      }}
    >
      <Text style={{ fontSize: 7.5, color: brand.red, fontWeight: "bold", textAlign: "center" }}>{name}</Text>
      <Text style={{ fontSize: 7, color: brand.red, textAlign: "center" }}>(직인)</Text>
    </View>
  );
}

export function QuoteDoc({ m }: { m: QuoteDocModel }) {
  return (
    <Document title={`견적서 ${m.docNo}`} author={m.supplier.name} language="ko">
      <Page size="A4" style={[base.page, { padding: 44, fontSize: 10 }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end" }}>
          <Logo height={24} />
          <View style={{ alignItems: "flex-end" }}>
            <Text style={{ fontSize: 9, color: brand.inkSub }}>문서번호 {m.docNo}</Text>
            <Text style={{ fontSize: 9, color: brand.inkSub, marginTop: 2 }}>발행일 {m.issueDate}</Text>
          </View>
        </View>
        <View style={{ height: 3, backgroundColor: brand.red, marginTop: 10 }} />
        <Text style={{ fontSize: 26, fontWeight: "bold", textAlign: "center", marginTop: 22, letterSpacing: 12 }}>견적서</Text>

        <View style={{ flexDirection: "row", marginTop: 22 }}>
          <View style={{ flex: 1, paddingRight: 16 }}>
            <Text style={{ fontSize: 15, fontWeight: "bold", lineHeight: 1.4 }}>{m.recipient.company} 귀중</Text>
            <Text style={{ marginTop: 4, color: brand.inkSub }}>
              {m.recipient.dept ? `${m.recipient.dept} ` : ""}
              {m.recipient.name} 님
            </Text>
            <Text style={{ marginTop: 14, lineHeight: 1.6 }}>아래와 같이 교육 견적을 드립니다.</Text>
            <Text style={{ marginTop: 2, color: brand.inkSub }}>유효기간: {m.validUntil}까지</Text>
          </View>
          <View style={{ width: 250, borderWidth: 1, borderColor: "#BBBBBB" }}>
            {[
              ["공급자", m.supplier.name],
              ["사업자번호", m.supplier.bizRegNo],
              ["대표자", m.supplier.ceo],
              ["주소", m.supplier.address],
              ["담당", `${m.supplier.center} ${m.supplier.phone}`],
              ["이메일", m.supplier.email],
            ].map(([k, v], i) => (
              <View key={k} style={{ flexDirection: "row", borderTopWidth: i ? 0.5 : 0, borderTopColor: "#CCCCCC" }}>
                <Text style={{ width: 62, padding: 4, fontSize: 8.5, backgroundColor: brand.section, color: brand.inkSub }}>{k}</Text>
                <Text style={{ flex: 1, padding: 4, fontSize: 8.5 }}>{v}</Text>
              </View>
            ))}
            <View style={{ position: "absolute", right: 8, top: 4 }}>
              <Stamp name={m.supplier.name} />
            </View>
          </View>
        </View>

        <View style={{ flexDirection: "row", marginTop: 20, backgroundColor: brand.beige, padding: 10, alignItems: "center" }}>
          <Text style={{ fontWeight: "bold", width: 140 }}>합계금액 (부가세 포함)</Text>
          <Text style={{ flex: 1, fontSize: 13, fontWeight: "bold", color: brand.red }}>
            일금 {koreanAmount(m.total)}원정 (₩{num(m.total)})
          </Text>
        </View>

        <View style={{ marginTop: 14, borderTopWidth: 1.5, borderTopColor: brand.ink }}>
          <Row cols={["No", "과정명", "교육시간", "차수", "금액(원)"]} bold bg={brand.section} />
          {m.lines.map((l, i) => (
            <Row key={i} cols={[String(i + 1), l.name, `${l.hours}시간`, `${l.sessions}`, num(l.amount)]} />
          ))}
          <Row cols={["", "교재비", "", "", num(m.materialFee)]} />
          {m.discount > 0 ? <Row cols={["", "할인", "", "", `-${num(m.discount)}`]} /> : null}
          <Row cols={["", "공급가액 (부가세 별도)", "", "", num(m.supply)]} bold />
          <Row cols={["", "부가세 (10%)", "", "", num(m.vat)]} />
          <Row cols={["", "합계 (부가세 포함)", "", "", num(m.total)]} bold bg={brand.beige} />
        </View>

        <View style={{ marginTop: 16 }}>
          <Text style={{ fontWeight: "bold", marginBottom: 4 }}>비고</Text>
          <Text style={{ color: brand.inkSub, lineHeight: 1.6 }}>
            • 본 견적의 유효기간은 {m.validUntil}까지입니다.{"\n"}• 교육 일정·장소·인원 변경 시 금액이 달라질 수 있습니다.
            {m.note ? `\n• ${m.note}` : ""}
          </Text>
        </View>

        <Text
          fixed
          style={{ position: "absolute", bottom: 24, left: 44, right: 44, fontSize: 8, color: "#AAAAAA", textAlign: "center" }}
        >
          {m.supplier.name} · {m.docNo}
        </Text>
      </Page>
    </Document>
  );
}
