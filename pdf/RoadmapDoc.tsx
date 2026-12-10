import React from "react";
import { Document, Image, Line, Page, Svg, Text, View } from "@react-pdf/renderer";
import type { Settings } from "@/lib/master";
import type { PublicCourse, Roadmap } from "@/lib/types";
import { ArrowStep, Logo, RedLabel, SlideFooter, SlideHeader, base, brand, brandAsset, stepColor } from "./common";

/**
 * 고객용 로드맵 제안서 — 16:9 가로형 960×540pt (PRD 9.1). 금액 없음.
 * 입력은 모두 금액이 없는 데이터(PublicCourse 등)만 받는다.
 */
export interface RoadmapDocProps {
  company: string;
  docNo: string;
  date: string;
  settings: Settings;
  needs: { label: string; value: string }[];
  roadmap: Roadmap;
  fields: { label: string; topics: string[] }[];
}

const SIZE: [number, number] = [960, 540];
const pad = { paddingHorizontal: 48, paddingTop: 40, paddingBottom: 48 };
const pair = (v?: string): [string, string] => {
  const [a, ...r] = (v ?? "").split("|");
  return [a ?? "", r.join("|")];
};

const FORMAT_LABEL: Record<string, string> = { onsite: "기업방문", public: "공개", online: "온라인" };

function Body({ children, date, docNo }: { children: React.ReactNode; date: string; docNo: string }) {
  return (
    <Page size={SIZE} style={[base.page, pad]}>
      {children}
      <SlideFooter date={date} docNo={docNo} />
    </Page>
  );
}

function RedLines() {
  const file = brandAsset("cover-line.png");
  if (file) return <Image src={file} style={{ position: "absolute", right: 0, top: 0, width: 520, height: 540 }} />;
  // 원본 그래픽이 없을 때 쓰는 레드 라인 대체 그래픽
  return (
    <Svg width={520} height={540} style={{ position: "absolute", right: 0, top: 0 }}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Line
          key={i}
          x1={140 + i * 46}
          y1={540}
          x2={520}
          y2={120 + i * 52}
          stroke={i % 2 === 0 ? brand.red : brand.brick}
          strokeWidth={i === 2 ? 4 : 1.5}
          strokeOpacity={0.85 - i * 0.1}
        />
      ))}
    </Svg>
  );
}

function Cover({ company, date, settings }: RoadmapDocProps) {
  return (
    <Page size={SIZE} style={base.page} wrap={false}>
      <RedLines />
      <View style={{ padding: 56, height: 540 }}>
      <Logo height={34} />
      <View style={{ marginTop: 110, width: 560 }}>
        <Text style={{ fontSize: 14, color: brand.red, fontWeight: "bold", letterSpacing: 2 }}>
          {settings.slogan || "NEW DAYS, NEW VALUE"}
        </Text>
        <Text style={{ fontSize: 30, fontWeight: "bold", marginTop: 14, lineHeight: 1.35 }}>{company}</Text>
        <Text style={{ fontSize: 30, fontWeight: "bold", lineHeight: 1.35 }}>맞춤형 교육 로드맵 제안서</Text>
        <View style={{ width: 60, height: 4, backgroundColor: brand.red, marginTop: 22 }} />
        <Text style={{ fontSize: 13, color: brand.inkSub, marginTop: 18 }}>제안일 {date}</Text>
      </View>
      <Text style={{ position: "absolute", left: 56, bottom: 40, fontSize: 11, color: brand.inkSub }}>
        {settings.homepage || "www.ikmr.co.kr"}
      </Text>
      </View>
    </Page>
  );
}

function Contents(p: RoadmapDocProps) {
  const items = ["KMR 소개", "맞춤 교육 로드맵", "운영 방안"];
  return (
    <Body date={p.date} docNo={p.docNo}>
      <View style={{ flexDirection: "row", height: 420 }}>
        <View style={{ width: 300, justifyContent: "center" }}>
          <Text style={{ fontSize: 40, fontWeight: "bold", color: brand.red }}>Contents</Text>
          <Text style={{ fontSize: 13, color: brand.inkSub, marginTop: 8 }}>목차</Text>
        </View>
        <View style={{ flex: 1, justifyContent: "center", borderLeftWidth: 1, borderLeftColor: brand.line, paddingLeft: 48 }}>
          {items.map((t, i) => (
            <View key={t} style={{ flexDirection: "row", alignItems: "center", marginVertical: 16 }}>
              <Text style={{ fontSize: 30, fontWeight: "bold", color: brand.red, width: 60 }}>{String(i + 1).padStart(2, "0")}</Text>
              <Text style={{ fontSize: 22, fontWeight: "bold" }}>{t}</Text>
            </View>
          ))}
        </View>
      </View>
    </Body>
  );
}

