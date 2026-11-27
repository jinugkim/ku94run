# KU94 RUN · 100일 챌린지 웹앱 (ku94run-challenge)

고려대학교 94학번 러닝 모임을 위한 **Next.js 16 + Tailwind CSS + Firebase** 기반 전용 모바일 챌린지 웹앱입니다.  
구글 시트의 수동 입력 및 셀 충돌 한계를 완전히 탈피하고, 관리자 중심의 자립적 챌린지 운영을 지원합니다.

---

## 🚀 주요 기능

### 1. 일반 참여자 기능
- **구글 원클릭 간편 로그인**: 최초 1회 실명 및 학과 등록 후 자동 로그인 유지
- **카카오톡 인앱 브라우저 탈출 가드 (`InAppBrowserGuard`)**:
  - 카카오톡 단톡방에서 접속 시 안드로이드는 Chrome 자동 호출, 아이폰은 Safari 이동 안내 모달 자동 노출
- **오늘의 인증 (`CheckinModal`)**:
  - 당일 및 어제 기록(소급 입력) 간편 인증 지원
  - 최소 기준(4.0km) 및 페이스 자동 검증
  - 모바일 사진 업로드 시 **250KB 이하 자동 압축(Resize & Compression)** 처리
  - 인증 완료 시 축하 폭죽 애니메이션 (`canvas-confetti`)
- **자유 휴식일 사용 토글**: 잔여 휴식일(최대 7일) 카운트 및 원터치 신청
- **실시간 랭킹 & 명예의 전당 (`Leaderboard`)**:
  - 100회 조기 완주자 골드 카드
  - 전체 순위, 누적 횟수, 잔여 휴식일, 검색 기능
- **100일 완주 도장판 & 배지 (`MyRecord`)**:
  - 10x10 바둑판 스탬프 캘린더 (호랑이 발자국 도장 깨기)
  - 10회🥉, 30회🥈, 50회🥇, 100회🏆 배지 쇼케이스
- **단톡방 원클릭 자랑하기 (`ShareModal`)**:
  - Web Share API (`navigator.share`) 기반으로 스마트폰 카카오톡 단톡방에 즉시 인증 카드 전송

### 2. 관리자 콘솔 (`/admin`)
- **지정 관리자**: `jinug.kim@gmail.com` (또는 Firestore `role: admin`)
- **새 챌린지 개설**:
  - 제목, 시작일, 종료일, 목표 횟수(100회), 최대 휴식일(7일), 최소 거리(4km), 제한 페이스 지정
- **시즌 관리**: 챌린지 즉시 시작 / 종료(아카이브) 전환
- **단톡방 일일 브리핑 복사**: 버튼 한 번으로 단톡방용 공지 텍스트 클립보드 복사
- **참여자 기록 오입력 정정/삭제**: 잘못 입력된 거리나 날짜 기록을 관리자가 즉시 삭제/보정

---

## 🛠 실행 및 개발

### 의존성 설치
```bash
npm install
```

### 로컬 실행
```bash
npm run dev
# http://localhost:3000 접속
```

### 빌드 및 프로덕션 실행
```bash
npm run build
npm run start
```

---

## 🔐 환경 변수 설정 (`.env.local`)
Firebase 콘솔에서 웹 앱을 생성한 후 아래 키를 `.env.local`에 등록합니다:

```env
NEXT_PUBLIC_FIREBASE_API_KEY=your_api_key
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
NEXT_PUBLIC_FIREBASE_PROJECT_ID=your_project_id
NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
NEXT_PUBLIC_FIREBASE_APP_ID=your_app_id
```
*(환경 변수 미설정 시에도 로컬 프리뷰 및 데모 모드로 안전하게 구동됩니다)*
