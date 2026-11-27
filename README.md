# KU94 RUN (통합 모노레포)

고려대학교 94학번 러닝 크루(KU94 RUN)의 **100일 챌린지**, **월간 가민(Garmin) 챌린지**, **과거 시즌 아카이브**, **카카오톡 일일 코칭 발송**을 단일 저장소와 Google Platform(Firebase Hosting, Cloud Firestore, Cloud Run, Cloud Scheduler)으로 통합한 프로젝트입니다.

## 디렉토리 구조

| 경로 | 역할 |
| :--- | :--- |
| `web/` | Next.js 16 + Tailwind 4 + Firebase 기반 통합 웹앱 (`/` 100일 챌린지, `/monthly/` 월간 가민 대시보드, `/admin/` 운영진 콘솔) |
| `services/kakao-auth/` | Cloud Run (`asia-northeast3`) + Firestore 기반 카카오 OAuth 토큰 및 일일 발송 중복 방지 API (FastAPI) |
| `pipelines/monthly/` | Garmin Connect 월간 챌린지 수집·룰 코칭·Firestore 발행 및 08:00 KST 카카오 발송 파이프라인 |
| `pipelines/sheet-archive/` | 2026년 100일 챌린지 구글시트 수집 스크립트 및 GAS 아카이브 |
| `data/` | 2026년 100일 아카이브(`archive-100days/`) 및 월간 챌린지 YAML/과거 스냅샷(`monthly/`) |
| `firebase.json`, `firestore.rules`, `.firebaserc` | Firebase Hosting 및 강화된 Firestore 보안 규칙 설정 |

## 로컬 실행 및 검증

### 1. 통합 웹앱 (`web/`)
```bash
cd web
npm ci
npm run dev      # http://localhost:3000
npm run build    # web/out 정적 빌드
```

### 2. Cloud Run 카카오 인증 서비스 (`services/kakao-auth/`)
```bash
cd services/kakao-auth
pip install -r requirements.txt
pytest -v
```

### 3. 월간 가민 파이프라인 (`pipelines/monthly/`)
```bash
cd pipelines/monthly
pip install -r requirements.txt
pytest -v
```

## 프로덕션 배포 및 전환 체크리스트

1. **Cloud Run 배포 (`ku94run-kakao-auth`, 서울 리전)**:
   ```bash
   gcloud run deploy ku94run-kakao-auth \
     --source services/kakao-auth \
     --region asia-northeast3 \
     --allow-unauthenticated \
     --set-env-vars "GOOGLE_CLOUD_PROJECT=ku94run-challenge,KAKAO_REST_API_KEY=...,KAKAO_CLIENT_SECRET=...,ADMIN_TOKEN=...,SYNC_TOKEN=..."
   ```
2. **기존 Cloudflare D1 토큰 무중단 이관**:
   ```bash
   curl -s -H "Authorization: Bearer $KAKAO_SYNC_TOKEN" \
     "https://run-teller-kakao-auth.jinug-kim.workers.dev/internal/tokens" > kakao_tokens_backup.json
   curl --fail -X POST "https://<CLOUD_RUN_URL>/admin/import" \
     -H "Authorization: Bearer $ADMIN_TOKEN" -H "Content-Type: application/json" \
     --data-binary @kakao_tokens_backup.json
   ```
3. **과거 월간 아카이브 Firestore 시딩 (1회)**:
   ```bash
   cd pipelines/monthly
   python migrate_archives_to_firestore.py
   ```
4. **Firebase Hosting & 보안 규칙 배포**:
   ```bash
   npx firebase-tools deploy --only hosting,firestore:rules --project ku94run-challenge
   ```
5. **Cloud Scheduler 타겟 전환**: `ku94run-1-collect`, `ku94run-2-send`의 `workflow_dispatch` URL을 `jinugkim/ku94run`의 `monthly-collect.yml`, `monthly-kakao.yml`로 변경하고, 카카오 개발자 콘솔 Redirect URI에 `https://<CLOUD_RUN_URL>/oauth/callback` 등록.
