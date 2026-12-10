import "server-only";
import PptxGenJS from "pptxgenjs";
import { getOptions, getSettings, type Settings } from "@/lib/master";
import { brand } from "@/lib/brand";
import { ymdSpaced } from "@/lib/format";
import type { PublicCourse } from "@/lib/types";
import { brandAsset, stepColor } from "./common";
import { fieldContents, needsSummary, type ProposalInput } from "./render";

/**
 * 관리자용 로드맵 제안서 PPT (수정 가능한 텍스트·표·도형). PDF(RoadmapDoc)와 같은 페이지 구성.
 * 좌표는 PDF 와 같은 960×540pt 기준으로 쓰고 인치로 바꾼다. 금액은 넣지 않는다.
 */
const FONT = "Malgun Gothic"; // 받는 PC에 Pretendard 가 없어도 깨지지 않도록 기본 한글 글꼴 사용
const IN = (pt: number) => pt / 72;
const C = (hex: string) => hex.replace("#", "").toUpperCase();
const FORMAT_LABEL: Record<string, string> = { onsite: "기업방문", public: "공개", online: "온라인" };
const pair = (v?: string): [string, string] => {
  const [a, ...r] = (v ?? "").split("|");
  return [a ?? "", r.join("|")];
};

type Slide = ReturnType<PptxGenJS["addSlide"]>;
type TextOpts = PptxGenJS.TextPropsOptions;

function text(slide: Slide, t: string | PptxGenJS.TextProps[], x: number, y: number, w: number, h: number, o: TextOpts = {}) {
  slide.addText(t, {
    x: IN(x),
    y: IN(y),
    w: IN(w),
    h: IN(h),
    fontFace: FONT,
    fontSize: 11,
    color: C(brand.ink),
    margin: 0,
    valign: "top",
    ...o,
  });
}

function rect(pptx: PptxGenJS, slide: Slide, x: number, y: number, w: number, h: number, fill: string, o: Partial<PptxGenJS.ShapeProps> = {}) {
  slide.addShape(pptx.ShapeType.rect, { x: IN(x), y: IN(y), w: IN(w), h: IN(h), fill: { color: C(fill) }, line: { type: "none" }, ...o });
}

function logo(slide: Slide, x: number, y: number, height: number) {
  const file = brandAsset("logo.png");
  if (file) {
    slide.addImage({ path: file, x: IN(x), y: IN(y), h: IN(height), w: IN(height * 3), sizing: { type: "contain", w: IN(height * 3), h: IN(height) } });
    return;
  }
  text(
    slide,
    [
      { text: "KMR", options: { fontSize: height, bold: true, color: C(brand.red) } },
      { text: "  한국경영인증원", options: { fontSize: Math.max(8, height * 0.36), color: C(brand.inkSub) } },
    ],
    x,
    y,
    320,
    height * 1.3,
    { valign: "bottom" },
  );
}

function header(pptx: PptxGenJS, slide: Slide, title: string, en: string, lead?: string) {
  rect(pptx, slide, 0, 42, 10, 34, brand.red);
  text(slide, title, 48, 38, 520, 40, { fontSize: 26, bold: true, color: C(brand.red), valign: "middle" });
  slide.addText(en, {
    shape: pptx.ShapeType.roundRect,
    rectRadius: 0.12,
    x: IN(48 + title.length * 26 + 14),
    y: IN(48),
    w: IN(Math.max(90, en.length * 6.5 + 24)),
    h: IN(20),
    fontFace: FONT,
    fontSize: 10,
    color: C(brand.inkSub),
    align: "center",
    valign: "middle",
    line: { color: "BBBBBB", width: 0.75 },
    margin: 0,
  });
  if (lead) text(slide, lead, 48, 86, 864, 24, { fontSize: 13 });
}

function footer(slide: Slide, date: string, docNo: string) {
  text(slide, `${date}  [${docNo}]`, 48, 512, 400, 14, { fontSize: 8, color: "999999" });
  slide.slideNumber = { x: IN(880), y: IN(510), w: IN(40), h: IN(16), fontFace: FONT, fontSize: 8, color: "999999", align: "right" };
}

function arrowRow(pptx: PptxGenJS, slide: Slide, labels: string[], y: number, total = 864) {
  const n = labels.length;
  const width = n > 0 ? (total - (n - 1) * 6) / n : total;
  labels.forEach((label, i) => {
    const c = stepColor(i, n);
    slide.addText(
      [
        { text: String(i + 1).padStart(2, "0") + "  ", options: { bold: true, fontSize: 18 } },
        { text: label, options: { bold: true, fontSize: 13 } },
      ],
      {
        shape: i === 0 ? pptx.ShapeType.homePlate : pptx.ShapeType.chevron,
        x: IN(48 + i * (width + 6)),
        y: IN(y),
        w: IN(width),
        h: IN(54),
        fill: { color: C(c.bg) },
        line: { type: "none" },
        color: C(c.fg),
        fontFace: FONT,
        align: "center",
        valign: "middle",
        margin: 0,
      },
    );
  });
  return width;
}

