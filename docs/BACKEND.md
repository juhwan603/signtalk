# OCR·AI 번역 서버 설정 · v0.3.0

실제 사진 인식과 자동 번역에는 본인의 Cloudflare 계정, Google Cloud Vision 키, Google Gemini API 키가 필요합니다. 소스와 APK에는 비밀키나 배포 서버 주소가 들어 있지 않습니다. 서버를 설정하지 않아도 직접 입력·개인 편집·단어장·학습·퀴즈·복습·백업은 사용할 수 있습니다.

## 1. D1 만들기 또는 기존 DB 유지하기

프로젝트 `signtalk` 폴더에서 실행합니다.

```bash
npm ci
npx wrangler login
npx wrangler d1 create signtalk-db
```

v0.2 서버가 이미 있다면 **새 DB를 만들지 말고 기존 database_id를 사용**하세요. `wrangler.jsonc`의 0으로 된 database_id를 실제 값으로 바꿉니다. 초기 파일을 다시 생성하거나 기존 마이그레이션을 고치지 말고 다음을 실행합니다.

```bash
npm run db:remote
```

- `0001_initial.sql`: 기존 스키마
- `0002_catalog.sql`: 보존한 30개 간판
- `0003_translation_usage.sql`: 새로운 번역 요청 횟수 테이블

새 마이그레이션은 일일 호출 카운터만 추가하고 이전 학습/카탈로그를 삭제하지 않습니다. 개인 단어장 원본과 수정 내용은 기기 로컬에 보관하므로 별도 서버 DB 마이그레이션 대상이 아닙니다.

## 2. 키는 Worker secret으로만 저장

Google Cloud에서 Cloud Vision API를 활성화하고, Gemini API를 사용할 수 있는 프로젝트와 API 키를 준비합니다. 필요한 결제·할당량 설정은 각 계정에서 확인하세요. 키는 관련 API로 제한하고 클라이언트에 넣지 않습니다.

```bash
npx wrangler secret put GOOGLE_VISION_API_KEY
npx wrangler secret put GEMINI_API_KEY
```

각 명령의 입력 프롬프트에 해당 비밀키를 입력합니다. **`VITE_` 변수, 앱 설정, Android 리소스, Git에 비밀키를 넣지 마세요.**

`wrangler.jsonc`의 vars를 설정합니다.

```json
{
  "OCR_ENABLED": "true",
  "OCR_DAILY_LIMIT": "100",
  "TRANSLATION_ENABLED": "true",
  "TRANSLATION_DAILY_LIMIT": "100",
  "TRANSLATION_MODEL": "gemini-3.5-flash-lite"
}
```

모델 ID는 서버 설정입니다. 계정에서 사용 가능한 구조화 출력 지원 Gemini 모델로 바꿀 수 있습니다. 기본값은 공식 문서에서 확인한 `gemini-3.5-flash-lite`입니다. 실제 키를 통한 모델 이용 가능성·응답 품질은 이번 작업에서 확인하지 않았습니다.

OCR과 번역은 각각 분당 IP 기준 제한과 D1 원자적 **UTC 하루 전체 호출 시도 상한**을 적용합니다. 외부 API 실패도 한도를 소비합니다. 앱 서버를 통하지 않는 다른 키 사용은 통제하지 않으므로 제공자 계정의 비용/할당량 설정도 함께 관리하세요. 현재 전역 상한은 작업별 100회이며 운영 상황에 맞게 조정합니다.

## 3. 서버 배포 및 상태 확인

```bash
npm run server:deploy
```

출력된 HTTPS Worker 주소를 기록하고 브라우저에서 아래 주소를 확인합니다.

```text
https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev/api/health
```

필수 설정이 있으면 `ocrConfigured`와 `translationConfigured`가 `true`입니다. 이 값은 설정 존재 여부이며, 실제 제공자 인증이나 할당량의 성공을 보장하지 않습니다. 실제 사진으로 전체 흐름을 확인해야 합니다.

웹과 API는 같은 Worker에서 동작합니다. CORS에는 Android의 `https://localhost`가 반드시 포함되어야 합니다. 개발용 localhost와 별도 웹 호스트는 정확한 Origin만 등록합니다. `*`는 사용하지 않습니다.

## 4. Android에 서버 주소 반영

프로젝트 루트에서 `.env.example`을 `.env`로 복사하고 **공개 주소만** 입력합니다.

```dotenv
VITE_API_BASE_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev
```

그런 다음 웹 파일을 Android에 복사하고 새 APK를 빌드합니다.

