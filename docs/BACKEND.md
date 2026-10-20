# OCR·Cloudflare 서버 설정

학습 앱은 서버 없이 먼저 실행할 수 있습니다. 사진 OCR을 활성화하려면 본인 Cloudflare 계정과 Google Cloud Vision 프로젝트가 필요합니다. 현재 저장소에는 계정 자격증명이나 실제 Vision 키가 없습니다.

## 1. Cloudflare D1 준비

프로젝트 루트에서 실행합니다.

```bash
npm ci
npx wrangler login
npx wrangler d1 create signtalk-db
```

출력된 `database_id`로 `wrangler.jsonc`의 `00000000-0000-0000-0000-000000000000`을 바꿉니다. 그런 다음 원격 DB를 초기화합니다.

```bash
npm run db:remote
```

`0001_initial.sql`은 스키마, `0002_catalog.sql`은 30개 간판 데이터입니다. 학습 데이터 원본 `src/data/signs.json`을 바꿨을 때는 신규 마이그레이션으로 배포해야 합니다. `node scripts/seed.mjs`는 초기 seed 파일을 재생성하는 개발용 명령이며, 이미 적용된 원격 마이그레이션이 자동으로 다시 실행되는 것은 아닙니다.

## 2. Vision 키를 서버에 저장

Google Cloud Console에서 자신의 프로젝트에 Cloud Vision API를 활성화하고 필요한 결제 설정을 완료합니다. 생성한 키는 가능한 범위에서 Cloud Vision API에만 제한합니다. 앱 소스·`.env`의 `VITE_` 변수·Git 커밋에 키를 넣지 않습니다.

```bash
npx wrangler secret put GOOGLE_VISION_API_KEY
```

입력 프롬프트에 키를 입력합니다. `wrangler.jsonc`에서 `OCR_ENABLED`를 `"true"`로 바꿉니다. `OCR_DAILY_LIMIT`의 초기값은 100입니다. 이는 앱 서버를 통한 **UTC 하루 전체 요청 시도 수**의 상한이며, provider 오류도 사용 시도로 계산합니다. 원하는 운영 한도로 조정하세요.

`RATE_LIMITER`는 IP 해시와 작업 종류 기준 분당 10회를 제한합니다. Cloudflare의 분산 Rate Limiting 특성상 이는 초과 호출 완화를 위한 장치이며, 전역 일일 상한은 D1의 원자적 SQL 카운터로 별도 적용합니다. 이미 노출된 Google 키로 다른 곳에서 호출하는 것까지 이 앱이 차단할 수는 없습니다.

## 3. 배포

```bash
npm run server:deploy
```

Wrangler가 보여주는 실제 HTTPS 주소를 기록합니다. 이 명령은 연결한 계정에 배포를 수행하므로 계정과 D1 ID를 먼저 확인합니다. 웹 앱과 API가 같은 Worker 주소에서 동작합니다. 웹은 `VITE_API_BASE_URL`을 비워 같은 Origin의 `/api`를 사용합니다.

기본 허용 Origin에는 Android의 `https://localhost`, 개발용 `http://localhost:5173`, `http://127.0.0.1:5173`가 포함되어 있습니다. 별도 웹 호스트를 쓸 때만 `ALLOWED_ORIGINS`에 정확한 Origin을 추가합니다. `*`를 사용하지 않습니다.

Android 빌드에는 `.env`의 `VITE_API_BASE_URL`에 Worker의 실제 공개 URL을 넣고 `npm run android:sync` 후 APK를 다시 빌드하세요.

## 4. 로컬 개발

```bash
npm run build
npm run db:local
npm run server:dev
```

일반 PC에서 Worker는 보통 `http://localhost:8787`에 열립니다. 웹+API를 함께 확인하려면 이 주소를 사용합니다. Vite 화면을 따로 사용할 경우 `.env`에 `VITE_API_BASE_URL=http://localhost:8787`을 지정하고 다시 실행합니다. 이 로컬 주소는 실제 휴대전화용 APK에 넣지 않습니다.