function redLines(pptx: PptxGenJS, slide: Slide) {
  const file = brandAsset("cover-line.png");
  if (file) {
    slide.addImage({ path: file, x: IN(440), y: 0, w: IN(520), h: IN(540) });
    return;
  }
  for (let i = 0; i < 6; i++) {
    const x1 = 440 + 140 + i * 46;
    const y2 = 120 + i * 52;
    slide.addShape(pptx.ShapeType.line, {
      x: IN(x1),
      y: IN(y2),
      w: IN(960 - x1),
      h: IN(540 - y2),
      flipV: true,
      line: { color: C(i % 2 === 0 ? brand.red : brand.brick), width: i === 2 ? 4 : 1.5, transparency: Math.round((0.15 + i * 0.1) * 100) },
    });
  }
}

function courseSlide(pptx: PptxGenJS, course: PublicCourse, date: string, docNo: string) {
  const s = pptx.addSlide();
  rect(pptx, s, 0, 0, 290, 540, brand.beige);
  rect(pptx, s, 290, 0, 670, 540, brand.section);
  rect(pptx, s, 318, 28, 614, 464, "#FFFFFF");
  logo(s, 36, 44, 22);
  text(s, `STEP ${course.stage}`, 36, 100, 220, 16, { fontSize: 11, bold: true, color: C(brand.red), charSpacing: 2 });
  text(s, course.name, 36, 118, 225, 60, { fontSize: 18, bold: true });
  text(s, "KEY VALUE", 36, 196, 220, 18, { fontSize: 14, bold: true, color: C(brand.red) });
  text(
    s,
    course.objectives.slice(0, 3).map((k) => ({ text: k, options: { bullet: { code: "2713" }, breakLine: true, paraSpaceAfter: 6 } })),
    36,
    222,
    225,
    200,
    { fontSize: 11.5 },
  );

  const x = 340;
  const w = 570;
  text(s, "교육 목표", x, 48, 100, 16, { fontSize: 11, bold: true, color: C(brand.red) });
  text(s, course.summary, x, 68, w, 46, { fontSize: 11.5 });
  text(
    s,
    `대상: ${course.targets.join(", ")}     시간: ${course.hours}시간     형태: ${course.formats.map((f) => FORMAT_LABEL[f]).join("·")}`,
    x,
    116,
    w,
    14,
    { fontSize: 10, color: C(brand.inkSub) },
  );

  text(s, "커리큘럼", x, 142, 100, 16, { fontSize: 11, bold: true, color: C(brand.red) });
  const head = { bold: true, fill: { color: C(brand.section) }, fontSize: 9.5 };
  const rows: PptxGenJS.TableRow[] = [
    [
      { text: "No", options: { ...head, align: "center" } },
      { text: "모듈", options: head },
      { text: "시간", options: { ...head, align: "center" } },
    ],
    ...course.curriculum.map((m, i): PptxGenJS.TableRow => [
      { text: String(i + 1), options: { align: "center", color: C(brand.inkSub) } },
      { text: m.module },
      { text: `${m.hours}h`, options: { align: "center" } },
    ]),
  ];
  s.addTable(rows, {
    x: IN(x),
    y: IN(162),
    w: IN(w),
    colW: [IN(36), IN(w - 96), IN(60)],
    fontFace: FONT,
    fontSize: 10,
    color: C(brand.ink),
    rowH: IN(20),
    border: { type: "solid", pt: 0.5, color: C(brand.line) },
    margin: [2, 6, 2, 6],
  });

  const effY = Math.min(400, 172 + rows.length * 20 + 8);
  text(s, "기대효과", x, effY, 100, 16, { fontSize: 11, bold: true, color: C(brand.red) });
  text(s, course.expected_effects.join("   ·   "), x, effY + 20, w, 40, { fontSize: 10 });
  footer(s, date, docNo);
}

