'use client';

import React from 'react';
import { useChallenge } from '@/context/ChallengeContext';
import { MapPin, Trophy, Flame, Users } from 'lucide-react';

export default function MilestoneStatsCard() {
  const { logs, participants, activeChallenge } = useChallenge();

  // 달리기 로그만 집계
  const runLogs = logs.filter((l) => l.type === 'run');
  const totalKm = Math.round(runLogs.reduce((sum, l) => sum + (l.distanceKm || 0), 0) * 10) / 10;
  const totalRuns = runLogs.length;
  const activeParticipantsCount = participants.filter((p) => p.totalRuns > 0).length;

  // 랜드마크 계산: 서울-부산 왕복 (800km 기준)
  const busanRoundTrips = Math.round((totalKm / 800) * 10) / 10;

  // 다음 단체 목표 계산 (예: 500km, 1,000km, 2,000km, 5,000km, 10,000km)
  const groupTargets = [500, 1000, 2000, 5000, 10000];
  const nextTarget = groupTargets.find((t) => t > totalKm) || totalKm + 1000;
  const progressPercent = Math.min(100, Math.round((totalKm / nextTarget) * 100));

  return (
    <div className="rounded-2xl border border-[#eadfe2] bg-white p-4.5 shadow-sm">
      <div className="flex items-center justify-between border-b pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#7a1735]/10 text-[#7a1735]">
            <MapPin size={17} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-gray-900">🐯 94 동기 누적 마일리지</h3>
            <p className="text-[11px] text-gray-500">동기들이 다 함께 달려온 총거리</p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-base font-extrabold text-[#7a1735]">{totalKm.toLocaleString()}</span>
          <span className="text-xs font-bold text-gray-500 ml-0.5">km</span>
        </div>
      </div>

      {/* 3개 핵심 메트릭 그리드 */}
      <div className="my-3 grid grid-cols-3 divide-x rounded-xl bg-[#fbf8f5] py-2.5 text-center">
        <div>
          <span className="text-[10px] text-gray-500">참여 동기</span>
          <p className="text-sm font-bold text-gray-900">{activeParticipantsCount}명</p>
        </div>
        <div>
          <span className="text-[10px] text-gray-500">총 달린 횟수</span>
          <p className="text-sm font-bold text-gray-900">{totalRuns.toLocaleString()}회</p>
        </div>
        <div>
          <span className="text-[10px] text-gray-500">서울~부산 환산</span>
          <p className="text-sm font-bold text-[#7a1735]">
            {totalKm >= 400 ? `${busanRoundTrips}회 왕복` : `${Math.round((totalKm / 400) * 100)}% 편도`}
          </p>
        </div>
      </div>

      {/* 다음 단체 목표 게이지 바 */}
      <div className="space-y-1.5 pt-1">
        <div className="flex justify-between text-[11px]">
          <span className="text-gray-500">다음 단체 목표: {nextTarget.toLocaleString()}km</span>
          <span className="font-bold text-[#7a1735]">{progressPercent}% 달성</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#b08a42] to-[#7a1735] transition-all duration-500"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>
    </div>
  );
}