function About({ settings, date, docNo }: RoadmapDocProps) {
  const pillars = [1, 2, 3].map((i) => pair(settings[`pillar_${i}`]));
  const stats = [1, 2, 3].map((i) => pair(settings[`stat_${i}`]));
  const colors = [brand.red, brand.brick, brand.step3];
  return (
    <Body date={date} docNo={docNo}>
      <SlideHeader title="KMR 소개" en="About KMR" lead={settings.intro_lead} />
      <View style={{ flexDirection: "row", justifyContent: "center", marginTop: 34 }}>
        {pillars.map(([name, desc], i) => (
          <View key={i} style={{ alignItems: "center", marginHorizontal: 26 }}>
            <View
              style={{
                width: 130,
                height: 130,
                borderRadius: 65,
                backgroundColor: colors[i],
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: "#FFFFFF", fontSize: 24, fontWeight: "bold" }}>{name}</Text>
            </View>
            <Text style={{ marginTop: 10, fontSize: 12, color: brand.inkSub }}>{desc}</Text>
          </View>
        ))}
      </View>
      <Text style={{ marginTop: 34, fontSize: 13, fontWeight: "bold" }}>숫자로 증명하는 KMR</Text>
      <View style={{ flexDirection: "row", marginTop: 10, backgroundColor: brand.section, paddingVertical: 16 }}>
        {stats.map(([value, label], i) => (
          <View key={i} style={{ flex: 1, alignItems: "center", borderLeftWidth: i ? 1 : 0, borderLeftColor: brand.line }}>
            <Text style={{ fontSize: 24, fontWeight: "bold", color: brand.red }}>{value}</Text>
            <Text style={{ fontSize: 11, color: brand.inkSub, marginTop: 4 }}>{label}</Text>
          </View>
        ))}
      </View>
      <Text style={{ fontSize: 8, color: "#AAAAAA", marginTop: 6, textAlign: "right" }}>기준일: {settings.stats_base_date}</Text>
    </Body>
  );
}

