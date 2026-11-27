'use client';

import React, { useMemo, useState } from 'react';
import { useMonthlyData } from '@/hooks/useMonthlyData';
import RankTrendChart from './RankTrendChart';
import YearlyChampionPodium from './YearlyChampionPodium';
import MonthlyArchiveView from './MonthlyArchiveView';
import { Activity, Clock, Search, Share2, Trophy, Users } from 'lucide-react';

type SubTab = 'current' | 'yearly' | 'archives';

export default function MonthlyDashboard() {
  const { current, archives, yearlyByYear, loading, error } = useMonthlyData();
  const [subTab, setSubTab] = useState<SubTab>('current');
  const [search, setSearch] = useState('');
  const [shareCopied, setShareCopied] = useState(false);

  const activeYear = current?.year || archives[0]?.year || new Date().getFullYear();
  const yearlyDoc = yearlyByYear[activeYear] || null;

  const filteredParticipants = useMemo(() => {
    if (!current) return [];
    const q = search.trim().toLowerCase();
    return current.participants.filter(
      (p) => p.distance_km > 0 && (!q || p.name.toLowerCase().includes(q))
    );
  }, [current, search]);

  const handleShare = async () => {
    const shareUrl = `${window.location.origin}/monthly/`;
    const shareText = current
      ? `[${current.challenge_name}]\n크루 누적 ${current.summary.total_distance_km.toLocaleString()}km · 참여 ${current.summary.participant_count}명 · 완주 ${current.summary.goal_achievers}명 (D-${current.summary.remaining_days})`
      : 'KU94 RUN 월간 가민 챌린지 리포트';

    if (navigator.share) {
      try {
        await navigator.share({ title: 'KU94 RUN 월간 챌린지', text: shareText, url: shareUrl });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setShareCopied(true);
      setTimeout(() => setShareCopied(false), 2000);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="py-16 text-center text-xs text-gray-400">
        월간 가민 챌린지 데이터를 불러오는 중...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 상단 헤더 카드 */}
      <section className="rounded-2xl bg-gradient-to-br from-[#7a1735] to-[#520d22] p-4 text-white shadow-md">
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-wider">
              MONTHLY GARMIN CHALLENGE
            </span>
            <h2 className="mt-1.5 text-base font-extrabold leading-snug">
              {current ? current.challenge_name : '월간 가민 러닝 챌린지'}
            </h2>
            {current?.updated_at && (
              <p className="mt-1 text-[11px] text-white/75">
                최근 갱신: {current.updated_at.slice(0, 16).replace('T', ' ')} KST
              </p>
            )}
          </div>
          <button
            onClick={handleShare}
            className="flex shrink-0 items-center gap-1 rounded-xl bg-white/15 px-2.5 py-1.5 text-[11px] font-bold text-white transition hover:bg-white/25 active:scale-95"
          >
            <Share2 size={13} />
            <span>{shareCopied ? '복사됨' : '공유'}</span>
          </button>
        </div>

        {/* 크루 요약 2x2 배너 */}
        {current && (
          <div className="mt-3.5 grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-xs">
              <div className="flex items-center gap-1 text-[10px] text-white/80">
                <Activity size={12} /> 함께 달린 거리
              </div>
              <div className="mt-0.5 text-base font-black">
                {current.summary.total_distance_km.toLocaleString()} km
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-xs">
              <div className="flex items-center gap-1 text-[10px] text-white/80">
                <Users size={12} /> 참여 러너 / 평균
              </div>
              <div className="mt-0.5 text-base font-black">
                {current.summary.participant_count}명 · {current.summary.avg_distance_km}km
              </div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-xs">
              <div className="flex items-center gap-1 text-[10px] text-white/80">
                <Trophy size={12} /> 목표 완주 ({current.target_distance_km}km)
              </div>
              <div className="mt-0.5 text-base font-black">{current.summary.goal_achievers}명</div>
            </div>
            <div className="rounded-xl bg-white/10 p-2.5 backdrop-blur-xs">
              <div className="flex items-center gap-1 text-[10px] text-white/80">
                <Clock size={12} /> 남은 기간
              </div>
              <div className="mt-0.5 text-base font-black">D-{current.summary.remaining_days}</div>
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
          {error}
        </div>
      )}

      {/* 하위 세그먼트 탭 */}
      <div className="grid grid-cols-3 gap-1 rounded-xl border border-[#eadfe2] bg-white p-1 dark:border-[#34262b] dark:bg-[#1c1518]">
        {(
          [
            ['current', '이번 달 현황'],
            ['yearly', '연간 왕중왕'],
            ['archives', '월별 아카이브'],
          ] as Array<[SubTab, string]>
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setSubTab(key)}
            className={`rounded-lg py-2 text-xs font-bold transition ${
              subTab === key
                ? 'bg-[#7a1735] text-white shadow-2xs dark:bg-[#ff5e84] dark:text-[#121013]'
                : 'text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* 1. 이번 달 현황 */}
      {subTab === 'current' && (
        <div className="space-y-4">
          {current ? (
            <>
              <RankTrendChart snapshots={current.recent_snapshots} />

              <section className="overflow-hidden rounded-2xl border border-[#eadfe2] bg-white shadow-2xs dark:border-[#34262b] dark:bg-[#1c1518]">
                <div className="flex items-center justify-between gap-2 border-b border-[#eadfe2] px-4 py-3 dark:border-[#34262b]">
                  <h3 className="text-sm font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
                    크루 실시간 순위 ({filteredParticipants.length}명)
                  </h3>
                  <div className="relative w-32">
                    <Search size={12} className="absolute left-2.5 top-2.5 text-gray-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="이름 검색"
                      className="w-full rounded-lg border border-gray-200 bg-gray-50 py-1.5 pl-7 pr-2 text-xs text-gray-800 outline-none focus:border-[#7a1735] dark:border-[#34262b] dark:bg-[#23191d] dark:text-gray-100"
                    />
                  </div>
                </div>

                <div className="divide-y divide-[#f2ebed] dark:divide-[#2c2025]">
                  {filteredParticipants.map((p) => (
                    <div key={`${p.rank}-${p.name}`} className="flex items-center justify-between px-4 py-2.5 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-center font-bold text-gray-400">
                          {p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : p.rank}
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate font-bold text-[#2b1b20] dark:text-[#f5e9ec]">
                              {p.name}
                            </span>
                            {p.tier === 'super_rabbit' && (
                              <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                ⚡슈퍼토끼
                              </span>
                            )}
                            {p.tier === 'rabbit' && (
                              <span className="shrink-0 rounded-full bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-[#7a1735] dark:bg-rose-900/40 dark:text-rose-300">
                                🐰토끼
                              </span>
                            )}
                          </div>
                          {p.delta_km && p.delta_km > 0 ? (
                            <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">
                              +{p.delta_km.toFixed(1)}km 상승
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <span className="shrink-0 font-extrabold text-[#7a1735] dark:text-[#ff5e84]">
                        {p.distance_km.toFixed(2)} km
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </>
          ) : (
            <div className="rounded-2xl border border-[#eadfe2] bg-white p-6 text-center text-xs text-gray-500 dark:border-[#34262b] dark:bg-[#1c1518] dark:text-gray-400">
              이번 달 가민 챌린지 데이터가 아직 수집되지 않았습니다.
            </div>
          )}
        </div>
      )}

      {/* 2. 연간 왕중왕 */}
      {subTab === 'yearly' && <YearlyChampionPodium yearly={yearlyDoc} />}

      {/* 3. 월별 아카이브 */}
      {subTab === 'archives' && <MonthlyArchiveView archives={archives} />}
    </div>
  );
}
