import path from "node:path";
import { notFound } from "next/navigation";
import { Alert, Badge, Card } from "@/components/ui";
import { ymdhm } from "@/lib/format";
import { mailConfigured } from "@/lib/mail";
import { dataDir, readJsonFile } from "@/lib/store";
import type { OutboxMail } from "@/lib/types";

// 메일 발송 키가 없을 때(개발·시연) 실제로 보냈을 메일을 확인하는 화면
export default async function OutboxPage() {
  if (mailConfigured()) notFound();
  const mails = (await readJsonFile<OutboxMail[]>(path.join(dataDir(), "outbox.json"), [])).slice().reverse();
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">보낸 메일 (테스트)</h1>
        <p className="text-sm text-sub">메일 발송이 연결되지 않아 실제로 보내는 대신 여기에 기록합니다. 최근 메일이 위에 있습니다.</p>
      </div>
      {mails.length === 0 ? <Alert>아직 기록된 메일이 없습니다.</Alert> : null}
      {mails.map((m) => (
        <Card key={m.id} className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="font-semibold">{m.subject}</span>
            <span className="text-xs text-sub">{ymdhm(m.at)}</span>
          </div>
          <p className="mt-1 text-xs text-sub">받는 사람: {m.to}</p>
          <pre className="mt-3 whitespace-pre-wrap rounded bg-section p-3 font-sans text-sm">{m.text}</pre>
          {m.attachments.length ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {m.attachments.map((a) => (
                <Badge key={a.filename}>
                  📎 {a.filename} ({Math.round(a.size / 1024)}KB)
                </Badge>
              ))}
            </div>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
