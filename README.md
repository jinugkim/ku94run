# KU94 RUN (통합 모노레포)

고려대학교 94학번 러닝 크루(KU94 RUN)의 **100일 챌린지**, **월간 가민(Garmin) 챌린지**, **과거 시즌 아카이브**를 단일 저장소와 **Google Platform(Firebase Hosting · Cloud Firestore · Cloud Run Job · Cloud Scheduler)**으로 통합한 프로젝트입니다.

- **대표 URL**: https://ku94run-challenge.web.app/ (`/monthly/` 월간 가민 챌린지, `/admin/` 운영진 콘솔)
- **월간 수집 아키텍처**: `Cloud Scheduler` → `Cloud Run Job (ku94run-monthly-collect, asia-northeast3)` → `Cloud Firestore` (GitHub Actions 미사용)

## 디렉토리 구조

| 경로 | 역할 |
| :--- | :--- |
| `web/` | Next.js 16 + Tailwind 4 + Firebase 기반 통합 웹앱 (`/` 100일, `/monthly/` 월간 가민, `/admin/` 운영진) |
| `pipelines/monthly/` | Garmin Connect 월간 챌린지 자동 수집·Firestore 발행 Cloud Run Job (`Dockerfile`, `main.py`, `garmin_token_store.py`) |
| `pipelines/sheet-archive/` | 2026년 100일 챌린지 구글시트 수집 스크립트 및 GAS 아카이브 |
| `data/` | 2026년 100일 아카이브(`archive-100days/`) 및 월간 챌린지 YAML/과거 스냅샷(`monthly/`) |
| `firebase.json`, `firestore.rules`, `.firebaserc` | Firebase Hosting 및 강화된 Firestore 보안 규칙 설정 |

## 배포 및 운영 명령

```bash
# 1. Firebase Hosting + Firestore 보안 규칙 배포
cd web && npm ci && npm run build && cd ..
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
```