```powershell
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

생성 위치: `android/app/build/outputs/apk/debug/app-debug.apk`. 제공 APK는 서버 주소가 비어 있으므로 외부 서비스를 사용하려면 이 단계로 다시 빌드해야 합니다. 새로운 PC의 디버그 키가 달라 설치 충돌이 생기면 [ANDROID.md](ANDROID.md)의 백업·복원 절차를 따르세요.

## 5. 사용 흐름

1. 앱 → **간판 번역** → 촬영 또는 사진 선택.
2. 사진과 인식 문구 전송에 동의 → **사진 인식·자동 번역**.
3. 한국어 원문 확인. 틀린 글자를 수정한 경우 새 문구로 번역을 다시 요청합니다.
4. 저장한 개인 번역이 있으면 우선 사용하고, 정확히 일치하는 기본 간판은 원본 설명을 사용합니다. 그 외 새 문구만 AI로 자동 번역합니다.
5. 영어/한국어 번역·단어 뜻·쉬운 설명·문화 해설을 확인·수정 후 **내 단어장에 저장**.
6. 실패할 경우 원문은 유지됩니다. 직접 내용을 입력하거나 원문만 저장할 수 있습니다. 영어 뜻을 추가해야 학습 정답으로 쓰입니다.

## API 계약

| API | 요청/응답 | 보호 |
|---|---|---|
| `GET /api/health` | 설정 상태 | 키/계정 정보 미반환 |
| `POST /api/ocr` | `{ image: JPEG data URL, consent: true }` → `{ text }` | 동의, 크기/JPEG, 15초 외부 timeout, OCR 호출 한도 |
| `POST /api/translate` | `{ text: 한국어 1~500자, consent: true }` → `{ text, translation, provider, model }` | 동의, 요청 길이, 30초 외부 timeout, 별도 호출 한도, Zod 출력 검증 |
| `GET /api/signs[/:id]` | 기본 카탈로그 | 기존 동작 유지 |
| `POST/DELETE /api/session` | 익명 서버 세션 생성/삭제 | 30일 Bearer 토큰 해시 보관 |
| `POST /api/progress` | 기본 간판 학습 | Bearer, 동시 수정 검사 |
| `GET /api/reviews` | 서버 세션 복습 | Bearer |
| `GET /api/missions` | 서버 세션 미션 | Bearer |
| `POST /api/missions/progress` | 기본 간판 사진 확인 기록 | Bearer, 중복 방지 |

`translation`은 `meaning`, `explanation`, `culture`의 `{ko,en}`, `vocabulary` 배열, `romanization`, `phrase`, `category`, `level`을 포함합니다. 앱은 OCR/번역 외의 개인 기록 API를 자동 호출하지 않습니다. 신규 개인 단어의 학습은 기기에서 처리하며 서버 세션과 자동 동기화하지 않습니다.

Gemini REST `generationConfig.responseFormat.text`의 JSON Schema를 사용하고 응답은 다시 검증합니다. 잘린 출력, 빈 필수 해설, 차단/거절, 잘못된 JSON은 오류로 처리합니다. 간판의 문구는 번역 대상 데이터로 보내며 도구 호출이나 URL 실행은 제공하지 않습니다. AI 결과는 여전히 사용자의 내용 검토가 필요합니다.

사진은 리사이즈·재인코딩 후 Vision에만 보내고, Gemini에는 인식/수정한 문자만 보냅니다. 앱 서버는 사진·원문·번역 결과를 로그나 D1/R2에 기록하지 않으며 호출 횟수만 저장합니다. Google 측 데이터 처리는 사용하는 서비스/계정의 약관이 적용됩니다.

## 오류와 수동 대체

- `NOT_CONFIGURED`, `OCR_DISABLED`, `TRANSLATION_DISABLED`: 서버 URL/키/활성화/DB/한도 바인딩 확인.
- `RATE_LIMIT`, `DAILY_LIMIT`: 잠시 기다리거나 직접 입력.
- `NO_TEXT`: 간판 부분 자르기, 재촬영, 직접 입력.
- `OCR_UNAVAILABLE`, `TRANSLATION_UNAVAILABLE`: 제공자 오류/timeout. 사용자에게 내부 오류나 키는 반환하지 않음.
- `INVALID_TRANSLATION`: 형식/필수 내용 불완전. 기존 원문을 유지하고 직접 작성.
- `OFFLINE`, `NETWORK`: 연결 확인. 저장한 개인 단어는 오프라인 사용 가능.

## 로컬 검증

```bash
npm run build
npm run db:local
npm run server:dev
```

일반 PC에서 보통 `http://localhost:8787`로 열립니다. 로컬 키는 `.dev.vars.example`을 `.dev.vars`로 복사해 넣고 커밋하지 않습니다. 설정이 없는 상태에서는 비활성 오류 처리를 검증할 수 있습니다.

이번 실행 환경은 `uv_interface_addresses` 시스템 호출 제한으로 Wrangler HTTP dev 서버 시작이 실패했습니다. **로컬 HTTP 통합 성공으로 표시하지 않습니다.** 실제 SQLite 테스트, D1 마이그레이션, 배포 dry-run은 별도로 통과했습니다. 일반 PC에서는 `npm run test:api:local`로 제공된 HTTP smoke 검사를 수행할 수 있습니다.

R2는 기존의 공용 간판 이미지 선택 확장만 유지합니다. 이 업데이트에는 자동 클라우드 단어장 동기화나 개인 사진 서버 저장을 추가하지 않았습니다.