로컬 OCR 테스트가 필요할 때만 `.dev.vars.example`을 `.dev.vars`로 복사하고 비밀 키를 넣습니다. `.dev.vars`는 Git 제외 파일입니다. 원격 Worker에는 로컬 `.dev.vars`가 자동 전송되지 않으며 `wrangler secret put`을 사용해야 합니다.

`npm run test:api:local`은 로컬 D1을 초기화한 뒤 Worker HTTP 흐름을 검증합니다. 이번 실행 환경에서는 네트워크 인터페이스 조회 시스템 호출 제한으로 Wrangler dev가 시작되지 않았습니다. D1 로컬 마이그레이션, 실제 SQLite에 같은 SQL을 실행한 API 통합 테스트, Worker 배포 dry-run은 별도로 검증했습니다. 일반 PC에서 위 명령으로 재확인하세요.

## API 계약

| API | 인증 | 동작 |
|---|---|---|
| `GET /api/health` | 없음 | 서버 상태, OCR 설정 여부 |
| `GET /api/signs` | 없음 | 등록 간판, `category`·`level` 필터 |
| `GET /api/signs/:id` | 없음 | 간판 상세 |
| `POST /api/ocr` | 전송 동의 + 사용량 제한 | `{image: JPEG data URL, consent: true}` → `{text}` |
| `POST /api/session` | 사용량 제한 | 익명 30일 Bearer 토큰 발급 |
| `POST /api/progress` | Bearer | `{signId, correct}`를 서버 규칙으로 반영 |
| `GET /api/reviews` | Bearer | 현재 복습과 예정 복습 |
| `GET /api/missions` | Bearer | 기록에서 계산한 미션 |
| `POST /api/missions/progress` | Bearer | `{text, source}` 확인 기록 저장, 목표 카운트 직접 입력 금지 |
| `DELETE /api/session` | Bearer | 해당 서버 세션의 학습·발견·토큰 삭제 |

앱은 현재 OCR 이외의 개인 기록 API를 자동 호출하지 않습니다. 로컬 앱의 익명 ID만 알아도 서버 기록에 접근할 수 있는 구조가 아니며, 서버는 별도 토큰의 해시를 저장합니다. 향후 동기화 UI를 추가한다면 opt-in과 로컬/서버 삭제 정책, 만료된 세션의 보존·정리 정책까지 함께 완성해야 합니다.

OCR 이미지는 JPEG 서명, JSON 크기, 동의 여부를 검사하고, 외부 호출에는 15초 timeout을 둡니다. 제공자 오류 본문·키를 클라이언트에 반환하지 않습니다. 원본 사진·OCR 텍스트를 애플리케이션 로그나 D1/R2에 저장하지 않습니다. 사용자가 도감을 저장할 때에는 기기 로컬에만 저장합니다. 선택한 사진은 Canvas에서 다시 인코딩해 원본 메타데이터를 전송하지 않습니다.

## 오류 안내

- `OCR_DISABLED`, `NOT_CONFIGURED`: 서비스 비활성 또는 필수 설정 누락
- `INVALID_OCR_REQUEST`, `INVALID_IMAGE`, `TOO_LARGE`: 잘못된 사진·동의·크기
- `RATE_LIMIT`, `DAILY_LIMIT`: 요청 한도 도달
- `NO_TEXT`: 글자 없음 → 자르기·재촬영·직접 입력
- `OCR_UNAVAILABLE`: 외부 API 오류 또는 timeout
- `UNAUTHORIZED`: 개인 기록 API의 토큰 누락·잘못된 토큰·만료
- `RETRY_CONFLICT`: 동시에 수정되어 변경 재시도 필요

## R2 선택 확장

공용 이미지가 많아지면 `SIGN_IMAGES` 이름으로 R2 binding을 추가할 수 있습니다. `/api/images/:id.svg`는 등록된 간판의 파일명만 제공하도록 구현되어 있습니다. 현재 학습 이미지는 앱 번들에서 읽으므로 R2는 기본 구성에 포함하지 않았고 실서비스 연동 검증도 하지 않았습니다. 개인 사진 업로드 저장소로 사용하지 않습니다.
