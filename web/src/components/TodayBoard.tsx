'use client';

import React, { useState } from 'react';
import { useChallenge } from '@/context/ChallengeContext';
import { useAuth } from '@/context/AuthContext';
import { format } from 'date-fns';
import { Flame, Coffee, Share2, CheckCircle2, Trophy, Clock } from 'lucide-react';
import Link from 'next/link';
import { isSuperAdminEmail } from '@/lib/constants';
import CheckinModal from './CheckinModal';
import ShareModal from './ShareModal';
import PwaInstallPrompt from './PwaInstallPrompt';
import MilestoneStatsCard from './MilestoneStatsCard';

export default function TodayBoard({ onOpenAdmin }: { onOpenAdmin?: () => void } = {}) {
  const { user, profile, isAdmin, signInWithGoogle, signInAsDev, openProfileModal } = useAuth();
  const { activeChallenge, myLogs, logs, todayLog, addLog, toggleCheer, participants } = useChallenge();

  const [isCheckinOpen, setIsCheckinOpen] = useState(false);
  const [editingLog, setEditingLog] = useState<any>(null);
  const [shareData, setShareData] = useState<{ title: string; text: string } | null>(null);

  const [todayStr, setTodayStr] = useState('');

  React.useEffect(() => {
    setTodayStr(format(new Date(), 'yyyy-MM-dd'));
  }, []);

  // 내 누적 통계
  const myRuns = myLogs.filter((l) => l.type === 'run').length;
  const myRests = myLogs.filter((l) => l.type === 'rest').length;
  const maxRest = activeChallenge?.maxRestDays || 7;
  const targetRuns = activeChallenge?.targetRuns || 100;
  const remainingRest = Math.max(0, maxRest - myRests);

  // 챌린지 활성 기간 상태 판별
  const isChallengeActive = Boolean(
    activeChallenge &&
    activeChallenge.status === 'active' &&
    (!activeChallenge.startDate || todayStr >= activeChallenge.startDate) &&
    (!activeChallenge.endDate || todayStr <= activeChallenge.endDate)
  );

  const isChallengeUpcoming = Boolean(
    activeChallenge &&
    activeChallenge.startDate &&
    todayStr < activeChallenge.startDate
  );

  const isChallengeEnded = Boolean(
    activeChallenge &&
    (activeChallenge.status === 'completed' || (activeChallenge.endDate && todayStr > activeChallenge.endDate))
  );

  // 오늘 달린 전체 동기 로그
  const todayAllLogs = logs.filter((l) => l.date === todayStr);
  const todayRunners = todayAllLogs.filter((l) => l.type === 'run');

  // 자유 휴식 신청
  const handleRestCheck = async () => {
    if (!user) {
      alert('로그인이 필요합니다.');
      return;
    }
    if (!isChallengeActive) {
      alert('진행 중인 챌린지 기간에만 자유 휴식을 등록할 수 있습니다.');
      return;
    }
    if (todayLog) {
      alert('이미 오늘의 기록(달리기 또는 휴식)이 등록되어 있습니다.');
      return;
    }
    const confirmRest = window.confirm(
      `오늘 자유 휴식을 사용하시겠습니까?\n(남은 자유 휴식: ${remainingRest} / ${maxRest}일)`
    );
    if (!confirmRest) return;

    await addLog({
      date: todayStr,
      type: 'rest',
      note: '자유 휴식',
    });
  };

  const handleSuccessShare = (distance: number, totalRuns: number) => {
    setShareData({
      title: `🐯 ${activeChallenge?.title || 'KU94 RUN 챌린지'}`,
      text: `${profile?.displayName || '동기'}님이 오늘 ${distance}km를 달렸습니다!\n현재 누적: ${totalRuns} / ${targetRuns}회 (남은 휴식: ${remainingRest}일)`,
    });
  };

  return (
    <div className="space-y-4">
      {/* 0. PWA 홈 화면 설치 유도 배너 */}
      <PwaInstallPrompt />

      {/* 1. 상단 챌린지 진행 상황 바 */}
      {activeChallenge && (
        <div className="rounded-2xl border border-[#eadfe2] bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-[#7a1735]">
              {activeChallenge.title}
            </span>
            <span className="rounded-full bg-[#fdf5f7] px-2 py-0.5 text-[11px] font-semibold text-[#7a1735]">
              {isChallengeActive ? '진행 중' : isChallengeUpcoming ? '시작 전' : '종료됨'}
            </span>
          </div>
          <p className="mt-1 text-xs text-gray-500">
            기간: {activeChallenge.startDate} ~ {activeChallenge.endDate} (총 {activeChallenge.totalDays}일)
          </p>
        </div>
      )}

      {/* 2. 내 오늘 현황 카드 */}
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-5 shadow-sm">
        {!user ? (
          <div className="py-4 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7a1735]/10 text-2xl">
              🐯
            </div>
            <h3 className="font-bold text-gray-900">KU94 RUN에 오신 것을 환영합니다!</h3>
            <p className="mt-1 text-xs text-gray-500">
              구글 로그인 후 내 달리기 기록을 남기고 동기들과 함께 달려보세요.
            </p>
            <button
              onClick={signInWithGoogle}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#7a1735] py-3 text-sm font-bold text-white shadow-md hover:bg-[#5d1028] active:scale-95 transition"
            >
              Google 계정으로 시작하기
            </button>
          </div>
        ) : (
          <div>
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <span className="text-xs font-semibold text-gray-400">
                  {activeChallenge ? '내 챌린지 현황' : '내 프로필'}
                </span>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-gray-900">
                    {profile?.displayName || user.displayName || '동기'}님
                    {profile?.department && (
                      <span className="ml-1.5 text-xs font-normal text-gray-500">
                        ({profile.department})
                      </span>
                    )}
                  </h3>
                  <button
                    onClick={openProfileModal}
                    className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-semibold text-[#7a1735] hover:bg-gray-100"
                  >
                    {profile?.department ? '수정' : '학과 등록'}
                  </button>
                </div>
                {activeChallenge && participants.find((p) => p.userId === user?.uid)?.streakDays ? (
                  (participants.find((p) => p.userId === user?.uid)?.streakDays ?? 0) >= 2 && (
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-extrabold text-orange-700">
                      🔥 {participants.find((p) => p.userId === user?.uid)?.streakDays}일 연속 달리는 중!
                    </span>
                  )
                ) : null}
              </div>
              {isChallengeActive ? (
                <div className="text-right">
                  <span className="text-xs text-gray-400">목표 달성률</span>
                  <p className="text-sm font-extrabold text-[#7a1735]">
                    {Math.round((myRuns / targetRuns) * 100)}%
                  </p>
                </div>
              ) : isAdmin && !isSuperAdminEmail(user?.email || profile?.email) ? (
                <span className="rounded-full bg-[#7a1735]/10 px-2.5 py-1 text-[11px] font-bold text-[#7a1735]">
                  운영진
                </span>
              ) : null}
            </div>

            {/* 챌린지 상태별 컨텐츠 분기 */}
            {!activeChallenge ? (
              <div className="py-6 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#7a1735]/10 text-[#7a1735]">
                  <Trophy size={20} />
                </div>
                <h4 className="font-bold text-gray-800">현재 개설된 챌린지 시즌이 없습니다</h4>
                <p className="mt-1 text-xs text-gray-500">
                  {isAdmin
                    ? '운영진 메뉴에서 새로운 챌린지 시즌(시작/종료일, 목표 등)을 개설해 보세요.'
                    : '운영진이 새 챌린지 시즌을 준비 중입니다. 잠시만 기다려 주세요!'}
                </p>
                {isAdmin && (
                  <button
                    onClick={onOpenAdmin}
                    className="mt-3.5 inline-flex items-center gap-1.5 rounded-xl bg-[#7a1735] px-4 py-2 text-xs font-bold text-white shadow-md hover:bg-[#5d1028] transition"
                  >
                    <Trophy size={14} />
                    새 챌린지 개설하기
                  </button>
                )}
              </div>
            ) : isChallengeUpcoming ? (
              <div className="py-6 text-center">
                <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Clock size={20} />
                </div>
                <h4 className="font-bold text-gray-900">{activeChallenge.title}</h4>
                <p className="mt-1 text-xs font-bold text-amber-700">챌린지 시작 준비 중</p>
                <p className="mt-1 text-[11px] text-gray-500">
                  기간: {activeChallenge.startDate} ~ {activeChallenge.endDate}
                </p>
                <p className="mt-2 text-[11px] text-gray-400">
                  시즌 시작일({activeChallenge.startDate})부터 달리기 인증 및 휴식 기능이 열립니다.
                </p>
              </div>
            ) : isChallengeEnded ? (
              <div className="py-6 text-center">
                <h4 className="font-bold text-gray-900">{activeChallenge.title}</h4>
                <p className="mt-1 text-xs font-bold text-gray-500">시즌이 종료되었습니다</p>
                <p className="mt-2 text-xs text-gray-500">
                  최종 결과 및 명예의 전당은 랭킹 탭에서 확인하실 수 있습니다.
                </p>
              </div>
            ) : (
              <div>
                {/* 누적 횟수 & 잔여 휴식 통계 */}
                <div className="my-4 grid grid-cols-3 divide-x rounded-xl bg-[#fbf8f5] p-3 text-center">
                  <div>
                    <span className="text-[11px] text-gray-500">달린 횟수</span>
                    <p className="text-base font-bold text-[#7a1735]">{myRuns}회</p>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500">남은 목표</span>
                    <p className="text-base font-bold text-gray-800">
                      {Math.max(0, targetRuns - myRuns)}회
                    </p>
                  </div>
                  <div>
                    <span className="text-[11px] text-gray-500">남은 휴식</span>
                    <p
                      className={`text-base font-bold ${
                        remainingRest === 0 ? 'text-red-500' : 'text-gray-800'
                      }`}
                    >
                      {remainingRest} / {maxRest}일
                    </p>
                  </div>
                </div>

                {/* 오늘 액션 버튼 */}
                {todayLog ? (
                  <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-center">
                    <div className="flex items-center justify-center gap-1.5 text-sm font-bold text-green-800">
                      <CheckCircle2 size={18} className="text-green-600" />
                      {todayLog.type === 'run'
                        ? `오늘 ${todayLog.distanceKm}km 달리기 완료!${todayLog.isRaceOrTrail ? ' 🏔️ (대회 참가)' : ''}`
                        : '오늘 자유 휴식 사용 중'}
                    </div>
                    <p className="mt-1 text-xs text-green-700">오늘 챌린지를 멋지게 해내셨습니다 👏</p>
                    <div className="mt-3 flex gap-2">
                      <button
                        onClick={() =>
                          setShareData({
                            title: `🐯 ${activeChallenge?.title || 'KU94 RUN 챌린지'}`,
                            text: `${profile?.displayName || '동기'}님이 오늘 ${
                              todayLog.type === 'run' ? `${todayLog.distanceKm}km를 달렸습니다!` : '자유 휴식을 가졌습니다.'
                            }\n현재 누적: ${myRuns} / ${targetRuns}회 (남은 휴식: ${remainingRest}일)`,
                          })
                        }
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-green-700 py-2.5 text-xs font-bold text-white hover:bg-green-800 transition"
                      >
                        <Share2 size={14} /> 단톡방 공유
                      </button>
                      <button
                        onClick={() => {
                          setEditingLog(todayLog);
                          setIsCheckinOpen(true);
                        }}
                        className="flex items-center justify-center gap-1 rounded-lg border border-green-300 bg-white px-3 py-2.5 text-xs font-bold text-green-800 hover:bg-green-100 transition"
                      >
                        오늘 기록 수정
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      onClick={() => setIsCheckinOpen(true)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7a1735] py-3.5 text-sm font-bold text-white shadow-md hover:bg-[#5d1028] active:scale-[0.98] transition"
                    >
                      <Flame size={18} />
                      오늘 {activeChallenge?.minDistanceKm || 4}km+ 달리기 인증하기
                    </button>

                    <button
                      onClick={handleRestCheck}
                      className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-100 transition"
                    >
                      <Coffee size={15} />
                      오늘은 자유 휴식 사용할게요 (잔여 {remainingRest}일)
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2.5 94학번 누적 마일리지 통계 카드 */}
      <MilestoneStatsCard />

      {/* 3. 오늘 달린 동기들 라이브 피드 */}
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-1.5">
            <Flame size={18} className="text-[#7a1735]" />
            <h4 className="font-bold text-gray-900">오늘 달린 동기들</h4>
          </div>
          <span className="text-xs font-semibold text-gray-500">
            {todayRunners.length}명 완주
          </span>
        </div>

        <div className="mt-3 divide-y">
          {todayRunners.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              아직 오늘 첫 달리기 주자가 없습니다.
              <br />
              오늘의 첫 번째 완주자가 되어보세요! 🏃
            </div>
          ) : (
            todayRunners.map((log) => {
              const cheers = log.cheers || {};
              const clapCount = Object.values(cheers).filter((c) => c === 'clap').length;
              const fireCount = Object.values(cheers).filter((c) => c === 'fire').length;
              const myCheer = user ? cheers[user.uid] : null;
              const runnerSummary = participants.find((p) => p.userId === log.userId);

              return (
                <div key={log.id} className="py-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#fdf5f7] text-sm font-bold text-[#7a1735]">
                        {log.userName.slice(0, 2)}
                      </div>
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold text-gray-900">{log.userName}</span>
                          {log.userDepartment && (
                            <span className="text-[11px] text-gray-400">({log.userDepartment})</span>
                          )}
                          {log.isRaceOrTrail && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.2 text-[9px] font-extrabold text-amber-800">
                              🏔️ 대회
                            </span>
                          )}
                          {(runnerSummary?.streakDays ?? 0) >= 2 && (
                            <span className="rounded bg-orange-100 px-1.5 py-0.2 text-[9px] font-bold text-orange-700">
                              🔥 {runnerSummary?.streakDays}일 연속
                            </span>
                          )}
                        </div>
                        {log.note && (
                          <p className="mt-0.5 line-clamp-1 text-xs text-gray-600">"{log.note}"</p>
                        )}
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-extrabold text-[#7a1735]">
                        {log.distanceKm} km
                      </span>
                      {log.pace && (
                        <span className="block text-[11px] text-gray-400">{log.pace} /km</span>
                      )}
                    </div>
                  </div>

                  {/* 응원 박수 / 불꽃 버튼 */}
                  <div className="mt-2.5 flex items-center justify-end gap-2">
                    <button
                      onClick={() => toggleCheer(log.id, 'clap')}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition active:scale-90 ${
                        myCheer === 'clap'
                          ? 'border border-blue-300 bg-blue-50 text-blue-700 shadow-2xs'
                          : 'border border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100'
                      }`}
                      title="응원 박수 보내기"
                    >
                      <span>👏</span>
                      <span>{clapCount > 0 ? clapCount : '응원'}</span>
                    </button>

                    <button
                      onClick={() => toggleCheer(log.id, 'fire')}
                      className={`flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition active:scale-90 ${
                        myCheer === 'fire'
                          ? 'border border-orange-300 bg-orange-50 text-orange-700 shadow-2xs'
                          : 'border border-gray-100 bg-gray-50 text-gray-600 hover:bg-gray-100'
                      }`}
                      title="불꽃 열정 보내기"
                    >
                      <span>🔥</span>
                      <span>{fireCount > 0 ? fireCount : '열정'}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 모달 창들 */}
      <CheckinModal
        isOpen={isCheckinOpen}
        onClose={() => {
          setIsCheckinOpen(false);
          setEditingLog(null);
        }}
        onSuccessShare={handleSuccessShare}
        initialLog={editingLog}
      />

      <ShareModal
        isOpen={Boolean(shareData)}
        onClose={() => setShareData(null)}
        title={shareData?.title || ''}
        text={shareData?.text || ''}
      />
    </div>
  );
}
