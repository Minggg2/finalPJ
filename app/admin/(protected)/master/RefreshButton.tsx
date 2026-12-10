"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui";

export function RefreshButton() {
  const router = useRouter();
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={async () => {
        await fetch("/api/admin/master/refresh", { method: "POST" });
        router.refresh();
      }}
    >
      시트 다시 읽기
    </Button>
  );
}
