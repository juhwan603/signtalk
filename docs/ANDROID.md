# Android 휴대전화에서 실행하기

이 프로젝트는 웹 화면을 보여주는 문서가 아니라, Capacitor의 네이티브 카메라·음성·저장소와 연결한 Android 앱입니다. 앱 ID는 `com.signtalk.app`, 지원 최소 버전은 Android 7.0(API 24)입니다. 최신 Android System WebView를 권장합니다.

## 준비물

- Windows PC와 Android 휴대전화, 데이터 전송 가능한 USB 케이블
- Node.js 22.13 이상(24 권장)
- Android Studio Otter 2025.2.1 이상
- Android SDK Platform 36, Build Tools 36.0.0, Platform Tools
- Gradle JDK 21: Android Studio의 Gradle JDK 설정에서 선택

Gradle Wrapper가 포함되어 있으므로 Gradle을 따로 설치할 필요는 없습니다. 첫 빌드에는 인터넷이 필요합니다.

## A. 제공된 디버그 APK로 설치

전달된 `SignTalk-v0.3.0-debug.apk`를 휴대전화로 복사하여 열고 설치합니다. Android가 요청하면 해당 파일 관리자에 대해 APK 설치를 허용하세요. 설치 후 앱 이름은 **간판톡**입니다.

이 APK는 개발·시연용 디버그 서명을 사용합니다. 스토어 배포용 서명본이 아닙니다. 같은 앱 ID의 다른 키로 서명한 앱이 이미 있다면 업데이트가 거절될 수 있습니다. 삭제 전 앱에서 백업을 내보내면 기록을 복원할 수 있습니다. 로컬에서 다시 빌드하면 PC의 별도 디버그 키를 사용하므로 기존 제공 APK와 키가 다를 수 있습니다.

## 기존 v0.2.0에서 데이터 옮기기

1. **기존 앱을 삭제하기 전에** 나의 기록 → 백업 내보내기로 JSON을 휴대전화 밖이나 다운로드 폴더에 저장하고 파일이 있는지 확인합니다.
2. 새 APK를 열어 설치합니다. 기존 앱과 서명 키가 다르면 Android가 업데이트를 거절합니다. 이 경우 백업이 확보된 뒤 기존 앱을 삭제하고 새 APK를 설치합니다.
3. 새 앱 → 나의 기록 → 백업 가져오기 → 기존 JSON 선택. v0.2 형식은 자동으로 새 형식으로 변환됩니다.
4. 기존 학습/사진/퀴즈와 단어장을 확인합니다. 앞으로 같은 서명 키를 유지하면 정상 업데이트가 가능하므로 자신의 개발 키를 보관하세요.

**이번 제공 APK는 첨부 v0.2.0 APK와 서명 인증서가 다름을 확인했습니다.** 따라서 v0.2.0 위에 바로 덮어 설치할 수 없습니다. 반드시 기존 앱에서 백업을 내보낸 뒤 삭제·새 설치·백업 복원을 진행하세요. 이전 APK의 서명 개인 키는 제공되지 않았으므로 같은 키로 재서명할 수 없습니다. 새 APK는 개발·시연용 디버그 키를 사용합니다.

## B. 소스에서 PC로 빌드·실행

`signtalk` 폴더에서 PowerShell 또는 명령 프롬프트를 엽니다.

```powershell
npm ci
npm run android:sync
npm run android:open
```

Android Studio에서 Gradle 동기화 완료를 기다립니다. 휴대전화의 개발자 옵션에서 USB 디버깅을 켜고, USB 연결 후 휴대전화의 디버깅 허용 창을 확인합니다. Android Studio의 실행 기기 목록에서 휴대전화를 선택한 뒤 Run을 누릅니다.

CLI로 실행하려면 다음 명령을 사용합니다.

```powershell
npm run android:run
```

설치 가능한 APK만 다시 만들려면 다음을 실행합니다.

```powershell
npm run android:sync
cd android
.\gradlew.bat assembleDebug
```

생성 위치는 `android/app/build/outputs/apk/debug/app-debug.apk`입니다. macOS/Linux에서는 `./gradlew assembleDebug`를 사용합니다. `JAVA_HOME`은 JDK 21, `ANDROID_HOME`은 자신의 Android SDK 폴더를 가리켜야 합니다. Android Studio가 생성한 `local.properties`는 Git에 올리지 않습니다.

**화면 코드를 수정한 뒤에는 반드시 `npm run android:sync`를 다시 실행하세요.** 기존 Android 앱이 예전 웹 코드를 사용하는 가장 흔한 원인입니다.

## C. 실제 사진 OCR·AI 번역 활성화

[BACKEND.md](BACKEND.md)의 순서로 Worker를 배포하고 Vision과 Gemini 키를 서버 secret에 설정합니다. 프로젝트 루트 `.env`에 공개 Worker 주소를 넣습니다.

```dotenv
VITE_API_BASE_URL=https://YOUR-WORKER.YOUR-SUBDOMAIN.workers.dev
```

실제 주소로 바꾸고 `npm run android:sync` 후 다시 빌드합니다. `VITE_` 변수는 APK에 포함되므로 비밀 키를 넣으면 안 됩니다. Worker CORS 설정에 Android 앱의 Origin인 `https://localhost`가 포함되어야 합니다.

서버 설정 전에도 학습·퀴즈·복습·여행 표현·직접 입력·개인 편집·단어장·미션은 사용할 수 있습니다. 사진은 선택·자르기까지 가능하고 자동 인식·번역은 서버 연결이 필요하다는 안내를 표시합니다.

## 휴대전화에서 확인할 항목

| 확인 | 기대 동작 |
|---|---|
| 첫 실행/재실행 | 설정과 학습 위치가 유지됨 |
| 비행기 모드 | 번들 간판·상세·퀴즈·복습이 열림 |
| 카메라와 갤러리 | 실제 기기 화면이 열리고 취소해도 앱 학습이 유지됨 |
| 사진 촬영 중 프로세스 복구 | Android가 앱을 회수한 뒤 복원된 카메라 결과를 번역 화면에서 다시 받음 |
| 발음 | 한국어 TTS 재생; 음성이 없으면 설치 안내 |
| 음성 데이터 미설치 | Android 설정의 텍스트 음성 변환에서 한국어 음성 설치 후 재확인 |
| 뒤로 가기 | 상세창 닫기 → 학습 화면 → 앱 종료 |
| 전체 삭제 | 로컬 학습·단어장 사진·점수·설정이 사라지고 온보딩으로 돌아감 |
| 화면 회전/글자 확대 | 버튼과 문구가 가려지지 않음 |
| 백업 공유 | Android 공유 창으로 JSON 내보내기 후 같은 앱에 다시 가져오기 |

물리적 기기에서의 카메라·음성·공유 동작은 기기 제조사와 설치된 음성/카메라 앱에 따라 차이가 있어 직접 확인해야 합니다. APK 빌드 성공과 실기기 동작 검증은 별개의 단계입니다.
