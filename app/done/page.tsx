import Link from "next/link";
import { SiteFooter, SiteHeader } from "@/components/SiteChrome";
import { getSettings } from "@/lib/master";

// P-05 접수 완료 — 제안서·견적서는 담당자 검토·승인 후 인증된 기업 메일로 발송
export const dynamic = "force-dynamic";

export default async function DonePage({ searchParams }: { searchParams: Promise<{ no?: string }> }) {
  const { no } = await searchParams;
  const proposalNo = /^P-\d{4}-\d{4}$/.test(no ?? "") ? no : null;
  const s = await getSettings();

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-kmr text-2xl text-white">✓</div>
        <h1 className="mt-6 text-2xl font-bold">견적 요청이 접수되었습니다</h1>
        {proposalNo && <p className="mt-2 text-sm text-sub">접수번호 {proposalNo}</p>}
        <p className="mt-4 text-sm leading-relaxed text-sub">
          담당자가 요청 내용을 검토해 귀사에 맞게 다듬은
          <br />
          <b className="text-ink">맞춤 교육 로드맵 제안서와 견적서를 인증하신 기업 메일로 함께 보내드립니다</b>
          <br />
          (통상 1영업일 이내).
        </p>
        <ol className="mx-auto mt-8 max-w-sm space-y-2 text-left text-sm">
          {["요청 접수 (완료)", "담당자 검토 · 제안서 맞춤 보완", "제안서 + 견적서 메일 발송"].map((t, i) => (
            <li key={t} className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${i === 0 ? "bg-kmr text-white" : "bg-section text-sub"}`}>{i + 1}</span>
              {t}
            </li>
          ))}
        </ol>
        <div className="mt-8">
          <Link href="/" className="text-sm text-sub underline">
            처음으로
          </Link>
        </div>
      </main>
      <SiteFooter contact={{ center: s.center_name, phone: s.contact_phone, email: s.contact_email }} />
    </>
  );
}
