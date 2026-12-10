# KMR 교육 로드맵 & 원클릭 제안서 웹앱

한국경영인증원 교육사업센터용 B2B 웹앱입니다. 고객은 5단계 질문으로 맞춤 교육 로드맵을 보고 견적을 요청합니다. 담당자가 견적 승인함에서 제안서 내용(과정별 교육 목표·커리큘럼·기대효과)과 견적을 다듬어 승인하면, **제안서 PDF와 견적서 PDF가 인증된 기업 이메일로 함께** 발송됩니다. 담당자는 제안서를 수정 가능한 PPT로도 내려받을 수 있습니다.

## 빠른 시작

```bash
npm install
cp .env.example .env.local   # 값 입력
npm run dev                  # http://localhost:3000
```

- 관리자: `/admin/login` (비밀번호 = `ADMIN_PASSWORD`)
- `GOOGLE_SHEET_ID` 가 비어 있으면 `data/*.json`(마스터)과 `data/runtime/`(리드·견적·예산서·메일 outbox)를 사용합니다.
- `RESEND_API_KEY` 가 비어 있으면 메일을 실제로 보내지 않고 콘솔과 `data/runtime/outbox.json` 에 기록합니다(인증코드 확인용).

## 스크립트

| 명령 | 내용 |
|---|---|
| `npm run dev` / `build` / `start` | Next.js 개발·빌드·실행 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest 단위 테스트 (금액 계산, 추천, PDF) |
| `npm run sheets:init` | 구글 시트 탭·헤더 생성 + 마스터 데이터 복사 (여러 번 실행해도 안전) |
| `npm run test:e2e` | Playwright E2E (빌드 후 실행, 기본 브라우저 Edge — `PW_CHANNEL=chrome` 등으로 변경) |

## 환경변수

| 이름 | 설명 |
|---|---|
| `ADMIN_PASSWORD` | 관리자 로그인 비밀번호 |
| `SESSION_SECRET` | 세션·인증 토큰 서명 키 (32자 이상 무작위). 운영에서 필수 |
| `GOOGLE_SHEET_ID` | 데이터 스프레드시트 ID (없으면 JSON 모드) |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` / `GOOGLE_PRIVATE_KEY` | 서비스 계정 (키의 줄바꿈은 `\n` 으로) |
| `RESEND_API_KEY` / `MAIL_FROM` | 메일 발송 (Resend, 발신 도메인 인증 필요) |
| `STAFF_NOTIFY_EMAILS` | 신규 요청 알림 받을 담당자 (쉼표 구분) |
| `APP_BASE_URL` | 메일 속 링크용 사이트 주소 |

비밀값은 `.env.local` 과 Vercel 환경변수에만 둡니다. `NEXT_PUBLIC_` 변수는 쓰지 않습니다.

## Google Sheets 설정

1. Google Cloud 에서 서비스 계정을 만들고 Sheets API 를 켠 뒤 JSON 키를 발급합니다.
2. 스프레드시트를 서비스 계정 이메일에 **편집자**로 공유합니다.
3. 탭을 만들고 1행에 헤더를 둡니다. 헤더 이름은 `data/*.json` 의 키와 같습니다.
   - `courses`, `options`, `price_rules`, `cost_rules`, `blocked_domains`, `settings` — 마스터 (`data/` 의 JSON을 그대로 옮기면 됩니다)
   - `leads`, `quotes`, `budgets` — 앱이 기록 (컬럼은 [lib/types.ts](lib/types.ts) 의 `Lead`/`Quote`/`Budget` 필드)
   - 배열·객체 값은 JSON 문자열, 불리언은 `TRUE`/`FALSE`
4. 마스터는 5분 캐시됩니다. 시트를 고친 뒤 관리자 → 마스터 데이터 → **새로고침** 을 누르면 바로 반영됩니다.

## 배포 (Vercel)

- 환경변수를 등록하고 배포합니다. 폰트·로고·마스터 JSON은 `next.config.ts` 의 `outputFileTracingIncludes` 로 함수에 포함됩니다.
- Vercel 파일시스템은 쓰기가 유지되지 않으므로 **운영에서는 반드시 Google Sheets 모드**를 사용합니다.
- 요청 제한(인증코드 발송 횟수 등)의 일부는 인스턴스 메모리 기반입니다. 견적 요청 횟수 제한은 저장된 리드 기준으로 계산합니다.

## 구조

```
app/                 화면(P-01~P-05, A-01~A-06)과 API 라우트
  api/admin/*        미들웨어로 로그인 보호
components/          UI 컴포넌트 (shadcn 스타일, Tailwind v4)
lib/pricing.ts       금액·원가 계산 (server-only, 정수 원 단위 절사)
lib/recommend.ts     추천 점수(주제3·목적2·대상2·업종1)와 로드맵 구성
lib/quotes.ts        견적 초안·조정·승인(원본 v1 보존, 발송본 v2)·반려, 예산서
lib/proposal.ts      담당자 제안서 수정본(quotes.proposal) 반영
pdf/                 로드맵 제안서(16:9), 견적서·예산서(A4) — @react-pdf/renderer + Pretendard
pdf/pptx.ts          관리자용 제안서 PPT (pptxgenjs, 맑은 고딕)
data/                마스터 JSON (개발용), runtime/ 은 git 제외
tests/unit, tests/e2e  T-01~T-13
```

## 입력이 필요한 값 (임시값)

- `data/settings.json`: 회사 통계, 연락처, 사업자 정보 등 `[입력]` 표시 항목
- `data/courses.json`: 시간당 단가·커리큘럼은 예시값입니다. `[임시]` 과정은 실제 과정으로 교체하세요.
- `data/cost_rules.json`: 강사료·여비 등 원가 기준
- `public/brand/`: `logo.png`, `stamp.png`(직인), `cover-line.png` 를 넣으면 PDF에 사용됩니다. 없으면 기본 도형으로 그립니다.

## PRD 와 다르게 구현한 점

- Tailwind v4 라 `tailwind.config` 대신 `app/globals.css` 의 `@theme` 에 디자인 토큰을 둡니다.
- shadcn/ui 는 CLI 대신 같은 스타일의 컴포넌트를 `components/ui.tsx` 에 직접 두었습니다(Radix 의존성 없음).
- P-05: PRD는 고객이 제안서 PDF를 즉시 내려받는 흐름이었으나, 운영 결정에 따라 **담당자 승인 후 제안서·견적서를 함께 메일 발송**하도록 바꿨습니다.
- JSON 모드의 리드·견적 저장 위치는 `data/runtime/` 입니다(`DATA_DIR` 로 변경 가능).
