# KU94 RUN (통합 모노레포)

고려대학교 94학번 러닝 크루(KU94 RUN)의 **100일 챌린지**, **월간 가민(Garmin) 챌린지**, **과거 시즌 아카이브**를 단일 저장소와 **Firebase Hosting + Cloud Firestore**로 통합한 프로젝트입니다.

- **대표 URL**: https://ku94run-challenge.web.app/ (`/monthly/` 월간 가민 챌린지, `/admin/` 운영진 콘솔)

## 디렉토리 구조

| 경로 | 역할 |
| :--- | :--- |
| `web/` | Next.js 16 + Tailwind 4 + Firebase 기반 통합 웹앱 (`/` 100일 챌린지, `/monthly/` 월간 가민 대시보드, `/admin/` 운영진 콘솔) |
| `pipelines/monthly/` | Garmin Connect 월간 챌린지 자동 탐색·수집·Firestore 발행 파이프라인 |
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

### 2. 월간 가민 파이프라인 (`pipelines/monthly/`)
```bash
cd pipelines/monthly
pip install -r requirements.txt
pytest -v
```

## 배포

```bash
# Firebase Hosting + Firestore 보안 규칙 배포
npx firebase-tools deploy --only hosting,firestore:rules --project ku94run-challenge

# 과거 월간 아카이브 Firestore 1회 시딩
cd pipelines/monthly && FIREBASE_PROJECT_ID=ku94run-challenge python migrate_archives_to_firestore.py
```
