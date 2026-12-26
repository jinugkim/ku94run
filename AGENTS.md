# `ku94run` Agent Guidelines

상위 워크스페이스 규칙([AGENTS.md](file:///Users/miracleyujoo/yuja-soft/AGENTS.md))을 상속하며, `ku94run` 전용 웹·Firestore 규칙을 정의합니다.

## 1. 아키텍처 및 핵심 불변식
- **스택**: `web/` Next.js 16 + React 19 + TypeScript + Tailwind CSS (Static Export) → Firebase Hosting (`ku94run-challenge`) + Cloud Firestore.
- **Firestore 보안 규칙**: `firestore.rules` 수정 시 반드시 `firestore-rules-author` 서브에이전트에 위임한다.
- **아카이브 동기화**: `.github/workflows/deploy-web.yml`이 `data/archive-100days/`를 `web/public/data/`로 동기화한 뒤 정적 빌드·배포한다.

## 2. 결정론적 품질 게이트 & 검증
- **로컬 검증**: `cd web && npx tsc --noEmit` (배포 전 `npm run build`)
- **커밋 훅**: 최초 1회 `git config core.hooksPath .githooks` 활성화 (`.githooks/pre-commit`이 `.env`/키 차단 + `web` `npx tsc --noEmit` 자동 실행).
- **CI 및 의존성 감시**: `.github/workflows/ci.yml` (TypeScript 게이트), `.github/workflows/deploy-web.yml` (`@v7`), `.github/dependabot.yml` (매주 월요일 09:00 KST, `npm` `/web` + `github-actions`).
