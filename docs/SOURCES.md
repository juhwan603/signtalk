# 출처와 라이선스

## 프로젝트 자료

- 사용자가 첨부한 「한국간판읽기앱 구현계획서」를 `implementation-plan.md`로 보존했습니다.
- 간판 재현 SVG, 앱 아이콘, 카드 번역·문화 설명·실용 문장은 이 프로젝트용으로 작성했습니다. 실제 점포의 사진·로고·상표 파일을 가져오지 않았습니다. 문화 해설은 일반적 학습 설명이며 전문 한국어 교사의 전체 검수는 별도입니다.
- Noto Sans KR 원본: https://github.com/google/fonts/tree/main/ofl/notosanskr
- 한글 글꼴은 필요한 문자 범위를 포함한 WOFF2로 변환했고, 라이선스 원문은 `public/fonts/OFL.txt`에 포함했습니다. SVG 글자 윤곽과 아이콘에도 이 글꼴을 활용했습니다.
- 앱 아이콘 UI는 `lucide-react`를 사용하며 패키지 라이선스를 따릅니다. 다른 npm/Gradle 의존성은 각각의 패키지 라이선스를 따릅니다.

## 구현 시 확인한 공식 문서

- Capacitor 8 환경: https://capacitorjs.com/docs/getting-started/environment-setup
- Android 변경 사항: https://capacitorjs.com/docs/updating/8-0
- Camera: https://capacitorjs.com/docs/apis/camera
- 네이티브 TTS: https://github.com/capacitor-community/text-to-speech
- Cloud Vision OCR: https://docs.cloud.google.com/vision/docs/ocr
- Worker rate limit: https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/
- Fork 기능 및 저장소 지원: https://git-fork.com/
- CI actions: https://github.com/actions/checkout, https://github.com/actions/setup-node, https://github.com/actions/setup-java, https://github.com/actions/upload-artifact

설치 버전은 `package-lock.json`과 Android Gradle 파일을 기준으로 합니다. 원본 강의자료 자체를 별도로 열람하거나 참조한 것으로 표시하지 않습니다. 이번 구현의 입력은 첨부된 텍스트 계획서입니다.

## v0.3.0 AI 번역 구현 확인 자료 (2026-10-21)

- Gemini 구조화 출력 및 REST responseFormat: https://ai.google.dev/gemini-api/docs/generate-content/structured-output
- generateContent REST 레퍼런스: https://ai.google.dev/api/generate-content
- 기본 모델과 구조화 출력 지원: https://ai.google.dev/gemini-api/docs/models/gemini-3.5-flash-lite

API 계약 구현에 참고했습니다. 실제 키를 통한 호출/번역 품질 검증 결과를 뜻하지 않습니다. 기존 30개 원본 콘텐츠·이미지·라이선스는 변경하지 않았습니다.
