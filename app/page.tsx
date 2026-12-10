import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { buttonClass } from "@/components/ui";
import { getSettings } from "@/lib/master";

// P-01 랜딩
export const dynamic = "force-dynamic";

const STEPS = [
  { n: 1, title: "조건 선택", desc: "산업군·목적·주제·대상·규모를 1분 만에 고릅니다." },
  { n: 2, title: "맞춤 로드맵 확인", desc: "기초 → 심화 → 적용 단계별 추천 과정을 바로 봅니다." },
  { n: 3, title: "제안서 받기", desc: "기업 메일 인증 후 요청하면, 담당자가 다듬은 로드맵 제안서와 견적서를 메일로 받습니다." },
];

export default async function Landing() {
  const settings = await getSettings();
  return (
    <>
      <SiteHeader />
      <main>
        <section className="relative overflow-hidden">
          <svg className="pointer-events-none absolute -right-20 top-0 hidden h-full w-[520px] md:block" viewBox="0 0 520 540" aria-hidden>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <line
                key={i}
                x1={140 + i * 46}
                y1={540}
                x2={520}
                y2={120 + i * 52}
                stroke={i % 2 === 0 ? "#D0102F" : "#A8423F"}
                strokeWidth={i === 2 ? 4 : 1.5}
                strokeOpacity={0.85 - i * 0.1}
              />
            ))}
          </svg>
          <div className="relative mx-auto max-w-6xl px-4 py-20 md:py-28">
            <p className="text-sm font-bold tracking-[0.2em] text-kmr">{settings.slogan || "NEW DAYS, NEW VALUE"}</p>
            <h1 className="mt-4 text-3xl leading-tight font-bold md:text-5xl">
              우리 회사 맞춤 교육 로드맵,
              <br />
              조건만 고르면 바로 나옵니다
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-sub md:text-lg">
              ISO·품질·안전·ESG·리더십까지, 한국경영인증원 교육사업센터가 귀사에 맞는 단계별 교육 로드맵을 바로
              설계해 드립니다.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/wizard" className={buttonClass("primary", "lg")}>
                맞춤 로드맵 받아보기
              </Link>
            </div>
            <p className="mt-3 text-xs text-sub">로그인·회원가입 없이 이용할 수 있습니다.</p>
          </div>
        </section>

        <section className="bg-beige/60">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-16 md:grid-cols-3">
            {STEPS.map((s) => (
              <div key={s.n} className="rounded-lg bg-white p-6 shadow-sm">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-kmr text-sm font-bold text-white">{s.n}</span>
                <h2 className="mt-4 text-lg font-bold">{s.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-sub">{s.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <SiteFooter contact={{ center: settings.center_name, phone: settings.contact_phone, email: settings.contact_email }} />
    </>
  );
}