function Services({ settings, fields, date, docNo }: RoadmapDocProps) {
  const services = [1, 2, 3].map((i) => pair(settings[`service_${i}`]));
  return (
    <Body date={date} docNo={docNo}>
      <SlideHeader title="KMR 교육 서비스" en="Education Service" />
      <View style={{ flexDirection: "row", marginTop: 20 }}>
        {services.map(([name, desc], i) => (
          <View key={i} style={{ flex: 1, backgroundColor: brand.beige, padding: 16, marginRight: i < 2 ? 12 : 0, borderRadius: 4 }}>
            <Text style={{ fontSize: 15, fontWeight: "bold", color: brand.red }}>{name}</Text>
            <Text style={{ fontSize: 11, marginTop: 6, lineHeight: 1.5 }}>{desc}</Text>
          </View>
        ))}
      </View>
      <Text style={{ marginTop: 22, fontSize: 13, fontWeight: "bold" }}>분야별 교육 콘텐츠</Text>
      <View style={{ marginTop: 8 }}>
        {fields.map((f) => (
          <View key={f.label} style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
            <Text style={{ width: 110, fontSize: 11, fontWeight: "bold" }}>{f.label}</Text>
            <View style={{ flex: 1, flexDirection: "row", flexWrap: "wrap" }}>
              {f.topics.map((t) => (
                <Text
                  key={t}
                  style={{ fontSize: 9.5, backgroundColor: brand.beige, paddingVertical: 2, paddingHorizontal: 7, marginRight: 4, marginBottom: 2, borderRadius: 8 }}
                >
                  {t}
                </Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Body>
  );
}

function Needs({ needs, company, date, docNo }: RoadmapDocProps) {
  return (
    <Body date={date} docNo={docNo}>
      <SlideHeader title="고객 요구 분석" en="Needs Analysis" lead={`${company}에서 선택하신 교육 조건을 정리했습니다.`} />
      <View style={{ marginTop: 20 }}>
        {needs.map((n, i) => (
          <View
            key={n.label}
            style={{ flexDirection: "row", alignItems: "center", paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: brand.line }}
          >
            <Text style={{ width: 44, fontSize: 18, fontWeight: "bold", color: brand.red }}>{String(i + 1).padStart(2, "0")}</Text>
            <Text style={{ width: 150, fontSize: 13, fontWeight: "bold" }}>{n.label}</Text>
            <Text style={{ flex: 1, fontSize: 12, color: brand.ink }}>{n.value || "-"}</Text>
          </View>
        ))}
      </View>
    </Body>
  );
}

function RoadmapPage({ roadmap, date, docNo, settings }: RoadmapDocProps) {
  const n = roadmap.stages.length;
  const width = n > 0 ? (864 - (n - 1) * 6) / n : 864;
  return (
    <Body date={date} docNo={docNo}>
      <SlideHeader title="맞춤 교육 로드맵" en="Roadmap" lead="기초 → 심화 → 적용 단계로 역량을 체계적으로 쌓는 맞춤 로드맵입니다." />
      {roadmap.consult ? (
        <View style={{ marginTop: 40, backgroundColor: brand.beige, padding: 28 }}>
          <Text style={{ fontSize: 18, fontWeight: "bold", color: brand.red }}>맞춤 설계 상담 필요</Text>
          <Text style={{ fontSize: 12, marginTop: 8, lineHeight: 1.6 }}>
            선택하신 조건에 꼭 맞는 기성 과정이 없어, 담당자가 귀사 상황에 맞춘 과정을 직접 설계해 제안드립니다.
            {"\n"}문의: {settings.center_name} {settings.contact_phone} / {settings.contact_email}
          </Text>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: "row", marginTop: 24 }}>
            {roadmap.stages.map((s, i) => {
              const c = stepColor(i, n);
              return (
                <View key={s.stage} style={{ marginRight: i < n - 1 ? 6 : 0 }}>
                  <ArrowStep index={s.stage} label={`${s.title} 단계`} color={c.bg} textColor={c.fg} width={width} />
                </View>
              );
            })}
          </View>
          <View style={{ flexDirection: "row", marginTop: 12 }}>
            {roadmap.stages.map((s, i) => (
              <View key={s.stage} style={{ width, marginRight: i < n - 1 ? 6 : 0, paddingHorizontal: 14 }}>
                <Text style={{ fontSize: 10.5, color: brand.inkSub, lineHeight: 1.5, minHeight: 34 }}>{s.goal}</Text>
                {s.courses.map((c) => (
                  <View key={c.course_id} style={{ marginTop: 8, borderLeftWidth: 3, borderLeftColor: brand.red, paddingLeft: 8 }}>
                    <Text style={{ fontSize: 12, fontWeight: "bold", lineHeight: 1.4 }}>{c.name}</Text>
                    <Text style={{ fontSize: 9.5, color: brand.inkSub, marginTop: 2 }}>
                      {c.category_label} · {c.hours}시간
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        </>
      )}
    </Body>
  );
}

function CourseDetail({ course, date, docNo }: { course: PublicCourse; date: string; docNo: string }) {
  const keyValues = course.objectives.slice(0, 3);
  return (
    <Page size={SIZE} style={[base.page, { flexDirection: "row" }]}>
      <View style={{ width: 290, backgroundColor: brand.beige, paddingHorizontal: 36, paddingTop: 48 }}>
        <Logo height={22} />
        <Text style={{ marginTop: 40, fontSize: 11, color: brand.red, fontWeight: "bold", letterSpacing: 2 }}>
          {`STEP ${course.stage}`}
        </Text>
        <Text style={{ marginTop: 6, fontSize: 18, fontWeight: "bold", lineHeight: 1.4 }}>{course.name}</Text>
        <Text style={{ marginTop: 28, fontSize: 14, fontWeight: "bold", color: brand.red }}>KEY VALUE</Text>
        {keyValues.map((k) => (
          <View key={k} style={{ flexDirection: "row", marginTop: 10 }}>
            <Text style={{ color: brand.red, fontWeight: "bold", marginRight: 6 }}>✓</Text>
            <Text style={{ flex: 1, fontSize: 11.5, lineHeight: 1.4 }}>{k}</Text>
          </View>
        ))}
      </View>
      <View style={{ flex: 1, backgroundColor: brand.section, padding: 28, paddingBottom: 48 }}>
        <View style={{ backgroundColor: "#FFFFFF", padding: 22, flex: 1 }}>
          <RedLabel>교육 목표</RedLabel>
          <Text style={{ fontSize: 11.5, lineHeight: 1.6 }}>{course.summary}</Text>
          <View style={{ flexDirection: "row", marginTop: 8 }}>
            <Text style={{ fontSize: 10, color: brand.inkSub, marginRight: 16 }}>대상: {course.targets.join(", ")}</Text>
            <Text style={{ fontSize: 10, color: brand.inkSub, marginRight: 16 }}>시간: {course.hours}시간</Text>
            <Text style={{ fontSize: 10, color: brand.inkSub }}>형태: {course.formats.map((f) => FORMAT_LABEL[f]).join("·")}</Text>
          </View>

          <View style={{ marginTop: 16 }}>
            <RedLabel>커리큘럼</RedLabel>
            <View style={{ borderTopWidth: 1.5, borderTopColor: brand.ink }}>
              <View style={{ flexDirection: "row", backgroundColor: brand.section, paddingVertical: 5 }}>
                <Text style={{ width: 36, fontSize: 9.5, fontWeight: "bold", textAlign: "center" }}>No</Text>
                <Text style={{ flex: 1, fontSize: 9.5, fontWeight: "bold" }}>모듈</Text>
                <Text style={{ width: 60, fontSize: 9.5, fontWeight: "bold", textAlign: "center" }}>시간</Text>
              </View>
              {course.curriculum.map((m, i) => (
                <View key={i} style={{ flexDirection: "row", paddingVertical: 5, borderBottomWidth: 0.5, borderBottomColor: brand.line }}>
                  <Text style={{ width: 36, fontSize: 10, textAlign: "center", color: brand.inkSub }}>{i + 1}</Text>
                  <Text style={{ flex: 1, fontSize: 10 }}>{m.module}</Text>
                  <Text style={{ width: 60, fontSize: 10, textAlign: "center" }}>{m.hours}h</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={{ marginTop: 14 }}>
            <RedLabel>기대효과</RedLabel>
            <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
              {course.expected_effects.map((e) => (
                <Text key={e} style={{ fontSize: 10, backgroundColor: brand.beige, paddingVertical: 3, paddingHorizontal: 8, marginRight: 6, marginBottom: 4 }}>
                  {e}
                </Text>
              ))}
            </View>
          </View>
        </View>
      </View>
      <SlideFooter date={date} docNo={docNo} />
    </Page>
  );
}

const PROCESS = [
  ["상담", "교육 니즈와 현업 과제를 듣고 목표를 정합니다."],
  ["과정 설계", "대상·수준에 맞춰 커리큘럼과 일정을 설계합니다."],
  ["교육 운영", "전문 강사가 현장 사례 중심으로 운영합니다."],
  ["평가", "수료 평가와 만족도·학습 효과를 측정합니다."],
  ["사후관리", "결과 보고와 후속 과정·현업 적용을 지원합니다."],
] as const;

function Operations({ date, docNo }: RoadmapDocProps) {
  const width = (864 - 4 * 6) / 5;
  return (
    <Body date={date} docNo={docNo}>
      <SlideHeader title="운영 방안" en="Process" lead="상담부터 사후관리까지 한 번에 책임지는 5단계 운영 체계입니다." />
      <View style={{ flexDirection: "row", marginTop: 40 }}>
        {PROCESS.map(([label], i) => {
          const c = stepColor(i, 5);
          return (
            <View key={label} style={{ marginRight: i < 4 ? 6 : 0 }}>
              <ArrowStep index={i + 1} label={label} color={c.bg} textColor={c.fg} width={width} />
            </View>
          );
        })}
      </View>
      <View style={{ flexDirection: "row", marginTop: 14 }}>
        {PROCESS.map(([label, desc], i) => (
          <Text key={label} style={{ width, marginRight: i < 4 ? 6 : 0, paddingHorizontal: 14, fontSize: 11, lineHeight: 1.5, color: brand.inkSub }}>
            {desc}
          </Text>
        ))}
      </View>
    </Body>
  );
}

function Closing({ settings, date, docNo }: RoadmapDocProps) {
  return (
    <Page size={SIZE} style={base.page} wrap={false}>
      <RedLines />
      <View style={{ padding: 56, height: 540 }}>
      <Logo height={30} />
      <Text style={{ marginTop: 110, fontSize: 24, fontWeight: "bold", width: 520, lineHeight: 1.45 }}>
        {settings.closing_message || "한국경영인증원은 고객의 도전과 혁신을 함께하겠습니다."}
      </Text>
      <View style={{ marginTop: 34 }}>
        {[
          ["담당", `${settings.center_name ?? ""} ${settings.contact_name ?? ""}`],
          ["연락처", settings.contact_phone],
          ["이메일", settings.contact_email],
          ["홈페이지", settings.homepage],
          ["블로그", settings.blog],
          ["유튜브", settings.youtube],
        ].map(([k, v]) => (
          <View key={k} style={{ flexDirection: "row", marginBottom: 5 }}>
            <Text style={{ width: 70, fontSize: 11, color: brand.red, fontWeight: "bold" }}>{k}</Text>
            <Text style={{ fontSize: 11 }}>{v}</Text>
          </View>
        ))}
      </View>
      </View>
      <SlideFooter date={date} docNo={docNo} />
    </Page>
  );
}

export function RoadmapDoc(p: RoadmapDocProps) {
  const courses = p.roadmap.stages.flatMap((s) => s.courses);
  return (
    <Document title={`${p.company} 맞춤형 교육 로드맵 제안서`} author="한국경영인증원" language="ko">
      <Cover {...p} />
      <Contents {...p} />
      <About {...p} />
      <Services {...p} />
      <Needs {...p} />
      <RoadmapPage {...p} />
      {courses.map((c) => (
        <CourseDetail key={c.course_id} course={c} date={p.date} docNo={p.docNo} />
      ))}
      <Operations {...p} />
      <Closing {...p} />
    </Document>
  );
}
