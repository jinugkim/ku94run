export type AchievementTier = 'super_rabbit' | 'rabbit' | 'none';

export interface MonthlyParticipant {
  name: string;
  rank: number;
  distance_km: number;
  delta_km?: number;
  tier?: AchievementTier;
}

export interface MonthlySnapshot {
  date: string;
  participants: Array<{
    name: string;
    rank: number;
    distance_km: number;
  }>;
}

export interface MonthlySummary {
  total_distance_km: number;
  participant_count: number;
  total_joined: number;
  goal_achievers: number;
  avg_distance_km: number;
  remaining_days: number;
}

export interface MonthlyCurrentDoc {
  year: number;
  month: number;
  year_month: string;
  challenge_name: string;
  target_distance_km: number;
  remaining_days: number;
  summary: MonthlySummary;
  participants: MonthlyParticipant[];
  recent_snapshots: MonthlySnapshot[];
  updated_at: string;
}

export interface MonthlyArchiveDoc {
  year: number;
  month: number;
  year_month: string;
  title: string;
  end_date: string;
  target_distance_km: number;
  achievement_tiers?: Record<string, number>;
  participants: MonthlyParticipant[];
}

export interface YearlyStanding {
  rank: number;
  name: string;
  points: number;
  projected_points: number;
  total_distance_km: number;
  cumulative_by_month: Array<{ month: number; points: number }>;
}

export interface MonthlyYearlyDoc {
  year: number;
  completed_months: number[];
  latest_month?: number;
  forecast: boolean;
  standings: YearlyStanding[];
  podium: YearlyStanding[];
  milestones: {
    total_distance_km: number;
    seoul_busan_roundtrips: number;
    total_finishers: number;
  };
  updated_at: string;
}
