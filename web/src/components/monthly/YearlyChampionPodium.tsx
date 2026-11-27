'use client';

import React from 'react';
import { MonthlyYearlyDoc } from '@/types/monthly';
import { Award, Flame, MapPin } from 'lucide-react';

interface YearlyChampionPodiumProps {
  yearly: MonthlyYearlyDoc | null;
}

const MEDAL = ['👑', '🥈', '🥉'];

export default function YearlyChampionPodium({ yearly }: YearlyChampionPodiumProps) {
  if (!yearly || yearly.standings.length === 0) {
    return (
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-6 text-center text-xs text-gray-500 dark:border-[#34262b] dark:bg-[#1c1518] dark:text-gray-400">
        확정된 월별 아카이브가 집계되면 연간 왕중왕(Consistency Champion) 포디움이 표시됩니다.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* 연간 크루 마일스톤 */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-[#eadfe2] bg-white p-3 text-center dark:border-[#34262b] dark:bg-[#1c1518]">
          <Flame size={15} className="mx-auto mb-1 text-[#7a1735] dark:text-[#ff5e84]" />
          <div className="text-[10px] text-gray-500 dark:text-gray-400">{yearly.year} 누적 거리</div>
          <div className="mt-0.5 text-sm font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
            {yearly.milestones.total_distance_km.toLocaleString()}km
          </div>
        </div>
        <div className="rounded-xl border border-[#eadfe2] bg-white p-3 text-center dark:border-[#34262b] dark:bg-[#1c1518]">
          <MapPin size={15} className="mx-auto mb-1 text-[#b08a42]" />
          <div className="text-[10px] text-gray-500 dark:text-gray-400">서울-부산 왕복</div>
          <div className="mt-0.5 text-sm font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
            {yearly.milestones.seoul_busan_roundtrips}회
          </div>
        </div>
        <div className="rounded-xl border border-[#eadfe2] bg-white p-3 text-center dark:border-[#34262b] dark:bg-[#1c1518]">
          <Award size={15} className="mx-auto mb-1 text-emerald-600 dark:text-emerald-400" />
          <div className="text-[10px] text-gray-500 dark:text-gray-400">연간 완주 누적</div>
          <div className="mt-0.5 text-sm font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
            {yearly.milestones.total_finishers}회
          </div>
        </div>
      </div>

      {/* Top 3 포디움 */}
      <section className="rounded-2xl border border-[#e9d8b5] bg-gradient-to-b from-[#fffaf0] to-white p-4 dark:border-[#4b3b24] dark:from-[#261d14] dark:to-[#1c1518]">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-[#765b26] dark:text-[#f0cf85]">
            {yearly.year} Consistency Champion
          </h3>
          <span className="text-[11px] text-gray-500 dark:text-gray-400">
            1~{yearly.latest_month || yearly.completed_months.length}월 확정 기준
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {yearly.podium.map((runner, idx) => (
            <div
              key={runner.name}
              className={`rounded-xl border p-3 text-center ${
                idx === 0
                  ? 'border-[#d6b36a] bg-[#fff5dc] dark:border-[#785e2e] dark:bg-[#332615]'
                  : 'border-[#eadfe2] bg-white/90 dark:border-[#34262b] dark:bg-[#23191d]'
              }`}
            >
              <div className="text-xl">{MEDAL[idx] || `${runner.rank}`}</div>
              <div className="mt-1 truncate text-xs font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
                {runner.name}
              </div>
              <div className="mt-0.5 text-sm font-black text-[#7a1735] dark:text-[#ff5e84]">
                {runner.points}점
              </div>
              {yearly.forecast && (
                <div className="text-[10px] text-gray-500 dark:text-gray-400">
                  예상 {runner.projected_points}점
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* 전체 상위 20위 테이블 */}
      <section className="overflow-hidden rounded-2xl border border-[#eadfe2] bg-white dark:border-[#34262b] dark:bg-[#1c1518]">
        <div className="border-b border-[#eadfe2] px-4 py-3 dark:border-[#34262b]">
          <h4 className="text-xs font-bold text-gray-700 dark:text-gray-300">
            연간 누적 포인트 순위 (Top {yearly.standings.length})
          </h4>
        </div>
        <div className="divide-y divide-[#f2ebed] dark:divide-[#2c2025]">
          {yearly.standings.map((row) => (
            <div key={row.name} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-5 text-center font-bold text-gray-400">{row.rank}</span>
                <div className="min-w-0">
                  <div className="truncate font-bold text-[#2b1b20] dark:text-[#f5e9ec]">{row.name}</div>
                  <div className="text-[10px] text-gray-400">
                    누적 {row.total_distance_km.toLocaleString()}km
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-extrabold text-[#7a1735] dark:text-[#ff5e84]">{row.points}점</div>
                {yearly.forecast && (
                  <div className="text-[10px] text-gray-400">연말 예상 {row.projected_points}점</div>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
