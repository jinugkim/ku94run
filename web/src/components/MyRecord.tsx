'use client';

import React from 'react';
import { useChallenge } from '@/context/ChallengeContext';
import { useAuth } from '@/context/AuthContext';
import { Calendar as CalendarIcon, Trash2, Award } from 'lucide-react';
import { getMilestones } from '@/lib/constants';

export default function MyRecord() {
  const { user } = useAuth();
  const { myLogs, activeChallenge, deleteLog } = useChallenge();

  if (!user) {
    return (
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-8 text-center shadow-sm">
        <p className="text-sm text-gray-500">로그인하시면 나의 러닝 다이어리와 배지를 확인할 수 있습니다.</p>
      </div>
    );
  }

  if (!activeChallenge) {
    return (
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-8 text-center shadow-sm space-y-2">
        <div className="text-2xl">🏃</div>
        <h3 className="text-sm font-bold text-gray-900">현재 진행 중인 크루 챌린지가 없습니다</h3>
        <p className="text-xs text-gray-500">
          새 크루 챌린지가 시작되면 개인 완주 도장판과 마일스톤 배지가 자동으로 열립니다.
        </p>
      </div>
    );
  }

  const runLogs = myLogs.filter((l) => l.type === 'run');
  const restLogs = myLogs.filter((l) => l.type === 'rest');
  const totalRuns = runLogs.length;
  const totalDistanceKm =
    Math.round(runLogs.reduce((acc, l) => acc + (Number(l.distanceKm) || 0), 0) * 10) / 10;

  const targetRuns = activeChallenge?.targetRuns || 100;
  const maxRest = activeChallenge?.maxRestDays || 7;
  const remainingRest = Math.max(0, maxRest - restLogs.length);

  // 100개 칸 생성
  const gridCells = Array.from({ length: targetRuns }, (_, i) => i + 1);

  const handleDelete = async (logId: string, date: string) => {
    const confirmDel = window.confirm(`${date} 기록을 삭제하시겠습니까?`);
    if (confirmDel) {
      await deleteLog(logId);
    }
  };

  return (
    <div className="space-y-4">
      {/* 0. 나의 러닝 누적 요약 스탯 바 */}
      <div className="grid grid-cols-4 divide-x rounded-2xl border border-[#eadfe2] bg-white p-3.5 text-center shadow-sm">
        <div>
          <span className="block text-[10px] font-semibold text-gray-400">총 달린 횟수</span>
          <span className="mt-0.5 block text-sm font-extrabold text-[#7a1735]">{totalRuns}회</span>
        </div>
        <div>
          <span className="block text-[10px] font-semibold text-gray-400">누적 거리</span>
          <span className="mt-0.5 block text-sm font-extrabold text-gray-900">{totalDistanceKm}km</span>
        </div>
        <div>
          <span className="block text-[10px] font-semibold text-gray-400">잔여 휴식</span>
          <span className="mt-0.5 block text-sm font-extrabold text-gray-900">
            {remainingRest}/{maxRest}일
          </span>
        </div>
        <div>
          <span className="block text-[10px] font-semibold text-gray-400">완주 달성률</span>
          <span className="mt-0.5 block text-sm font-extrabold text-[#7a1735]">
            {Math.round((totalRuns / targetRuns) * 100)}%
          </span>
        </div>
      </div>

      {/* 1. 획득 배지 쇼케이스 */}
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-5 shadow-sm">
        <div className="flex items-center gap-2 border-b pb-3">
          <Award size={18} className="text-[#7a1735]" />
          <h3 className="font-bold text-gray-900">챌린지 마일스톤 배지</h3>
        </div>

        <div className="mt-4 grid grid-cols-4 gap-2 text-center">
          {getMilestones(targetRuns).map((m) => {
            const isUnlocked = totalRuns >= m.count;
            return (
              <div
                key={m.count}
                className={`flex flex-col items-center rounded-xl border p-2.5 transition ${
                  isUnlocked
                    ? 'border-[#e9d8b5] bg-[#fffaf0] text-[#7a1735]'
                    : 'border-gray-100 bg-gray-50 opacity-40 grayscale'
                }`}
              >
                <span className="text-2xl">{m.badge}</span>
                <span className="mt-1 text-xs font-bold text-gray-800">{m.name}</span>
                <span className="text-[10px] text-gray-400">
                  {isUnlocked ? '달성 완료' : `${m.count - totalRuns}회 남음`}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. 100일 스탬프 캘린더 (바둑판) */}
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <CalendarIcon size={18} className="text-[#7a1735]" />
            <h3 className="font-bold text-gray-900">{targetRuns}회 완주 도장판</h3>
          </div>
          <span className="text-xs font-extrabold text-[#7a1735]">
            {totalRuns} / {targetRuns} 완료
          </span>
        </div>

        <div className="mt-4 grid grid-cols-10 gap-1.5 sm:gap-2">
          {gridCells.map((dayNum) => {
            const isCompleted = dayNum <= totalRuns;
            const isMilestone = [10, 30, 50, 100].includes(dayNum);

            return (
              <div
                key={dayNum}
                className={`relative flex aspect-square flex-col items-center justify-center rounded-lg border text-[10px] font-bold transition ${
                  isCompleted
                    ? 'border-[#7a1735] bg-[#7a1735] text-white shadow-xs'
                    : isMilestone
                    ? 'border-dashed border-[#b08a42] bg-[#fffcf5] text-[#b08a42]'
                    : 'border-gray-200 bg-gray-50 text-gray-400'
                }`}
              >
                {isCompleted ? (
                  <span>🐾</span>
                ) : isMilestone ? (
                  <span>
                    {dayNum === 10 && '🥉'}
                    {dayNum === 30 && '🥈'}
                    {dayNum === 50 && '🥇'}
                    {dayNum === 100 && '🏆'}
                  </span>
                ) : (
                  <span>{dayNum}</span>
                )}
              </div>
            );
          })}
        </div>

        <div className="mt-3 flex items-center justify-center gap-4 text-[11px] text-gray-500">
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-xs bg-[#7a1735]"></span> 달림 🐾
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-xs border border-dashed border-[#b08a42] bg-[#fffcf5]"></span> 배지 칸
          </span>
          <span className="flex items-center gap-1">
            <span className="inline-block h-3 w-3 rounded-xs bg-gray-100"></span> 미달성
          </span>
        </div>
      </div>

      {/* 3. 최근 내 인증 기록 내역 */}
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-5 shadow-sm">
        <h3 className="font-bold text-gray-900 border-b pb-3">최근 나의 기록</h3>

        {myLogs.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400">
            아직 기록이 없습니다. 오늘의 첫 달리기를 시작해보세요!
          </div>
        ) : (
          <div className="mt-2 divide-y">
            {myLogs.map((log) => (
              <div key={log.id} className="flex items-center justify-between py-3">
                <div className="flex items-center gap-3">
                  <span className="text-xl">{log.type === 'run' ? '🏃' : '☕'}</span>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-gray-900">{log.date}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          log.type === 'run'
                            ? 'bg-[#fdf5f7] text-[#7a1735]'
                            : 'bg-gray-100 text-gray-600'
                        }`}
                      >
                        {log.type === 'run' ? `${log.distanceKm} km` : '자유 휴식'}
                      </span>
                      {log.isRaceOrTrail && (
                        <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold text-amber-800">
                          🏔️ 대회
                        </span>
                      )}
                    </div>
                    {log.pace && (
                      <span className="text-[11px] text-gray-400">페이스: {log.pace}/km</span>
                    )}
                    {log.note && (
                      <p className="text-xs text-gray-600 mt-0.5">"{log.note}"</p>
                    )}
                  </div>
                </div>

                <button
                  onClick={() => handleDelete(log.id, log.date)}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-red-500"
                  title="기록 삭제"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
