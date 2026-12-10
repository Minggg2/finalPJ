import { SiteHeader } from "@/components/SiteChrome";
import { getOptions } from "@/lib/master";
import { WizardClient } from "./WizardClient";

// P-02 조건 선택 마법사
export const dynamic = "force-dynamic";

export default async function WizardPage() {
  const options = await getOptions(); // 선택지 목록만 (금액 정보 없음)
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-6xl px-4 py-10">
        <h1 className="mb-8 text-center text-2xl font-bold">맞춤 교육 조건 선택</h1>
        <WizardClient options={options} />
      </main>
    </>
  );
}
