import "server-only";
import { store, usingSheets, type MasterTab, type Row } from "./store";
import { toBool, toJson, toList, toNum, toNumOrNull, toStr } from "./coerce";
import type { Course, Option, Stage } from "./types";
import type { CostRules, PriceRules } from "./pricing";

/**
 * 마스터 데이터 읽기. 시트 모드에서는 5분 캐시(PRD 9장).
 * price_rules·cost_rules·blocked_domains 는 이 모듈을 통해서만 서버에서 읽는다.
 */
const TTL_MS = 5 * 60 * 1000;
const cache = new Map<MasterTab, { at: number; rows: Row[] }>();

async function rows(tab: MasterTab): Promise<Row[]> {
  if (usingSheets()) {
    const hit = cache.get(tab);
    if (hit && Date.now() - hit.at < TTL_MS) return hit.rows;
    const fresh = await store().list(tab);
    cache.set(tab, { at: Date.now(), rows: fresh });
    return fresh;
  }
  return store().list(tab);
}

export function clearMasterCache() {
  cache.clear();
}

/** JSON 배열 또는 시트용 "모듈명 | 시간" 줄 단위 텍스트 */
export function parseCurriculum(v: unknown): { module: string; hours: number }[] {
  if (Array.isArray(v) || toStr(v).trim().startsWith("[")) return toJson<{ module: string; hours: number }[]>(v, []);
  return toStr(v)
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [module, hours] = line.split("|").map((x) => x.trim());
      return { module, hours: toNum(hours) };
    });
}

export function normalizeCourse(r: Row): Course {
  const stage = Math.min(3, Math.max(1, toNum(r.stage, 1))) as Stage;
  return {
    course_id: toStr(r.course_id),
    name: toStr(r.name),
    category: toStr(r.category),
    stage,
    format_public: toBool(r.format_public),
    format_online: toBool(r.format_online),
    format_onsite: toBool(r.format_onsite),
    lms_code: toStr(r.lms_code),
    detail_url: toStr(r.detail_url),
    industry_tags: toList(r.industry_tags),
    purpose_tags: toList(r.purpose_tags),
    topic_tags: toList(r.topic_tags),
    target_tags: toList(r.target_tags),
    default_hours: toNum(r.default_hours),
    hourly_rate: toNum(r.hourly_rate),
    instructor_grade: toStr(r.instructor_grade) || "A",
    curriculum_summary: toStr(r.curriculum_summary),
    objectives: toList(r.objectives),
    curriculum: parseCurriculum(r.curriculum),
    expected_effects: toList(r.expected_effects),
    active: toBool(r.active),
  };
}

export async function getCourses(): Promise<Course[]> {
  return (await rows("courses")).map(normalizeCourse).filter((c) => c.course_id);
}

export async function getOptions(): Promise<Option[]> {
  return (await rows("options"))
    .map((r) => ({
      group: toStr(r.group) as Option["group"],
      code: toStr(r.code),
      label: toStr(r.label),
      order: toNum(r.order),
      field: toStr(r.field) || undefined,
    }))
    .sort((a, b) => a.order - b.order);
}

export type Settings = Record<string, string>;

export async function getSettings(): Promise<Settings> {
  return Object.fromEntries((await rows("settings")).map((r) => [toStr(r.key), toStr(r.value)]));
}

/** "값|라벨" 형태의 설정을 분리 */
export function splitPair(v: string | undefined): [string, string] {
  const [a, ...rest] = (v ?? "").split("|");
  return [a ?? "", rest.join("|")];
}

export async function getPriceRules(): Promise<PriceRules> {
  const rs = await rows("price_rules");
  const val = (key: string, fb: number) => {
    const r = rs.find((x) => toStr(x.key) === key);
    return r ? toNum(r.value, fb) : fb;
  };
  return {
    bands: rs
      .filter((r) => toStr(r.key) === "headcount_band")
      .map((r) => ({ min: toNum(r.min, 1), max: toNumOrNull(r.max), factor: toNumOrNull(r.value) }))
      .sort((a, b) => a.min - b.min),
    materialPerPerson: val("material_per_person", 0),
    validityDays: val("validity_days", 30),
    vatRate: val("vat_rate", 0.1),
  };
}

export async function getCostRules(): Promise<CostRules> {
  const rs = await rows("cost_rules");
  const group = (key: string) =>
    rs
      .filter((r) => toStr(r.key) === key)
      .map((r) => ({ code: toStr(r.code), label: toStr(r.label), value: toNum(r.value) }));
  const other = rs.find((r) => toStr(r.key) === "other_cost");
  return {
    instructorHourly: group("instructor_hourly"),
    travelPerDay: group("travel_per_day"),
    materialProductionPerPerson: toNum(rs.find((r) => toStr(r.key) === "material_production_per_person")?.value),
    otherCost: {
      type: toStr(other?.code) === "rate" ? "rate" : "fixed",
      value: toNum(other?.value),
    },
  };
}

export interface DomainRule {
  domain: string;
  type: "free" | "blocked";
}

export async function getDomainRules(): Promise<DomainRule[]> {
  return (await rows("blocked_domains"))
    .map((r) => ({
      domain: toStr(r.domain).trim().toLowerCase(),
      type: (toStr(r.type) === "blocked" ? "blocked" : "free") as DomainRule["type"],
    }))
    .filter((r) => r.domain);
}
