"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Logo, cn } from "@/components/ui";

const LINKS = [
  { href: "/admin/leads", label: "리드 대시보드" },
  { href: "/admin/quotes", label: "견적 승인함" },
  { href: "/admin/budgets", label: "내부 예산서" },
  { href: "/admin/sales", label: "영업 모드" },
  { href: "/admin/master", label: "마스터 데이터" },
];

export function AdminNav({ name, showOutbox }: { name: string; showOutbox: boolean }) {
  const path = usePathname();
  const router = useRouter();
  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    router.replace("/admin/login");
    router.refresh();
  }
  return (
    <header className="border-b border-gray-200 bg-white">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-6 px-4">
        <Link href="/admin/leads" className="flex items-center gap-2">
          <Logo />
          <span className="rounded bg-ink px-1.5 py-0.5 text-[10px] font-bold text-white">ADMIN</span>
        </Link>
        <nav className="flex gap-1 overflow-x-auto text-sm">
          {[...LINKS, ...(showOutbox ? [{ href: "/admin/outbox", label: "보낸 메일(테스트)" }] : [])].map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={cn(
                "rounded-md px-3 py-1.5 whitespace-nowrap",
                path.startsWith(l.href) ? "bg-beige font-semibold text-kmr" : "text-sub hover:text-ink",
              )}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-sub">{name}님</span>
          <button onClick={logout} className="text-sub underline hover:text-ink">
            로그아웃
          </button>
        </div>
      </div>
    </header>
  );
}