export async function renderRoadmapPptx(input: ProposalInput): Promise<Buffer> {
  const [settings, options] = await Promise.all([getSettings(), getOptions()]);
  const st: Settings = settings;
  const date = ymdSpaced(input.date);
  const { docNo, company, roadmap } = input;

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; // 13.333 × 7.5 in = 960 × 540 pt
  pptx.title = `${company} 맞춤형 교육 로드맵 제안서`;
  pptx.author = st.org_name || "한국경영인증원";
  pptx.company = st.org_name || "한국경영인증원";
  pptx.theme = { headFontFace: FONT, bodyFontFace: FONT };

  // 1. 표지
  {
    const s = pptx.addSlide();
    redLines(pptx, s);
    logo(s, 56, 56, 34);
    text(s, st.slogan || "NEW DAYS, NEW VALUE", 56, 200, 560, 20, { fontSize: 14, bold: true, color: C(brand.red), charSpacing: 2 });
    text(s, company, 56, 226, 560, 42, { fontSize: 30, bold: true });
    text(s, "맞춤형 교육 로드맵 제안서", 56, 268, 560, 42, { fontSize: 30, bold: true });
    rect(pptx, s, 56, 324, 60, 4, brand.red);
    text(s, `제안일 ${date}`, 56, 344, 300, 18, { fontSize: 13, color: C(brand.inkSub) });
    text(s, st.homepage || "www.ikmr.co.kr", 56, 486, 300, 16, { fontSize: 11, color: C(brand.inkSub) });
  }

  // 2. 목차
  {
    const s = pptx.addSlide();
    text(s, "Contents", 48, 190, 260, 50, { fontSize: 40, bold: true, color: C(brand.red) });
    text(s, "목차", 48, 244, 260, 18, { fontSize: 13, color: C(brand.inkSub) });
    s.addShape(pptx.ShapeType.line, { x: IN(348), y: IN(60), w: 0, h: IN(400), line: { color: C(brand.line), width: 1 } });
    ["KMR 소개", "맞춤 교육 로드맵", "운영 방안"].forEach((t, i) => {
      text(
        s,
        [
          { text: String(i + 1).padStart(2, "0") + "   ", options: { fontSize: 30, bold: true, color: C(brand.red) } },
          { text: t, options: { fontSize: 22, bold: true } },
        ],
        396,
        150 + i * 76,
        500,
        44,
        { valign: "middle" },
      );
    });
    footer(s, date, docNo);
  }

  // 3. KMR 소개
  {
    const s = pptx.addSlide();
    header(pptx, s, "KMR 소개", "About KMR", st.intro_lead);
    const colors = [brand.red, brand.brick, brand.step3];
    [1, 2, 3].forEach((n, i) => {
      const [name, desc] = pair(st[`pillar_${n}`]);
      const cx = 480 + (i - 1) * 182;
      s.addText(name, {
        shape: pptx.ShapeType.ellipse,
        x: IN(cx - 65),
        y: IN(138),
        w: IN(130),
        h: IN(130),
        fill: { color: C(colors[i]) },
        line: { type: "none" },
        color: "FFFFFF",
        fontFace: FONT,
        fontSize: 24,
        bold: true,
        align: "center",
        valign: "middle",
      });
      text(s, desc, cx - 90, 276, 180, 16, { fontSize: 12, color: C(brand.inkSub), align: "center" });
    });
    text(s, "숫자로 증명하는 KMR", 48, 320, 400, 18, { fontSize: 13, bold: true });
    rect(pptx, s, 48, 344, 864, 76, brand.section);
    [1, 2, 3].forEach((n, i) => {
      const [value, label] = pair(st[`stat_${n}`]);
      text(s, value, 48 + i * 288, 356, 288, 32, { fontSize: 24, bold: true, color: C(brand.red), align: "center" });
      text(s, label, 48 + i * 288, 390, 288, 16, { fontSize: 11, color: C(brand.inkSub), align: "center" });
    });
    text(s, `기준일: ${st.stats_base_date ?? ""}`, 612, 424, 300, 12, { fontSize: 8, color: "AAAAAA", align: "right" });
    footer(s, date, docNo);
  }

  // 4. 교육 서비스
  {
    const s = pptx.addSlide();
    header(pptx, s, "KMR 교육 서비스", "Education Service");
    [1, 2, 3].forEach((n, i) => {
      const [name, desc] = pair(st[`service_${n}`]);
      const x = 48 + i * 292;
      rect(pptx, s, x, 96, 280, 92, brand.beige);
      text(s, name, x + 16, 110, 248, 20, { fontSize: 15, bold: true, color: C(brand.red) });
      text(s, desc, x + 16, 134, 248, 48, { fontSize: 11 });
    });
    text(s, "분야별 교육 콘텐츠", 48, 206, 400, 18, { fontSize: 13, bold: true });
    fieldContents(options).forEach((f, i) => {
      text(s, f.label, 48, 232 + i * 34, 110, 30, { fontSize: 11, bold: true, valign: "middle" });
      text(s, f.topics.join("  ·  "), 160, 232 + i * 34, 752, 30, { fontSize: 9.5, color: C(brand.ink), valign: "middle" });
    });
    footer(s, date, docNo);
  }

  // 5. 고객 요구 분석
  {
    const s = pptx.addSlide();
    header(pptx, s, "고객 요구 분석", "Needs Analysis", `${company}에서 선택하신 교육 조건을 정리했습니다.`);
    needsSummary(input.selections, options).forEach((n, i) => {
      const y = 130 + i * 40;
      text(s, String(i + 1).padStart(2, "0"), 48, y, 44, 34, { fontSize: 18, bold: true, color: C(brand.red), valign: "middle" });
      text(s, n.label, 92, y, 150, 34, { fontSize: 13, bold: true, valign: "middle" });
      text(s, n.value || "-", 242, y, 670, 34, { fontSize: 12, valign: "middle" });
      s.addShape(pptx.ShapeType.line, { x: IN(48), y: IN(y + 36), w: IN(864), h: 0, line: { color: C(brand.line), width: 0.75 } });
    });
    footer(s, date, docNo);
  }

  // 6. 맞춤 교육 로드맵
  {
    const s = pptx.addSlide();
    header(pptx, s, "맞춤 교육 로드맵", "Roadmap", "기초 → 심화 → 적용 단계로 역량을 체계적으로 쌓는 맞춤 로드맵입니다.");
    if (roadmap.consult) {
      rect(pptx, s, 48, 150, 864, 120, brand.beige);
      text(s, "맞춤 설계 상담 필요", 76, 174, 800, 24, { fontSize: 18, bold: true, color: C(brand.red) });
      text(
        s,
        `선택하신 조건에 꼭 맞는 기성 과정이 없어, 담당자가 귀사 상황에 맞춘 과정을 직접 설계해 제안드립니다.\n문의: ${st.center_name ?? ""} ${st.contact_phone ?? ""} / ${st.contact_email ?? ""}`,
        76,
        206,
        800,
        50,
        { fontSize: 12 },
      );
    } else {
      const width = arrowRow(pptx, s, roadmap.stages.map((st2) => `${st2.title} 단계`), 132);
      roadmap.stages.forEach((stage, i) => {
        const x = 48 + i * (width + 6) + 14;
        const w = width - 28;
        text(s, stage.goal, x, 198, w, 36, { fontSize: 10.5, color: C(brand.inkSub) });
        stage.courses.forEach((c, j) => {
          const y = 244 + j * 58;
          rect(pptx, s, x, y, 3, 46, brand.red);
          text(s, c.name, x + 10, y, w - 10, 30, { fontSize: 12, bold: true });
          text(s, `${c.category_label} · ${c.hours}시간`, x + 10, y + 30, w - 10, 14, { fontSize: 9.5, color: C(brand.inkSub) });
        });
      });
    }
    footer(s, date, docNo);
  }

  // 7. 과정 상세 (과정마다 한 장)
  for (const c of roadmap.stages.flatMap((s) => s.courses)) courseSlide(pptx, c, date, docNo);

  // 8. 운영 방안
  {
    const s = pptx.addSlide();
    header(pptx, s, "운영 방안", "Process", "상담부터 사후관리까지 한 번에 책임지는 5단계 운영 체계입니다.");
    const steps = [
      ["상담", "교육 니즈와 현업 과제를 듣고 목표를 정합니다."],
      ["과정 설계", "대상·수준에 맞춰 커리큘럼과 일정을 설계합니다."],
      ["교육 운영", "전문 강사가 현장 사례 중심으로 운영합니다."],
      ["평가", "수료 평가와 만족도·학습 효과를 측정합니다."],
      ["사후관리", "결과 보고와 후속 과정·현업 적용을 지원합니다."],
    ];
    const width = arrowRow(pptx, s, steps.map(([l]) => l), 150);
    steps.forEach(([, desc], i) => text(s, desc, 48 + i * (width + 6) + 14, 218, width - 28, 60, { fontSize: 11, color: C(brand.inkSub) }));
    footer(s, date, docNo);
  }

  // 9. 마무리
  {
    const s = pptx.addSlide();
    redLines(pptx, s);
    logo(s, 56, 56, 30);
    text(s, st.closing_message || "한국경영인증원은 고객의 도전과 혁신을 함께하겠습니다.", 56, 196, 520, 80, { fontSize: 24, bold: true });
    [
      ["담당", `${st.center_name ?? ""} ${st.contact_name ?? ""}`],
      ["연락처", st.contact_phone],
      ["이메일", st.contact_email],
      ["홈페이지", st.homepage],
      ["블로그", st.blog],
      ["유튜브", st.youtube],
    ].forEach(([k, v], i) => {
      text(s, k ?? "", 56, 300 + i * 20, 70, 16, { fontSize: 11, bold: true, color: C(brand.red) });
      text(s, v ?? "", 126, 300 + i * 20, 400, 16, { fontSize: 11 });
    });
    footer(s, date, docNo);
  }

  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}

export function pptxResponse(buf: Buffer, filename: string): Response {
  return new Response(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
