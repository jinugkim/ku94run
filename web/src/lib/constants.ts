export const ADMIN_EMAILS: string[] = [
  'jinug.kim@gmail.com',
];

export const isSuperAdminEmail = (email?: string | null): boolean => {
  if (!email) return false;
  const clean = email.trim().toLowerCase();
  return ADMIN_EMAILS.some((admin) => admin.trim().toLowerCase() === clean);
};

export const DEFAULT_CHALLENGE_CONFIG = {
  title: 'KU94 RUN 챌린지',
  description: '기간 내 1일 4km 이상, 페이스 9분/km 미만 달리기 100회 이상 / 최대 7회 자유 휴식 허용',
  targetRuns: 100,
  maxRestDays: 7,
  minDistanceKm: 4.0,
  maxPacePerKm: '09:00',
  totalDays: 107,
};

export const MILESTONES = [
  { count: 10, badge: '🥉', name: '10회 달성' },
  { count: 30, badge: '🥈', name: '30회 달성' },
  { count: 50, badge: '🥇', name: '50회 달성' },
  { count: 100, badge: '🏆', name: '100회 완주' },
];
