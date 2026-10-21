# Fork에서 개발 과정과 수정 이력 보기

## 이 저장소 열기

1. 전달 ZIP을 완전히 풉니다. `signtalk` 안에 `README.md`, `package.json` 등이 있습니다.
2. Fork에서 기존 로컬 저장소를 여는 기능으로 **`signtalk` 폴더 자체**를 선택합니다.
3. Git의 커밋 그래프, 기능 브랜치, `fix/mobile-state`, 버전 태그를 확인합니다.
4. 커밋을 누르면 변경 파일과 이전/이후 코드 차이를 볼 수 있습니다.

`.git`은 이력 데이터입니다. 소스 파일만 따로 복사하거나 GitHub의 일반 Source ZIP처럼 `.git`을 제외하면 이력을 볼 수 없습니다. 이 전달 ZIP은 `.git`과 별도 복구용 `SignTalk-history.bundle`을 포함합니다.

## 주요 버전과 변경

| 구분 | 내용 |
|---|---|
| 초기 문서 | 원본 계획, 수용 조건, 이력 관리 원칙 |
| `feature/foundation` | React·TypeScript·Capacitor 및 외부 기술 인터페이스 |
| `feature/learning` | 규칙 테스트를 먼저 작성한 뒤 학습·퀴즈·도감·미션 구현 |
| `fix/mobile-state` | 모바일 회귀 테스트가 발견한 상세창 닫힘과 설정 저장 오류 수정 |
| `v0.1.0` | 기본 학습과 모바일 화면 흐름이 검증된 버전 |
| `feature/ocr-server` | OCR 서버, D1 스키마, 인증·사용량 제한 |
| `feature/android-offline` | Android, 글꼴·간판 그림 내장, 웹 오프라인, 추가 검증 |
| `v0.2.0` | 기존 전달 버전; 원본 태그와 14개 커밋 보존 |
| `feature/personal-wordbook` | 저장 모델·마이그레이션·개인 우선·복원 규칙 |
| `feature/ai-translation` | Gemini 번역 API·동의·출력 검증·D1 일일 한도 |
| `feature/translation-ui` | 번역·수정·단어장·학습 화면과 모바일 흐름 테스트 |
| `fix/v03-validation` | 편집 접근성 이름, 퀴즈 중복 뜻, 복습 상태 오류 수정 |
| `release/v0.3.0` | 통합·버전·검증·APK 빌드 문서 |
| `v0.3.0` | 이번 전달 버전 |

개발 기간을 35일로 꾸미거나 커밋 시각을 조정하지 않았습니다. 초기 테스트 명세 커밋은 아직 구현이 없어 실패하고, 다음 구현 및 수정 커밋에서 통과하는 과정을 그대로 남겼습니다. 이전 버전은 그 당시의 기능 범위를 가집니다.

## 내 이름으로 이후 작업하기

전달용 `.git/config`에는 AI 작성자 설정을 제거했습니다. Fork의 사용자 정보 설정에 본인의 Git 이름과 이메일을 넣으세요. 터미널에서는 저장소 안에서 다음을 실행할 수 있습니다.

```bash
git config user.name "본인 이름"
git config user.email "본인 Git 이메일"
```

이후 수정은 새 기능 브랜치를 만들고, 변경 파일을 확인·Stage한 뒤 `feat:`, `fix:`, `test:`, `docs:`와 구체적인 이유를 써서 커밋하세요. 이미 작성된 AI 커밋을 자기 이름으로 바꾸지 않아도 새로운 작업을 자신의 이름으로 이어갈 수 있습니다.

## GitHub에 같은 이력 올리기

현재 GitHub 주소를 전달받지 않았으므로 원격 저장소는 연결하지 않았습니다. 자신의 계정에서 **비어 있는 저장소**를 준비하고 Fork에서 원격 저장소 `origin`을 추가하세요. 작업 공간을 새 저장소의 ZIP으로 덮어쓰지 마세요.

터미널에서 같은 작업을 하려면 다음과 같습니다. 예시 URL은 자신의 실제 주소로 바꿉니다.

```bash
git remote add origin https://github.com/YOUR-ACCOUNT/signtalk.git
git push -u origin main
git push origin --all
git push origin --tags
```

이미 `origin`이 있으면 중복 추가하지 말고 `git remote -v`로 확인하세요. 기존 커밋이 들어 있는 다른 저장소에는 강제 Push하지 말고 별도 브랜치로 가져와 비교합니다.

이력은 `.git`에 이미 있으므로 처음부터 다시 커밋할 필요가 없습니다. 브랜치와 태그까지 올리면 GitHub에서도 단계와 버전을 확인할 수 있습니다.

## 이력 복구용 Bundle

`.git`이 유실되었을 때만 새 폴더에 복원합니다.

```bash
git clone SignTalk-history.bundle signtalk-restored
cd signtalk-restored
git branch -a
git log --graph --oneline --all
```

이 명령은 이력과 소스를 함께 복원합니다. ZIP의 정상 저장소를 이미 열었다면 실행할 필요가 없습니다. 브랜치들은 원격 추적 브랜치로 보일 수 있으며 Fork에서 원하는 브랜치를 체크아웃하면 됩니다.
