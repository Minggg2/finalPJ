import { Badge, Card } from "@/components/ui";
import { num } from "@/lib/format";
import { getCostRules, getCourses, getDomainRules, getOptions, getPriceRules, getSettings } from "@/lib/master";
import { usingSheets } from "@/lib/store";
import { RefreshButton } from "./RefreshButton";

// A-05 마스터 데이터 확인 (1차는 구글 시트에서 직접 수정)
export default async function MasterPage() {
  const [courses, options, price, cost, domains, settings] = await Promise.all([
    getCourses(),
    getOptions(),
    getPriceRules(),
    getCostRules(),
    getDomainRules(),
    getSettings(),
  ]);
  const topic = (c: string) => options.find((o) => o.group === "topic" && o.code === c)?.label ?? c;
  const sheets = usingSheets();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">마스터 데이터</h1>
          <p className="text-sm text-sub">
            {sheets
              ? "구글 시트의 courses·price_rules·cost_rules·blocked_domains·settings 탭을 직접 수정하세요. 변경은 최대 5분 뒤 반영됩니다."
              : "개발 모드: data/*.json 샘플 파일을 읽고 있습니다. 구글 시트 연동 후에는 시트에서 수정합니다."}
          </p>
        </div>
        {sheets ? <RefreshButton /> : <Badge tone="amber">샘플 데이터</Badge>}
      </div>

      <Card className="overflow-x-auto">
        <h2 className="px-4 pt-4 font-bold">과정 (courses) · {courses.length}개</h2>
        <table className="mt-2 w-full text-sm">
          <thead className="bg-section text-xs text-sub">
            <tr>
              {["ID", "과정명", "분류", "단계", "형태", "시간", "시간당 단가", "강사 등급", "활성"].map((h) => (
                <th key={h} className="px-3 py-2 text-left whitespace-nowrap">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {courses.map((c) => (
              <tr key={c.course_id} className="border-t border-gray-100">
                <td className="px-3 py-2 text-sub">{c.course_id}</td>
                <td className="px-3 py-2">{c.name}</td>
                <td className="px-3 py-2 whitespace-nowrap">{topic(c.category)}</td>
                <td className="px-3 py-2">{c.stage}</td>
                <td className="px-3 py-2 text-xs whitespace-nowrap">{[c.format_onsite && "기업방문", c.format_public && "공개", c.format_online && "온라인"].filter(Boolean).join("·")}</td>
                <td className="px-3 py-2">{c.default_hours}h</td>
                <td className="px-3 py-2 text-right">{num(c.hourly_rate)}</td>
                <td className="px-3 py-2">{c.instructor_grade}</td>
                <td className="px-3 py-2">{c.active ? <Badge tone="green">활성</Badge> : <Badge>비활성</Badge>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-4 text-sm">
          <h2 className="mb-2 font-bold">견적 규칙 (price_rules)</h2>
          <ul className="space-y-1">
            {price.bands.map((b, i) => (
              <li key={i}>
                {b.min}~{b.max ?? ""}명: {b.factor === null ? <span className="text-kmr">별도 협의</span> : `계수 ${b.factor}`}
              </li>
            ))}
            <li>1인당 교재비: {num(price.materialPerPerson)}원</li>
            <li>유효기간: {price.validityDays}일</li>
            <li>부가세율: {price.vatRate * 100}%</li>
          </ul>
        </Card>
        <Card className="p-4 text-sm">
          <h2 className="mb-2 font-bold">원가 기준 (cost_rules · 비공개)</h2>
          <ul className="space-y-1">
            {cost.instructorHourly.map((g) => (
              <li key={g.code}>
                강사료 {g.label}: {num(g.value)}원/시간
              </li>
            ))}
            {cost.travelPerDay.map((r) => (
              <li key={r.code}>
                여비 {r.label}: {num(r.value)}원/일
              </li>
            ))}
            <li>교재 제작: {num(cost.materialProductionPerPerson)}원/인</li>
            <li>기타 운영비: {cost.otherCost.type === "rate" ? `매출의 ${cost.otherCost.value * 100}%` : `${num(cost.otherCost.value)}원`}</li>
          </ul>
        </Card>
        <Card className="p-4 text-sm">
          <h2 className="mb-2 font-bold">무료·차단 도메인 (blocked_domains)</h2>
          <div className="flex flex-wrap gap-1">
            {domains.map((d) => (
              <Badge key={d.domain} tone={d.type === "blocked" ? "red" : "gray"}>
                {d.domain}
              </Badge>
            ))}
          </div>
        </Card>
      </div>

      <Card className="p-4 text-sm">
        <h2 className="mb-2 font-bold">제안서 문구·기관 정보 (settings)</h2>
        <dl className="grid gap-x-6 gap-y-1 md:grid-cols-2">
          {Object.entries(settings).map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="w-40 shrink-0 text-sub">{k}</dt>
              <dd className={v.includes("[") ? "text-amber-700" : ""}>{v}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </div>
  );
}
