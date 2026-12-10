import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { AdminNav } from "./AdminNav";
import { mailConfigured } from "@/lib/mail";

// A-01~A-06 공통: 로그인 필수 (미들웨어 + 서버 이중 확인)
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/admin/login");
  return (
    <div className="min-h-screen bg-section">
      <AdminNav name={session.n} showOutbox={!mailConfigured()} />
      <main className="mx-auto max-w-[1400px] px-4 py-6">{children}</main>
    </div>
  );
}
