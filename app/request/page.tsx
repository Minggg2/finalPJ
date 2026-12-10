import { SiteHeader } from "@/components/SiteChrome";
import { getSettings } from "@/lib/master";
import { RequestForm } from "./RequestForm";

// P-04 맞춤 견적 요청 + 기업 이메일 인증
export const dynamic = "force-dynamic";

export default async function RequestPage() {
  const s = await getSettings();
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-2xl px-4 py-10">
        <h1 className="text-2xl font-bold">맞춤 견적 요청</h1>
        <p className="mt-2 text-sm leading-relaxed text-sub">
          기업 메일을 인증해 요청하시면, 담당자가 검토해 귀사에 맞게 다듬은 <b className="text-ink">로드맵 제안서와 견적서</b>를
          인증하신 메일로 함께 보내드립니다.
        </p>
        <RequestForm
          contact={{ center: s.center_name, phone: s.contact_phone, email: s.contact_email }}
          retention={s.privacy_retention || "수집일로부터 3년"}
        />
      </main>
    </>
  );
}
