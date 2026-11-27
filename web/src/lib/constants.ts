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
  description: '기간 내 설정된 최소 거리와 페이스 기준으로 목표 횟수를 달성하는 크루 챌린지',
  targetRuns: 100,
  maxRestDays: 7,
  minDistanceKm: 4.0,
  maxPacePerKm: '09:00',
  totalDays: 107,
};

export interface MilestoneStep {
  count: number;
  badge: string;
  name: string;
}

/**
 * 챌린지 목표 횟수(targetRuns)에 맞춰 10% · 30% · 50% · 완주 마일스톤을 동적으로 생성합니다.
 */
export function getMilestones(targetRuns: number): MilestoneStep[] {
  const target = Math.max(4, Math.round(targetRuns || 100));
  const step1 = Math.max(1, Math.round(target * 0.1));
  const step2 = Math.max(step1 + 1, Math.round(target * 0.3));
  const step3 = Math.max(step2 + 1, Math.round(target * 0.5));
  const finalStep = Math.max(step3 + 1, target);

  return [
    { count: step1, badge: '🥉', name: `${step1}회 달성` },
    { count: step2, badge: '🥈', name: `${step2}회 달성` },
    { count: step3, badge: '🥇', name: `${step3}회 달성` },
    { count: finalStep, badge: '🏆', name: `${finalStep}회 완주` },
  ];
}

export const MILESTONES: MilestoneStep[] = getMilestones(100);
