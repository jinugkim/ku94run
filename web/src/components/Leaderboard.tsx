'use client';

import React, { useState } from 'react';
import { useChallenge } from '@/context/ChallengeContext';
import { useAuth } from '@/context/AuthContext';
import { Trophy, Medal, Search, AlertTriangle, CheckCircle, History, FileSpreadsheet } from 'lucide-react';
import ArchiveModal from './ArchiveModal';
import SheetMatrixModal from './SheetMatrixModal';

export default function Leaderboard() {
  const { user } = useAuth();
  const { participants, activeChallenge } = useChallenge();
  const [searchTerm, setSearchTerm] = useState('');
  const [isArchiveOpen, setIsArchiveOpen] = useState(false);
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);

  if (!activeChallenge) {
    return (
      <div className="space-y-4">
        <div className="rounded-2xl border border-[#eadfe2] bg-white p-6 text-center shadow-sm space-y-3">
          <div className="text-2xl">🏆</div>
          <h3 className="text-sm font-bold text-gray-900">현재 진행 중인 크루 챌린지가 없습니다</h3>
          <p className="text-xs text-gray-500 leading-relaxed">
            진행 중인 월간 가민 랭킹은 하단 <strong>월간</strong> 탭에서 확인하실 수 있으며,
            <br />
            지난 2026 시즌 공식 기록은 아래에서 바로 조회할 수 있습니다.
          </p>
          <div className="pt-1 flex justify-center">
            <button
              onClick={() => setIsArchiveOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e2cb9b] bg-[#fffaf0] px-4 py-2 text-xs font-bold text-[#765b26] shadow-2xs transition hover:bg-[#fbf4e2]"
            >
              <History size={14} />
              <span>2026 시즌 명예의 전당 보기</span>
            </button>
          </div>
        </div>
        <ArchiveModal isOpen={isArchiveOpen} onClose={() => setIsArchiveOpen(false)} />
      </div>
    );
  }

  const maxRest = activeChallenge.maxRestDays || 7;
  const targetRuns = activeChallenge.targetRuns || 100;

  // 100회 완주자 명예의 전당
  const finishers = participants.filter((p) => p.isFinished || p.totalRuns >= targetRuns);

  // 검색 필터링
  const filtered = participants.filter((p) =>
    p.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (p.userDepartment && p.userDepartment.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="space-y-4">
      {/* 1. 완주자 명예의 전당 */}
      <div className="overflow-hidden rounded-2xl border border-[#e9d8b5] bg-gradient-to-br from-[#fffdf5] to-[#fff8ea] p-5 shadow-sm">
        <div className="flex flex-col gap-2.5 border-b border-[#e9d8b5]/60 pb-3">
          <div className="flex items-center gap-2">
            <Trophy size={20} className="shrink-0 text-[#b08a42]" />
            <div className="min-w-0">
              <h3 className="font-bold text-[#5c4316]">{targetRuns}회 완주자 명예의 전당</h3>
              <p className="text-xs text-[#8c6b32]">{targetRuns}회 챌린지를 정복한 자랑스러운 동기들</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setIsSheetModalOpen(true)}
              className="flex items-center gap-1 rounded-lg border border-green-300 bg-green-700 px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-green-800 shadow-2xs whitespace-nowrap transition"
            >
              <FileSpreadsheet size={13} />
              <span>출석부 시트</span>
            </button>
            <button
              onClick={() => setIsArchiveOpen(true)}
              className="flex items-center gap-1 rounded-lg border border-[#e2cb9b] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#765b26] hover:bg-[#fbf4e2] shadow-2xs whitespace-nowrap transition"
            >
              <History size={13} />
              <span>2026 기록</span>
            </button>
          </div>
        </div>

        {finishers.length === 0 ? (
          <div className="py-6 text-center text-xs text-[#8c6b32]">
            아직 {targetRuns}회 완주자가 탄생하지 않았습니다.
            <br />
            첫 번째 명예의 전당 주인공이 되어보세요! 🏆
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            {finishers.map((f) => (
              <div
                key={f.userId}
                className="flex items-center gap-2 rounded-xl border border-[#e2cb9b] bg-white px-3 py-2 shadow-xs"
              >
                <span className="text-lg">🏆</span>
                <div>
                  <span className="text-xs font-bold text-gray-900">{f.userName}</span>
                  {f.userDepartment && (
                    <span className="ml-1 text-[10px] text-gray-500">({f.userDepartment})</span>
                  )}
                  <span className="block text-[10px] font-semibold text-[#b08a42]">
                    {f.totalRuns}회 완주 · {f.totalDistanceKm}km
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 2. 전체 순위표 */}
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <h3 className="font-bold text-gray-900">전체 참여자 순위</h3>
            <p className="text-xs text-gray-500">총 {participants.length}명의 동기가 함께 달리는 중</p>
          </div>

          {/* 검색창 */}
          <div className="relative w-36">
            <input
              type="text"
              placeholder="이름 검색"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-1.5 pl-7 pr-2 text-xs text-gray-900 placeholder-gray-400 focus:border-[#7a1735] focus:outline-none"
            />
            <Search size={13} className="absolute left-2.5 top-2.5 text-gray-400" />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-gray-400">
            {searchTerm ? '검색된 동기가 없습니다.' : '아직 참여 기록이 없습니다.'}
          </div>
        ) : (
          <div className="divide-y">
            {filtered.map((p, index) => {
              const isMe = p.userId === user?.uid;
              const isOverRest = p.totalRests > maxRest;

              return (
                <div
                  key={p.userId}
                  className={`flex items-center justify-between py-3.5 transition ${
                    isMe ? 'rounded-xl bg-[#fdf5f7] px-2.5 font-semibold' : ''
                  }`}
                >
                  {/* 순위 & 이름 */}
                  <div className="flex items-center gap-3">
                    <div className="flex w-7 justify-center text-sm font-extrabold text-gray-400">
                      {index === 0 ? (
                        <span className="text-lg">🥇</span>
                      ) : index === 1 ? (
                        <span className="text-lg">🥈</span>
                      ) : index === 2 ? (
                        <span className="text-lg">🥉</span>
                      ) : (
                        <span>{index + 1}</span>
                      )}
                    </div>

                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-gray-900">
                          {p.userName}
                          {isMe && <span className="ml-1 text-xs text-[#7a1735]">(나)</span>}
                        </span>
                        {p.userDepartment && (
                          <span className="text-[11px] text-gray-400">({p.userDepartment})</span>
                        )}
                        {(p.streakDays ?? 0) >= 2 && (
                          <span className="rounded bg-orange-100 px-1.5 py-0.2 text-[9px] font-bold text-orange-700">
                            🔥 {p.streakDays}일 연속
                          </span>
                        )}
                      </div>

                      {/* 누적 거리 & 배지 & 휴식일 */}
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-gray-500">
                        <span className="font-semibold text-gray-700">
                          누적 {p.totalDistanceKm || 0}km
                        </span>
                        <span className="text-gray-300">·</span>
                        <span>휴식 {p.totalRests}/{maxRest}일</span>
                        {isOverRest && (
                          <span className="flex items-center gap-0.5 font-bold text-red-500">
                            <AlertTriangle size={11} /> 허용 초과
                          </span>
                        )}
                        {/* 획득 배지 */}
                        {p.badges.length > 0 && (
                          <div className="flex gap-0.5">
                            {p.badges.includes('10') && <span>🥉</span>}
                            {p.badges.includes('30') && <span>🥈</span>}
                            {p.badges.includes('50') && <span>🥇</span>}
                            {p.badges.includes('100') && <span>🏆</span>}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 달린 횟수 */}
                  <div className="text-right">
                    <span className="text-base font-extrabold text-[#7a1735]">
                      {p.totalRuns}
                      <small className="ml-0.5 text-xs font-normal text-gray-500">회</small>
                    </span>
                    <span className="block text-[10px] text-gray-400">
                      {Math.round((p.totalRuns / targetRuns) * 100)}%
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* 2026 아카이브 모달 & 실시간 출석부 시트 모달 */}
      <ArchiveModal isOpen={isArchiveOpen} onClose={() => setIsArchiveOpen(false)} />
      <SheetMatrixModal isOpen={isSheetModalOpen} onClose={() => setIsSheetModalOpen(false)} />
    </div>
  );
}
