export type UserRole = 'admin' | 'member';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string; // 실명
  department?: string; // 학과
  role: UserRole;
  photoURL?: string;
  createdAt: number;
  updatedAt?: number;
}

export type ChallengeStatus = 'draft' | 'active' | 'completed';

export interface Challenge {
  id: string;
  title: string;
  description?: string;
  year: number;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  totalDays: number; // e.g. 107
  targetRuns: number; // e.g. 100
  maxRestDays: number; // e.g. 7
  minDistanceKm: number; // e.g. 4.0
  maxPacePerKm?: string; // e.g. "09:00"
  spreadsheetId?: string; // 연동된 구글 스프레드시트 ID
  sheetUrl?: string; // 연동된 구글 스프레드시트 URL
  sheetWebhookUrl?: string; // 실시간 자동 기록용 Google Apps Script 웹훅 URL
  status: ChallengeStatus;
  createdAt: number;
}

export type LogType = 'run' | 'rest';

export interface RunLog {
  id: string;
  challengeId: string;
  userId: string;
  userName: string;
  userDepartment?: string;
  date: string; // YYYY-MM-DD
  type: LogType;
  distanceKm?: number;
  pace?: string; // e.g. "05:40"
  durationMinutes?: number;
  durationSeconds?: number;
  note?: string;
  isRaceOrTrail?: boolean;
  cheers?: { [userId: string]: 'clap' | 'fire' };
  verified?: boolean;
  createdAt: number;
  updatedAt?: number;
}

export interface ParticipantSummary {
  userId: string;
  userName: string;
  userDepartment?: string;
  totalRuns: number;
  totalRests: number;
  totalDistanceKm: number;
  streakDays: number;
  isFinished: boolean; // 목표 횟수 달성 여부
  finishDayIndex?: number; // 완주 일차
  lastRunDate?: string;
  badges: string[]; // ["10", "30", "50", "100"]
}
