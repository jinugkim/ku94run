# `ku94run` Agent Guidelines

상위 워크스페이스 규칙([AGENTS.md](file:///Users/miracleyujoo/yuja-soft/AGENTS.md))을 상속하며, `ku94run` 전용 웹·파이프라인·Firestore 규칙을 정의합니다.

## 1. 아키텍처 및 핵심 불변식
- **웹 스택**: `web/` Next.js 16 (`output: 'export'`) + React 19 + TypeScript 5 + Tailwind CSS 4 → Firebase Hosting (`ku94run-challenge` 프로젝트의 `ku94run` 사이트, `ku94run-challenge` 사이트는 301 리다이렉트) + Cloud Firestore. (`web/AGENTS.md`는 `next dev`가 자동 관리하므로 임의 삭제·편집하지 않는다.)
- **월간 수집 파이프라인**: `pipelines/monthly/` Python 3.12 (`python:3.12-slim`) Cloud Run Job (`ku94run-monthly-collect`, `run-teller` 프로젝트 / `asia-northeast3`) → `ku94run-challenge` Firestore 발행. 챌린지 제목에서 목표 거리를 자동 추론하며, `ARCHIVE_ONLY_UUID` 설정 시 완료 월간 챌린지만 단발성 백필한다.
- **Firestore 보안 규칙**: `firestore.rules` 수정 시 반드시 `firestore-rules-author` 서브에이전트에 위임한다.
- **아카이브 동기화**: `.github/workflows/deploy-web.yml`이 `data/archive-100days/`를 `web/public/data/`로 동기화한 뒤 정적 빌드하고 WIF OIDC(`google-github-actions/auth@v3`) 무키 인증으로 Firebase Hosting + Firestore Rules를 배포한다.

## 2. 결정론적 품질 게이트 & 검증
- **로컬 검증**:
  - 웹: `cd web && npx tsc --noEmit` (배포 전 `npm run build`)
  - 월간 파이프라인: `pipelines/monthly/test_monthly_pipeline.py` 단위 테스트 실행
- **커밋 훅**: 최초 1회 `git config core.hooksPath .githooks` 활성화 (`.githooks/pre-commit`이 `.env`/키 차단 + `web` `npx tsc --noEmit` 자동 실행).
- **CI 및 의존성 감시**: `.github/workflows/ci.yml` (Node 22 TypeScript 게이트), `.github/workflows/deploy-web.yml` (Node 22 + WIF OIDC 자동 배포, `@v7`), `.github/workflows/redirect-legacy-pages.yml` (수동 레거시 Pages 리다이렉트), `.github/dependabot.yml` (매주 월요일 09:00 KST, `npm` `/web` + `github-actions`).
