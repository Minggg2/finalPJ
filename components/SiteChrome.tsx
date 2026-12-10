import Link from "next/link";
import { Logo } from "./ui";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-10 border-b border-gray-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" aria-label="홈">
          <Logo />
        </Link>
        <nav className="text-sm">
          <Link href="/wizard" className="font-semibold text-kmr">
            맞춤 로드맵 받아보기
          </Link>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter({ contact }: { contact?: { center?: string; phone?: string; email?: string } }) {
  return (
    <footer className="mt-20 border-t border-gray-100 bg-section">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-8 text-xs text-sub sm:flex-row sm:justify-between">
        <div>
          <p className="font-semibold text-ink">한국경영인증원 {contact?.center ?? "교육사업센터"}</p>
          {contact?.phone || contact?.email ? (
            <p>
              {contact?.phone} {contact?.email ? `· ${contact.email}` : ""}
            </p>
          ) : null}
        </div>
        <Link href="/admin" className="self-start hover:text-ink">
          직원 로그인
        </Link>
      </div>
    </footer>
  );
}
