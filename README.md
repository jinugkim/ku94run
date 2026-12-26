# KU94 RUN (통합 모노레포)

고려대학교 94학번 러닝 크루(KU94 RUN)의 **100일 챌린지**, **월간 가민(Garmin) 챌린지**, **과거 시즌 아카이브**를 단일 저장소와 **Google Platform(Firebase Hosting · Cloud Firestore · Cloud Run Job · Cloud Scheduler)**으로 통합한 프로젝트입니다.

- **대표 URL**: https://ku94run.web.app/ (`/monthly/` 월간 가민 챌린지, `/admin/` 운영진 콘솔; 구 사이트 `ku94run-challenge`는 `https://ku94run.web.app/:path`로 301 리다이렉트)
- **월간 수집 아키텍처**: `Cloud Scheduler` → `Cloud Run Job (ku94run-monthly-collect, asia-northeast3, Python 3.12)` → `Cloud Firestore` (GitHub Actions 미사용)

## 디렉토리 구조

| 경로 | 역할 |
| :--- | :--- |
| `web/` | Next.js 16 (`output: 'export'`) + React 19 + Tailwind CSS 4 + Firebase 기반 통합 정적 웹앱 (`/` 100일·월간, `/monthly/` 월간 가민, `/admin/` 운영진) |
| `pipelines/monthly/` | Garmin Connect 월간 챌린지 자동 수집·Firestore 발행 Cloud Run Job (`Dockerfile`, `main.py`, `garmin_token_store.py`, `test_monthly_pipeline.py`) |
| `pipelines/sheet-archive/` | 2026년 100일 챌린지 구글시트 수집 스크립트 및 GAS 아카이브 |
| `data/` | 2026년 100일 아카이브(`archive-100days/`) 및 월간 챌린지 YAML/과거 스냅샷(`monthly/`) |
| `firebase.json`, `firestore.rules`, `.firebaserc` | Firebase Hosting (`ku94run`, `ku94run-challenge`) 및 Firestore 보안 규칙 설정 |
| `.github/workflows/`, `.githooks/` | TypeScript CI 게이트(`ci.yml`), WIF OIDC 무키 자동 배포(`deploy-web.yml`), 레거시 Pages 리다이렉트(`redirect-legacy-pages.yml`), 로컬 커밋 훅(`pre-commit`) |

## 품질 게이트 및 CI/CD

- **로컬 커밋 훅 활성화** (최초 1회):
  ```bash
  git config core.hooksPath .githooks
  ```
  민감 파일(`.env`, `*.pem`/`*.key`/`*.p12`) 및 평문 시크릿 패턴을 차단하고 `cd web && npx tsc --noEmit`을 자동 실행합니다.
- **CI 검증 (`.github/workflows/ci.yml`)**: `main` 푸시·PR 시 Node 22 환경에서 `web/` TypeScript 타입 검사(`npx tsc --noEmit`) 실행.
- **자동 배포 (`.github/workflows/deploy-web.yml`)**: `web/**`, `data/archive-100days/**`, `firebase.json`, `firestore.rules` 변경이 `main`에 푸시되면 `data/archive-100days/`를 `web/public/data/`로 동기화한 뒤 정적 빌드(`npm run build`)하고 **WIF OIDC 무키 인증**으로 Firebase Hosting + Firestore Rules를 자동 배포합니다.
- **의존성 감시 (`.github/dependabot.yml`)**: 매주 월요일 09:00 KST `npm`(`/web`) 및 `github-actions` 업데이트 점검.

## 수동 배포 및 운영 명령

```bash
# 1. 로컬 정적 빌드 및 Firebase Hosting + Firestore 보안 규칙 수동 배포
mkdir -p web/public/data && cp -R data/archive-100days/. web/public/data/
cd web && npm ci && npx tsc --noEmit && npm run build && cd ..
npx firebase-tools deploy --only hosting,firestore:rules --project ku94run-challenge

# 2. Cloud Run Job 배포 (run-teller, asia-northeast3)
gcloud run jobs deploy ku94run-monthly-collect \
  --source pipelines/monthly \
  --project run-teller \
  --region asia-northeast3 \
  --set-env-vars "FIREBASE_PROJECT_ID=ku94run-challenge"

# 3. Garmin 계정 환경변수 설정 (최초 1회)
gcloud run jobs update ku94run-monthly-collect \
  --project run-teller \
  --region asia-northeast3 \
  --update-env-vars "GARMIN_EMAIL=...,GARMIN_PASSWORD=..."

# 4. 수동 즉시 수집 실행
gcloud run jobs execute ku94run-monthly-collect --project run-teller --region asia-northeast3

# 5. 완료된 월간 챌린지 단발성 아카이브 백필 (monthly_current/latest 미덮어쓰기)
# ARCHIVE_ONLY_UUID, ARCHIVE_ONLY_YEAR, ARCHIVE_ONLY_MONTH, ARCHIVE_ONLY_TARGET_KM 환경변수 지정 실행
```
