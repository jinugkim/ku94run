# KU94 RUN 통합 웹앱 (`web/`)

고려대학교 94학번 러닝 모임을 위한 **Next.js 16 (`output: 'export'`) + React 19 + Tailwind CSS 4 + Firebase** 기반 모바일 챌린지 정적 웹앱입니다.  
구글 시트의 수동 입력 및 셀 충돌 한계를 개선하고, 관리자 중심의 시즌·월간 챌린지 운영을 지원합니다.

---

## 주요 라우트 및 기능

- `/`: 통합 메인 (활성 챌린지 유무에 따라 100일 챌린지 또는 월간 가민 탭 기본 표시, 마일스톤 동적 계산)
- `/monthly/`: 월간 Garmin Connect 챌린지 실시간 순위 및 아카이브
- `/admin/`: 운영진 콘솔 (프로덕션 환경에서는 인증된 관리자 계정만 접근 허용)

### 1. 일반 참여자 기능
- **구글 원클릭 간편 로그인**: 최초 1회 실명 및 학과 등록 후 자동 로그인 유지
- **카카오톡 인앱 브라우저 탈출 가드 (`InAppBrowserGuard`)**:
  - 카카오톡 단톡방에서 접속 시 안드로이드는 Chrome 자동 호출, 아이폰은 Safari 이동 안내 모달 자동 노출
- **오늘의 인증 (`CheckinModal`)**:
  - 당일 및 어제 기록(소급 입력) 간편 인증 지원
  - 최소 거리 및 페이스 자동 검증
  - 모바일 사진 업로드 시 **250KB 이하 자동 압축(Resize & Compression)** 처리
  - 인증 완료 시 축하 폭죽 애니메이션 (`canvas-confetti`)
- **자유 휴식일 사용 토글**: 잔여 휴식일 카운트 및 원터치 신청
- **실시간 랭킹 & 명예의 전당 (`Leaderboard`)**:
  - 조기 완주자 골드 카드, 전체 순위, 누적 횟수, 잔여 휴식일, 검색 기능 (활성 챌린지 부재 시 빈 스탬프·명예의 전당 영역 숨김)
- **완주 도장판 & 배지 (`MyRecord`)**:
  - 목표 횟수 기반 동적 스탬프 캘린더 및 단계별 마일스톤 배지
- **단톡방 원클릭 자랑하기 (`ShareModal`)**:
  - Web Share API (`navigator.share`) 기반으로 스마트폰 카카오톡 단톡방에 인증 카드 전송

### 2. 관리자 콘솔 (`/admin`)
- **지정 관리자**: `jinug.kim@gmail.com` (또는 Firestore `role: admin`)
- **새 챌린지 개설**:
  - 제목, 시작일, 종료일, 목표 횟수, 최대 휴식일, 최소 거리, 제한 페이스 지정
- **시즌 관리**: 챌린지 시작 / 종료(아카이브) 전환
- **단톡방 일일 브리핑 복사**: 단톡방용 공지 텍스트 클립보드 복사
- **참여자 기록 오입력 정정/삭제**: 잘못 입력된 거리나 날짜 기록 삭제/보정

---

## 실행 및 빌드

### 의존성 설치 (Node 22 권장)
```bash
npm ci
```

### 로컬 개발 서버 실행
```bash
npm run dev
# http://localhost:3000 접속
```

### 타입 검증 및 정적 빌드 (`web/out` 생성)
```bash
npx tsc --noEmit
npm run build
```
*(정적 익스포트(`output: 'export'`) 방식이므로 `npm run start`가 아닌 Firebase Hosting으로 `web/out`을 배포합니다.)*

---

## 환경 변수 설정 (`.env.local`)
`.env.local.example`을 참고하여 Firebase 웹 앱 설정 키를 `.env.local`에 등록합니다:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```
*(로컬 개발 시 환경 변수 미설정 상태에서도 기본 fallback 값으로 UI 프리뷰가 구동됩니다.)*
