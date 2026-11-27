'use client';

import React, { useMemo, useState } from 'react';
import { MonthlyArchiveDoc } from '@/types/monthly';

interface MonthlyArchiveViewProps {
  archives: MonthlyArchiveDoc[];
}

export default function MonthlyArchiveView({ archives }: MonthlyArchiveViewProps) {
  const [selectedYm, setSelectedYm] = useState<string>(archives[0]?.year_month || '');

  const currentArchive = useMemo(
    () => archives.find((a) => a.year_month === selectedYm) || archives[0] || null,
    [archives, selectedYm]
  );

  if (!archives.length || !currentArchive) {
    return (
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-6 text-center text-xs text-gray-500 dark:border-[#34262b] dark:bg-[#1c1518] dark:text-gray-400">
        저장된 월별 아카이브가 아직 없습니다.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* 월 선택 가로 스크롤 필 */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {archives.map((arch) => {
          const active = arch.year_month === currentArchive.year_month;
          return (
            <button
              key={arch.year_month}
              onClick={() => setSelectedYm(arch.year_month)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                active
                  ? 'border-[#7a1735] bg-[#7a1735] text-white dark:border-[#ff5e84] dark:bg-[#ff5e84] dark:text-[#121013]'
                  : 'border-[#eadfe2] bg-white text-gray-600 hover:border-[#7a1735]/40 dark:border-[#34262b] dark:bg-[#1c1518] dark:text-gray-300'
              }`}
            >
              {arch.year}.{String(arch.month).padStart(2, '0')}
            </button>
          );
        })}
      </div>

      {/* 선택된 월 최종 순위표 */}
      <section className="overflow-hidden rounded-2xl border border-[#eadfe2] bg-white dark:border-[#34262b] dark:bg-[#1c1518]">
        <div className="border-b border-[#eadfe2] px-4 py-3 dark:border-[#34262b]">
          <h3 className="text-sm font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
            {currentArchive.title}
          </h3>
          <p className="mt-0.5 text-[11px] text-gray-500 dark:text-gray-400">
            {(currentArchive.end_date || '').replace(/T\d{2}:\d{2}:\d{2}(\.\d+)?$/, '')} · 목표{' '}
            {currentArchive.target_distance_km}km · 참가 {currentArchive.participants.length}명
          </p>
        </div>

        <div className="divide-y divide-[#f2ebed] dark:divide-[#2c2025]">
          {currentArchive.participants.map((p) => (
            <div key={`${p.rank}-${p.name}`} className="flex items-center justify-between px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 text-center font-bold text-gray-400">
                  {p.rank === 1 ? '🥇' : p.rank === 2 ? '🥈' : p.rank === 3 ? '🥉' : p.rank}
                </span>
                <span className="truncate font-bold text-[#2b1b20] dark:text-[#f5e9ec]">{p.name}</span>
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
              <span className="shrink-0 font-extrabold text-[#7a1735] dark:text-[#ff5e84]">
                {p.distance_km.toFixed(2)} km
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
