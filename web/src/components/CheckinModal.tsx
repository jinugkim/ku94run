'use client';

import React, { useState, useEffect } from 'react';
import { useChallenge } from '@/context/ChallengeContext';
import { useAuth } from '@/context/AuthContext';
import { format, subDays } from 'date-fns';
import confetti from 'canvas-confetti';
import { X, Flame, Calculator, Edit3 } from 'lucide-react';
import { RunLog } from '@/types';

interface CheckinModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccessShare: (distance: number, totalRuns: number) => void;
  initialLog?: RunLog | null;
}

export default function CheckinModal({
  isOpen,
  onClose,
  onSuccessShare,
  initialLog,
}: CheckinModalProps) {
  const { addLog, activeChallenge, myLogs } = useChallenge();
  const { profile } = useAuth();

  const [date, setDate] = useState('');
  const [todayStr, setTodayStr] = useState('');
  const [yesterdayStr, setYesterdayStr] = useState('');

  const [distance, setDistance] = useState('');
  // 달린 총 시간 (분, 초)
  const [durationMinutes, setDurationMinutes] = useState('');
  const [durationSeconds, setDurationSeconds] = useState('');

  // 계산된 / 직접 입력된 페이스
  const [paceMinutes, setPaceMinutes] = useState('05');
  const [paceSeconds, setPaceSeconds] = useState('30');
  const [isManualPace, setIsManualPace] = useState(false);

  const [note, setNote] = useState('');
  const [isRaceOrTrail, setIsRaceOrTrail] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // 날짜 초기화 및 수정 모드 데이터 주입
  useEffect(() => {
    const t = format(new Date(), 'yyyy-MM-dd');
    const y = format(subDays(new Date(), 1), 'yyyy-MM-dd');
    setTodayStr(t);
    setYesterdayStr(y);

    if (initialLog) {
      setDate(initialLog.date);
      setDistance(initialLog.distanceKm ? String(initialLog.distanceKm) : '');
      if (initialLog.durationMinutes !== undefined) {
        setDurationMinutes(String(initialLog.durationMinutes));
      }
      if (initialLog.durationSeconds !== undefined) {
        setDurationSeconds(String(initialLog.durationSeconds));
      }
      if (initialLog.pace) {
        const parts = initialLog.pace.split(':');
        if (parts.length === 2) {
          setPaceMinutes(parts[0]);
          setPaceSeconds(parts[1]);
        }
      }
      setNote(initialLog.note || '');
      setIsRaceOrTrail(Boolean(initialLog.isRaceOrTrail));
    } else {
      setDate(t);
      setDistance('');
      setDurationMinutes('');
      setDurationSeconds('');
      setPaceMinutes('05');
      setPaceSeconds('30');
      setNote('');
      setIsRaceOrTrail(false);
      setIsManualPace(false);
    }
  }, [initialLog, isOpen]);

  // 페이스 자동 계산 이펙트: 거리 + 시간 입력 시 페이스 자동 산출
  useEffect(() => {
    if (isManualPace) return;

    const numDist = parseFloat(distance);
    const numMin = parseInt(durationMinutes) || 0;
    const numSec = parseInt(durationSeconds) || 0;
    const totalSec = numMin * 60 + numSec;

    if (numDist && numDist > 0 && totalSec > 0) {
      const secPerKm = totalSec / numDist;
      const calcPaceMin = Math.floor(secPerKm / 60);
      const calcPaceSec = Math.round(secPerKm % 60);

      // 0~99분 범위 체크
      if (calcPaceMin >= 0 && calcPaceMin < 100) {
        setPaceMinutes(String(calcPaceMin).padStart(2, '0'));
        setPaceSeconds(String(calcPaceSec).padStart(2, '0'));
      }
    }
  }, [distance, durationMinutes, durationSeconds, isManualPace]);

  if (!isOpen) return null;

  const minKm = activeChallenge?.minDistanceKm || 4.0;
  const numDist = parseFloat(distance) || 0;
  const isDistanceValid = numDist >= minKm;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!numDist || numDist <= 0) {
      alert('달린 거리를 입력해 주세요.');
      return;
    }

    if (numDist < minKm) {
      const confirmUnder = window.confirm(
        `챌린지 최소 기준은 ${minKm}km 입니다. 현재 입력하신 거리는 ${numDist}km 입니다.\n그래도 기록을 등록하시겠습니까?`
      );
      if (!confirmUnder) return;
    }

    setSubmitting(true);
    try {
      const formattedPace = `${paceMinutes.padStart(2, '0')}:${paceSeconds.padStart(2, '0')}`;
      const numMin = parseInt(durationMinutes) || undefined;
      const numSec = parseInt(durationSeconds) || undefined;

      await addLog({
        date,
        type: 'run',
        distanceKm: numDist,
        pace: formattedPace,
        durationMinutes: numMin,
        durationSeconds: numSec,
        isRaceOrTrail,
        note: note.trim() || undefined,
      });

      // 폭죽 효과 🎉
      confetti({
        particleCount: 80,
        spread: 60,
        origin: { y: 0.6 },
      });

      const currentRuns = myLogs.filter((l) => l.type === 'run').length + (initialLog ? 0 : 1);
      onClose();
      onSuccessShare(numDist, currentRuns);
    } catch (err) {
      alert('기록 저장 중 오류가 발생했습니다.');
    } finally {
      setSubmitting(false);
    }
  };

  const isEditing = Boolean(initialLog);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3.5 backdrop-blur-sm">
      <div className="max-h-[88vh] w-full max-w-sm overflow-y-auto overscroll-contain rounded-2xl bg-white p-5 shadow-2xl pb-6">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7a1735] text-white">
              {isEditing ? <Edit3 size={18} /> : <Flame size={20} />}
            </div>
            <div>
              <h3 className="font-bold text-gray-900">
                {isEditing ? '오늘 달리기 기록 수정' : '오늘의 달리기 인증'}
              </h3>
              <p className="text-xs text-gray-500">최소 {minKm}km 이상 달리기</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* 1. 날짜 선택 */}
          <div>
            <label className="mb-1 block text-xs font-semibold text-gray-700">인증 일자</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDate(todayStr)}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  date === todayStr
                    ? 'bg-[#7a1735] text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                오늘 ({todayStr.slice(5)})
              </button>
              <button
                type="button"
                onClick={() => setDate(yesterdayStr)}
                className={`rounded-xl py-2 text-xs font-bold transition ${
                  date === yesterdayStr
                    ? 'bg-[#7a1735] text-white shadow-sm'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                어제 ({yesterdayStr.slice(5)})
              </button>
            </div>
          </div>

          {/* 2. 거리 입력 */}
          <div>
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-gray-700">달린 거리 (km) *</label>
              {numDist > 0 && (
                <span
                  className={`text-[11px] font-bold ${
                    isDistanceValid ? 'text-green-600' : 'text-amber-600'
                  }`}
                >
                  {isDistanceValid ? `✓ 기준 충족 (${minKm}km+)` : `⚠ ${minKm}km 미만`}
                </span>
              )}
            </div>
            <div className="relative mt-1">
              <input
                type="number"
                step="0.01"
                min="0"
                inputMode="decimal"
                required
                placeholder="예: 5.20"
                value={distance}
                onChange={(e) => setDistance(e.target.value)}
                className="w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-lg font-bold text-gray-900 placeholder-gray-300 focus:border-[#7a1735] focus:outline-none focus:ring-1 focus:ring-[#7a1735]"
              />
              <span className="absolute right-3.5 top-3 text-sm font-semibold text-gray-400">
                km
              </span>
            </div>
          </div>

          {/* 3. 달린 시간 입력 (자동 페이스 계산 연동) */}
          <div className="rounded-xl border border-gray-200 bg-[#fbf8f5] p-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-gray-800 flex items-center gap-1">
                <Calculator size={13} className="text-[#7a1735]" />
                달린 총 시간 (페이스 자동 계산)
              </label>
            </div>
            <p className="mt-0.5 text-[10px] text-gray-500">
              시간을 적으시면 평균 페이스가 자동으로 계산됩니다.
            </p>

            <div className="mt-2 flex items-center gap-2">
              <div className="flex flex-1 items-center rounded-lg border border-gray-300 bg-white px-2.5 py-1.5">
                <input
                  type="number"
                  min="0"
                  inputMode="numeric"
                  placeholder="30"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  className="w-full text-center text-sm font-bold text-gray-900 focus:outline-none"
                />
                <span className="text-xs text-gray-400 font-medium ml-1">분</span>
              </div>
              <span className="font-bold text-gray-400">:</span>
              <div className="flex flex-1 items-center rounded-lg border border-gray-300 bg-white px-2.5 py-1.5">
                <input
                  type="number"
                  min="0"
                  max="59"
                  inputMode="numeric"
                  placeholder="45"
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(e.target.value)}
                  className="w-full text-center text-sm font-bold text-gray-900 focus:outline-none"
                />
                <span className="text-xs text-gray-400 font-medium ml-1">초</span>
              </div>
            </div>

            {/* 페이스 결과 및 수동 편집 모드 토글 */}
            <div className="mt-3 flex items-center justify-between border-t border-gray-200/60 pt-2">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-semibold text-gray-600">평균 페이스:</span>
                <span className="rounded bg-white px-2 py-0.5 text-xs font-extrabold text-[#7a1735] shadow-2xs border border-gray-200">
                  {paceMinutes}:{paceSeconds} /km
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsManualPace(!isManualPace)}
                className="text-[10px] font-semibold text-gray-400 underline hover:text-gray-700"
              >
                {isManualPace ? '자동 계산 켜기' : '페이스 수동 수정'}
              </button>
            </div>

            {/* 수동 페이스 미세조정 필드 (토글 시 노출) */}
            {isManualPace && (
              <div className="mt-2 flex items-center gap-1 bg-white p-2 rounded-lg border border-gray-200">
                <span className="text-[10px] text-gray-500">수동 입력:</span>
                <input
                  type="text"
                  maxLength={2}
                  value={paceMinutes}
                  onChange={(e) => setPaceMinutes(e.target.value)}
                  className="w-8 text-center text-xs font-bold border-b border-gray-300"
                />
                <span>:</span>
                <input
                  type="text"
                  maxLength={2}
                  value={paceSeconds}
                  onChange={(e) => setPaceSeconds(e.target.value)}
                  className="w-8 text-center text-xs font-bold border-b border-gray-300"
                />
                <span className="text-[10px] text-gray-400">/km</span>
              </div>
            )}
          </div>

          {/* 4. 동기들에게 한마디 */}
          <div>
            <label className="block text-xs font-semibold text-gray-700">한마디 (선택)</label>
            <input
              type="text"
              placeholder="예: 오늘 아침 공기 상쾌하네요!"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 px-3.5 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-[#7a1735] focus:outline-none"
            />
          </div>

          {/* 5. 공식 대회 / 트레일러닝 참가 태그 */}
          <label className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3 cursor-pointer hover:bg-amber-50 transition">
            <input
              type="checkbox"
              checked={isRaceOrTrail}
              onChange={(e) => setIsRaceOrTrail(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-[#7a1735] focus:ring-[#7a1735]"
            />
            <div className="text-left">
              <span className="block text-xs font-bold text-amber-950">
                🏔️ 공식 트레일러닝 / 마라톤 대회 기록
              </span>
              <span className="block text-[10px] text-amber-700/80">
                규칙에 따라 공식 대회 완주 기록으로 특별 인증됩니다.
              </span>
            </div>
          </label>

          <button
            type="submit"
            disabled={submitting || !numDist}
            className="w-full rounded-xl bg-[#7a1735] py-3.5 text-sm font-bold text-white shadow-lg hover:bg-[#5d1028] disabled:opacity-50 active:scale-[0.98] transition"
          >
            {submitting ? '저장 중...' : isEditing ? '수정 완료하기 🐯' : '인증 완료하기 🐯'}
          </button>
        </form>
      </div>
    </div>
  );
}
