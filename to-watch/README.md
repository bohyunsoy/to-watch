# Too Watch

**Make watching a habit.** 구독 중인 OTT와 취향을 바탕으로 매달 볼 영화를 고르고, 감상한 만큼 캐릭터와 개인 영화 기록을 키우는 모바일 우선 PWA입니다.

## 로컬에서 시작하기

Node.js 22 이상이 필요합니다. 개발과 검증에는 Node.js 24를 사용했습니다.

```bash
npm ci
npm run dev
```

브라우저에서 `http://localhost:3000`을 엽니다. 첫 화면에는 탐색할 수 있는 예시 Watchlist가 있습니다. **Create my list**를 눌러 6단계 온보딩을 시작하면 예시 기록 대신 개인 목록을 생성합니다. 다음 접속부터는 개인 Watchlist를 바로 보여줍니다.

환경변수를 생략하면 데모 모드로 시작합니다. 데모에는 65편의 실제 영화 기본 정보와 테스트용 OTT 매핑이 들어 있습니다. 데모 제공 정보는 실제 재생 가능 여부를 확인하는 데 사용할 수 없습니다. 감상 기록, 경험치, 위시리스트, 월간 설정은 현재 브라우저에 저장됩니다.

## 실제 영화와 OTT 연결

1. [TMDB API 설정](https://www.themoviedb.org/settings/api)에서 API Read Access Token 또는 API Key를 발급하세요.
2. `.env.example`을 `.env.local`로 복사하고 `TMDB_READ_TOKEN` 또는 `TMDB_API_KEY` 하나를 입력하세요.
3. 개발 서버를 재시작하세요. 개인 목록을 새로 생성하면 실제 데이터를 사용합니다. 기존 데모 사용자는 Settings의 **Switch to live data**에서 미감상 목록을 갱신할 수 있습니다.

서버는 기본 지역 `KR`의 TMDB 제공사 목록에서 ID를 조회한 후, Discover 후보를 개별 영화의 Watch Providers 결과와 대조합니다. 구독에 포함된 Flatrate 항목에 선택한 OTT가 있는 영화만 추천합니다. 상세 화면에서는 제공 형태별 데이터와 확인 시점을 보여주며, **Watch now**는 TMDB가 제공한 시청 정보 링크가 있는 경우 표시됩니다. 구독 항목은 구독 요금제와 검색 시점에 따라 달라질 수 있습니다. TMDB에 한국 제공 정보가 없는 플랫폼은 선택 화면에 데이터 제한으로 표시됩니다.

다른 합법적 OTT 데이터 소스를 추가할 때는 `lib/server.ts`의 `ProviderAdapter`에 맞춰 지역 카탈로그, 후보 검색, 영화별 제공 정보 조회를 구현합니다. 실제 서비스에서 키를 사용하기 전에 TMDB와 제공사의 이용 약관 및 표시 조건을 확인하세요. [TMDB API 이용 조건](https://developer.themoviedb.org/docs/faq) · [Watch Providers](https://developer.themoviedb.org/reference/movie-watch-providers)

## OpenAI 연결

[OpenAI API 키](https://platform.openai.com/api-keys)를 발급하고 서버의 `OPENAI_API_KEY`로 지정하세요. 기본 모델은 `gpt-4.1-mini`이며 `OPENAI_MODEL`로 변경할 수 있습니다. Structured Outputs를 지원하는 모델을 사용하세요.

TMDB로 확인한 후보와 취향, 위시리스트, 교체 피드백, 최근 감상 영화의 ID·장르·별점이 추천 요청에 사용됩니다. 감상평과 개인 태그는 전송하지 않습니다. 서버는 AI가 선택한 영화의 ID, 중복, 추천 유형별 편수, 우선순위를 검사한 후 TMDB 정보와 결합합니다. 키가 없거나 응답이 유효하지 않으면 규칙 기반 추천이 작동합니다. 후보가 부족할 때는 가능한 편수까지 보여줍니다.

## Supabase Auth와 동기화

1. Supabase 프로젝트에서 `supabase/migrations/`의 SQL을 파일명 순서로 실행하거나 Supabase CLI의 `supabase db push`를 사용하세요.
2. `NEXT_PUBLIC_SUPABASE_URL`과 `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`를 설정하세요.
3. Authentication에서 이메일 인증을 활성화하고, Site URL과 Redirect URLs에 로컬 또는 배포 주소를 등록하세요.
4. Settings에서 이메일 로그인 링크를 요청하고 **Sync to cloud**를 누르세요. 서버 기록이 이미 있는 경우 기존 서버 기록 또는 기기 기록을 선택할 수 있습니다.

동기화는 revision을 비교하고 충돌 시 사용자 선택을 받습니다. 이 버전에서 앱은 `user_state`의 스냅샷을 사용합니다. 마이그레이션에는 영화·제공사·계획·감상 기록·XP·보고서의 정규화 테이블과 고유 제약, 인덱스, RLS가 포함되어 있으며 앱에서 해당 테이블에 직접 쓰는 작업은 후속입니다. 로그아웃 후에도 이 기기에 보관된 기록을 열 수 있습니다. Settings에서 JSON을 내보내거나 기기 기록과 동기화 기록을 각각 삭제할 수 있습니다.

## 월이 바뀔 때

월과 날짜 기준은 **Asia/Seoul**입니다. 새 달에 Watchlist를 열면 지난달 목록을 보관하고, 결산과 이번 달 설정 확인, 목록 생성 버튼을 제공합니다. 월말에는 이번 달 결산을 먼저 볼 수 있습니다. 지난달 미감상 영화는 이번 달 추천에서 제외되며 결산에서 위시리스트에 추가할 수 있습니다.

감상 완료, 작성한 별점과 감상평, 새 장르·국가, 목표 보너스는 고유 키로 계산합니다. 체크를 해제하면 관련 XP가 재계산됩니다. 현재 달 목표를 조정할 경우 같은 달의 보너스 악용을 방지하기 위해 보너스 기준은 해당 달의 가장 높은 확정 목표를 사용합니다.

## PWA 설치와 오프라인 사용

Service Worker는 프로덕션 빌드에서 켜집니다.

```bash
npm run build
npm start
```

- iPhone Safari에서 HTTPS 주소를 연 뒤 공유 메뉴의 **홈 화면에 추가**를 선택합니다. 푸시를 받으려면 지원하는 iOS에서 홈 화면의 앱을 열고 권한을 허용해야 합니다.
- Android Chrome에서 **앱 설치** 또는 **홈 화면에 추가**를 선택합니다.
- 온라인에서 앱을 한 번 열어 캐시를 준비하면 저장된 Watchlist와 Archive를 오프라인에서 열고 감상 상태를 수정할 수 있습니다. 추천 생성과 새 검색은 연결이 필요합니다. 아직 캐시되지 않은 외부 포스터는 기본 아이콘으로 표시될 수 있습니다.

## 선택 사항으로 서버 갱신과 Web Push 켜기

- 서버에 `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`을 설정하세요. `CRON_SECRET`은 충분히 긴 임의 문자열을 사용하세요.
- VAPID 키는 `npx web-push generate-vapid-keys`로 생성할 수 있습니다. `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, 연락 가능한 `VAPID_SUBJECT`를 서버에 설정하세요.
- 스케줄러에서 인증 헤더 `Authorization: Bearer <CRON_SECRET>`으로 `GET /api/cron`을 매일 호출하세요. 예를 들어 Vercel의 일일 Cron Jobs를 사용한다면 `vercel.json`에 다음 설정을 둘 수 있습니다. Vercel의 스케줄은 UTC입니다.

```json
{
  "crons": [{ "path": "/api/cron", "schedule": "0 0 * * *" }]
}
```

- 이 엔드포인트는 한 번에 최대 8개 계정을 처리합니다. 그 이상이면 외부 스케줄러가 반환된 `nextOffset`으로 페이지를 순회해야 합니다. 운영 규모가 커지면 큐와 작업 단위 재시도를 추가해야 합니다.
- 로그인한 사용자는 Settings에서 **서버 월간 자동 갱신**을 선택하고 설정을 저장한 뒤 서버에 동기화합니다. 서버는 실제 데이터 모드에서 새 달 목록을 준비하며 revision 검사를 통해 동시에 기기에서 바뀐 기록을 보호합니다. 기기에서 새 목록을 보려면 클라우드 기록을 불러오세요.
- 푸시는 Settings의 **Enable web push**를 누른 기기에서 권한을 받은 뒤 계정 설정을 동기화하면 스케줄 대상이 됩니다. 월초·주간·월말·OTT 변경 알림을 제공합니다. 브라우저 또는 서버에서 푸시를 지원하지 않으면 앱 내부 알림을 켤 수 있습니다. OTT 확인 작업은 스케줄러가 실행되는 한국 시간 월요일에 수행합니다.

## Vercel 배포

1. 프로젝트를 자신의 Git 저장소에 올리고 Vercel에서 가져옵니다.
2. Next.js 프리셋과 Node.js 22 이상을 선택합니다.
3. 사용할 환경변수를 Vercel에 추가한 후 배포합니다. 별도 설정 없이 배포하면 데모 모드입니다.
4. Supabase를 쓰는 경우 공개 주소를 인증 Redirect URLs에 추가합니다.

TMDB·OpenAI·Supabase 서비스 역할 키와 VAPID 비공개 키는 서버 전용입니다. 브라우저에 노출되는 Supabase URL과 publishable 키에만 `NEXT_PUBLIC_` 접두사를 사용합니다.

## 구조와 테스트

| 위치 | 역할 |
| --- | --- |
| `app/` | 화면, Bottom Sheet, Next.js Route Handlers |
| `lib/model.ts` | 시간대, 추천 분배, 규칙 기반 순위, XP 이벤트 |
| `lib/server.ts` | TMDB Provider Adapter와 OpenAI 검증 |
| `lib/persistence.ts` | LocalStorage와 Supabase 동기화 |
| `public/` | 설치 Manifest, 앱 아이콘, Service Worker, 데모 포스터 |
| `supabase/migrations/` | 데이터베이스 제약, RLS, 푸시 테이블 |
| `tests/` | 추천·XP·API 및 모바일 뷰포트 테스트 |

```bash
npm run build
npm run typecheck
npm test
npx playwright install chromium
npm run test:browser
```

시스템 Chromium을 쓰는 경우 예를 들어 `CHROMIUM_PATH=/usr/bin/chromium npm run test:browser`로 실행합니다. 검증 결과와 후속 항목은 `TEST-RESULTS.md`에 있습니다.

This product uses the TMDB API but is not endorsed or certified by TMDB. Watch provider data is supplied by JustWatch via TMDB.

## Sites 데모 빌드

`npm run build:hosted`는 데모 추천과 검색을 브라우저에서 실행하는 Sites 정적 배포용 `dist/`를 만듭니다. 실제 외부 API와 계정 연동은 Next.js 서버 빌드에서 설정할 수 있습니다.
