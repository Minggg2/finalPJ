import React from "react";
import { Document, Page, Text, View } from "@react-pdf/renderer";
import { num } from "@/lib/format";
import type { BudgetLine } from "@/lib/types";
import { Logo, base, brand } from "./common";

/** 내부 결재용 예(결)산서 — A4 세로. 결산 열은 2차(F-11)용으로 비워 둔다. */
export interface BudgetDocProps {
  docNo: string;
  company: string;
  courses: { name: string; hours: number; sessions: number }[];
  headcount: number;
  formatLabel: string;
  revenue: number;
  vat: number;
  items: BudgetLine[];
  costTotal: number;
  margin: number;
  marginRate: number;
  author: string;
  date: string;
}

const th = { padding: 5, fontSize: 9, fontWeight: "bold", backgroundColor: brand.section } as const;
const td = { padding: 5, fontSize: 9 } as const;

function Line({ label, basis, budget, bold, bg }: { label: string; basis?: string; budget: string; bold?: boolean; bg?: string }) {
  return (
    <View style={{ flexDirection: "row", borderBottomWidth: 0.5, borderBottomColor: "#CCCCCC", backgroundColor: bg }}>
      <Text style={[td, { width: 110 }, bold ? { fontWeight: "bold" } : {}]}>{label}</Text>
      <Text style={[td, { flex: 1, color: brand.inkSub, fontSize: 8 }]}>{basis ?? ""}</Text>
      <Text style={[td, { width: 85, textAlign: "right" }, bold ? { fontWeight: "bold" } : {}]}>{budget}</Text>
      <Text style={[td, { width: 70, textAlign: "right" }]} />
      <Text style={[td, { width: 60, textAlign: "right" }]} />
    </View>
  );
}

function Head() {
  return (
    <View style={{ flexDirection: "row", borderTopWidth: 1.5, borderTopColor: brand.ink }}>
      <Text style={[th, { width: 110 }]}>항목</Text>
      <Text style={[th, { flex: 1 }]}>산출 근거</Text>
      <Text style={[th, { width: 85, textAlign: "right" }]}>예산(원)</Text>
      <Text style={[th, { width: 70, textAlign: "right" }]}>결산(원)</Text>
      <Text style={[th, { width: 60, textAlign: "right" }]}>차이</Text>
    </View>
  );
}

export function BudgetDoc(p: BudgetDocProps) {
  return (
    <Document title={`예(결)산서 ${p.docNo}`} author="한국경영인증원" language="ko">
      <Page size="A4" style={[base.page, { padding: 40, fontSize: 10 }]}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
          <View>
            <Logo height={20} />
            <Text style={{ fontSize: 20, fontWeight: "bold", marginTop: 14 }}>교육 예(결)산서</Text>
            <Text style={{ fontSize: 8.5, color: brand.red, marginTop: 4 }}>내부 결재용 · 외부 반출 금지</Text>
          </View>
          <View style={{ flexDirection: "row", borderWidth: 1, borderColor: "#999999" }}>
            {["담당", "팀장", "센터장"].map((r, i) => (
              <View key={r} style={{ width: 58, borderLeftWidth: i ? 1 : 0, borderLeftColor: "#999999" }}>
                <Text style={{ fontSize: 8.5, textAlign: "center", padding: 3, backgroundColor: brand.section }}>{r}</Text>
                <View style={{ height: 40, borderTopWidth: 1, borderTopColor: "#999999" }} />
              </View>
            ))}
          </View>
        </View>

        <View style={{ marginTop: 18, borderWidth: 0.5, borderColor: "#BBBBBB" }}>
          {[
            ["고객사", p.company, "견적번호", p.docNo],
            ["교육 형태", p.formatLabel, "인원", `${p.headcount}명`],
            ["작성자", p.author, "작성일", p.date],
          ].map((r, i) => (
            <View key={i} style={{ flexDirection: "row", borderTopWidth: i ? 0.5 : 0, borderTopColor: "#BBBBBB" }}>
              <Text style={[th, { width: 70 }]}>{r[0]}</Text>
              <Text style={[td, { flex: 1 }]}>{r[1]}</Text>
              <Text style={[th, { width: 70 }]}>{r[2]}</Text>
              <Text style={[td, { flex: 1 }]}>{r[3]}</Text>
            </View>
          ))}
          <View style={{ flexDirection: "row", borderTopWidth: 0.5, borderTopColor: "#BBBBBB" }}>
            <Text style={[th, { width: 70 }]}>과정</Text>
            <Text style={[td, { flex: 1 }]}>{p.courses.map((c) => `${c.name} (${c.hours}시간 × ${c.sessions}차수)`).join("\n")}</Text>
          </View>
        </View>

        <Text style={{ fontSize: 11, fontWeight: "bold", marginTop: 18, marginBottom: 6 }}>1. 매출</Text>
        <Head />
        <Line label="교육 매출" basis="확정 견적 공급가액 (부가세 제외)" budget={num(p.revenue)} bold />
        <Line label="부가세" basis="별도 (매출 미포함)" budget={num(p.vat)} />

        <Text style={{ fontSize: 11, fontWeight: "bold", marginTop: 18, marginBottom: 6 }}>2. 원가</Text>
        <Head />
        {p.items.map((l) => (
          <Line key={l.key} label={l.label} basis={l.basis} budget={num(l.amount)} />
        ))}
        <Line label="원가 합계" budget={num(p.costTotal)} bold bg={brand.beige} />

        <Text style={{ fontSize: 11, fontWeight: "bold", marginTop: 18, marginBottom: 6 }}>3. 손익</Text>
        <Head />
        <Line label="마진" basis="매출 − 원가 합계" budget={num(p.margin)} bold />
        <Line label="마진율" basis="마진 ÷ 매출" budget={`${p.marginRate.toFixed(1)}%`} bold />

        <Text style={{ position: "absolute", bottom: 22, left: 40, right: 40, fontSize: 8, color: "#AAAAAA", textAlign: "center" }} fixed>
          한국경영인증원 교육사업센터 · 내부 문서 · {p.docNo}
        </Text>
      </Page>
    </Document>
  );
}
