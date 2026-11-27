'use client';

import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import {
  collection,
  doc,
  query,
  where,
  onSnapshot,
  setDoc,
  deleteDoc,
  orderBy,
  writeBatch,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { useAuth } from './AuthContext';
import { Challenge, RunLog, ParticipantSummary } from '@/types';
import { DEFAULT_CHALLENGE_CONFIG, getMilestones } from '@/lib/constants';
import {
  DEFAULT_MASTER_SPREADSHEET_ID,
  DEFAULT_MASTER_SHEET_URL,
  sendSheetWebhookEvent,
} from '@/lib/googleSheets';
import { format, subDays, differenceInCalendarDays, parseISO } from 'date-fns';

interface ChallengeContextType {
  activeChallenge: Challenge | null;
  allChallenges: Challenge[];
  logs: RunLog[];
  myLogs: RunLog[];
  participants: ParticipantSummary[];
  loading: boolean;
  todayLog: RunLog | null;
  yesterdayLog: RunLog | null;
  addLog: (logData: Partial<RunLog>) => Promise<void>;
  importLogsBatch: (newLogs: RunLog[]) => Promise<void>;
  deleteLog: (logId: string) => Promise<void>;
  createChallenge: (challengeData: Partial<Challenge>) => Promise<Challenge | null>;
  updateChallengeStatus: (challengeId: string, status: Challenge['status']) => Promise<void>;
  updateChallengeSheetInfo: (
    challengeId: string,
    info: { spreadsheetId?: string; sheetUrl?: string; sheetWebhookUrl?: string }
  ) => Promise<void>;
  deleteChallenge: (challengeId: string) => Promise<void>;
  toggleCheer: (logId: string, emoji: 'clap' | 'fire') => Promise<void>;
}

const ChallengeContext = createContext<ChallengeContextType>({
  activeChallenge: null,
  allChallenges: [],
  logs: [],
  myLogs: [],
  participants: [],
  loading: true,
  todayLog: null,
  yesterdayLog: null,
  addLog: async () => {},
  importLogsBatch: async () => {},
  deleteLog: async () => {},
  createChallenge: async () => null,
  updateChallengeStatus: async () => {},
  updateChallengeSheetInfo: async () => {},
  deleteChallenge: async () => {},
  toggleCheer: async () => {},
});

export const useChallenge = () => useContext(ChallengeContext);

/**
 * 로그 목록으로부터 참가자별 요약/순위 계산 (O(N) 단일 패스)
 */
export function computeParticipantsSummary(
  logsList: RunLog[],
  targetRuns = 100
): ParticipantSummary[] {
  const participantsMap = new Map<string, ParticipantSummary>();
  const userRunDatesMap = new Map<string, Set<string>>();

  logsList.forEach((log) => {
    const existing = participantsMap.get(log.userId) || {
      userId: log.userId,
      userName: log.userName || '동기',
      userDepartment: log.userDepartment,
      totalRuns: 0,
      totalRests: 0,
      totalDistanceKm: 0,
      streakDays: 0,
      isFinished: false,
      badges: [],
      lastRunDate: undefined,
    };

    if (log.userName && existing.userName === '동기') {
      existing.userName = log.userName;
    }
    if (log.userDepartment && !existing.userDepartment) {
      existing.userDepartment = log.userDepartment;
    }

    if (log.type === 'run') {
      existing.totalRuns += 1;
      existing.totalDistanceKm =
        Math.round((existing.totalDistanceKm + (Number(log.distanceKm) || 0)) * 100) / 100;
      if (!existing.lastRunDate || log.date > existing.lastRunDate) {
        existing.lastRunDate = log.date;
      }
      let dateSet = userRunDatesMap.get(log.userId);
      if (!dateSet) {
        dateSet = new Set<string>();
        userRunDatesMap.set(log.userId, dateSet);
      }
      dateSet.add(log.date);
    } else if (log.type === 'rest') {
      existing.totalRests += 1;
    }

    participantsMap.set(log.userId, existing);
  });

  const now = new Date();
  const todayFormatted = format(now, 'yyyy-MM-dd');

  participantsMap.forEach((summary, uid) => {
    if (summary.totalRuns >= targetRuns) {
      summary.isFinished = true;
    }

    const badges: string[] = [];
    getMilestones(targetRuns).forEach((m) => {
      if (summary.totalRuns >= m.count) {
        badges.push(String(m.count));
      }
    });
    summary.badges = badges;

    const userRunDates = userRunDatesMap.get(uid);
    if (userRunDates && userRunDates.size > 0) {
      let streak = 0;
      let checkDate = now;
      if (!userRunDates.has(todayFormatted)) {
        checkDate = subDays(checkDate, 1);
      }
      while (userRunDates.has(format(checkDate, 'yyyy-MM-dd'))) {
        streak += 1;
        checkDate = subDays(checkDate, 1);
      }
      summary.streakDays = streak;
    }
  });

  return Array.from(participantsMap.values()).sort((a, b) => {
    if (a.isFinished !== b.isFinished) return a.isFinished ? -1 : 1;
    if (b.totalRuns !== a.totalRuns) return b.totalRuns - a.totalRuns;
    if (b.totalDistanceKm !== a.totalDistanceKm) return b.totalDistanceKm - a.totalDistanceKm;
    return a.totalRests - b.totalRests;
  });
}

export function ChallengeProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, isAdmin } = useAuth();
  const [activeChallenge, setActiveChallenge] = useState<Challenge | null>(null);
  const [allChallenges, setAllChallenges] = useState<Challenge[]>([]);
  const [logs, setLogs] = useState<RunLog[]>([]);
  const [loading, setLoading] = useState(true);

  // 1. 챌린지 목록 구독
  useEffect(() => {
    try {
      const q = query(collection(db, 'challenges'), orderBy('createdAt', 'desc'));
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: Challenge[] = [];
          snapshot.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
          setAllChallenges(list);

          const active = list.find((c) => c.status === 'active') || list[0] || null;
          setActiveChallenge(active);
          setLoading(false);
        },
        (err) => {
          console.error('Firestore challenges snapshot error:', err);
          setAllChallenges([]);
          setActiveChallenge(null);
          setLoading(false);
        }
      );
      return () => unsubscribe();
    } catch (e) {
      console.error('Firestore subscription error:', e);
      setAllChallenges([]);
      setActiveChallenge(null);
      setLoading(false);
    }
  }, []);

  // 2. 활성 챌린지의 인증 로그 구독
  useEffect(() => {
    if (!activeChallenge) return;

    try {
      const q = query(
        collection(db, 'logs'),
        where('challengeId', '==', activeChallenge.id)
      );
      const unsubscribe = onSnapshot(
        q,
        (snapshot) => {
          const list: RunLog[] = [];
          snapshot.forEach((d) => list.push({ id: d.id, ...(d.data() as any) }));
          // 날짜 내림차순 정렬
          list.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
          setLogs(list);
        },
        (err) => {
          console.warn('Firestore logs snapshot warning:', err);
        }
      );
      return () => unsubscribe();
    } catch {
      // fallback
    }
  }, [activeChallenge]);

  // 내 로그 필터링 (메모이제이션)
  const myLogs = useMemo(
    () => logs.filter((l) => l.userId === user?.uid),
    [logs, user?.uid]
  );

  // 오늘 / 어제 날짜 (마운트 및 화면 복귀 시 자동 갱신 - 자정 넘김 대응)
  const [todayStr, setTodayStr] = useState('');
  const [yesterdayStr, setYesterdayStr] = useState('');

  useEffect(() => {
    const updateDates = () => {
      const now = new Date();
      setTodayStr(format(now, 'yyyy-MM-dd'));
      setYesterdayStr(format(subDays(now, 1), 'yyyy-MM-dd'));
    };
    updateDates();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        updateDates();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  const todayLog = useMemo(
    () => (todayStr ? myLogs.find((l) => l.date === todayStr) || null : null),
    [myLogs, todayStr]
  );
  const yesterdayLog = useMemo(
    () => (yesterdayStr ? myLogs.find((l) => l.date === yesterdayStr) || null : null),
    [myLogs, yesterdayStr]
  );

  // 참여자 요약 및 순위 계산 (O(N) 단일 패스 + useMemo 최적화)
  const participants = useMemo(
    () => computeParticipantsSummary(logs, activeChallenge?.targetRuns || 100),
    [logs, activeChallenge?.targetRuns]
  );

  // 기록 등록 및 수정 (undefined 필드 제거 및 기존 응원/생성일 보존)
  const addLog = async (logData: Partial<RunLog>) => {
    if (!user || !profile || !activeChallenge) {
      alert('로그인이 필요합니다.');
      return;
    }

    const targetDate = logData.date || todayStr || format(new Date(), 'yyyy-MM-dd');
    const logId = `${activeChallenge.id}_${user.uid}_${targetDate}`;
    const existingLog = logs.find((l) => l.id === logId);

    const rawLog: RunLog = {
      id: logId,
      challengeId: activeChallenge.id,
      userId: user.uid,
      userName: profile.displayName || user.displayName || '동기',
      userDepartment: profile.department,
      date: targetDate,
      type: logData.type || 'run',
      distanceKm: logData.distanceKm,
      pace: logData.pace,
      durationMinutes: logData.durationMinutes,
      durationSeconds: logData.durationSeconds,
      isRaceOrTrail: logData.isRaceOrTrail,
      note: logData.note,
      cheers: existingLog?.cheers || {},
      createdAt: existingLog?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    // Firestore는 undefined 값을 허용하지 않으므로 정제
    const cleanLog = Object.fromEntries(
      Object.entries(rawLog).filter(([_, v]) => v !== undefined)
    ) as unknown as RunLog;

    try {
      await setDoc(doc(db, 'logs', logId), cleanLog);
    } catch (err) {
      console.warn('Firestore log save error, adding to local state:', err);
      setLogs((prev) => [cleanLog, ...prev.filter((l) => l.id !== logId)]);
    }

    // 연동된 구글시트 웹훅이 있을 경우 해당 일차 칸에 'O' 또는 '휴식' 자동 기입
    if (activeChallenge.sheetWebhookUrl && activeChallenge.startDate) {
      try {
        const dayIndex = differenceInCalendarDays(
          parseISO(targetDate),
          parseISO(activeChallenge.startDate)
        );
        if (dayIndex >= 0) {
          sendSheetWebhookEvent(activeChallenge.sheetWebhookUrl, {
            action: 'upsert_log',
            userName: cleanLog.userName,
            dayIndex,
            value: cleanLog.type === 'run' ? 'O' : '휴식',
          });
        }
      } catch {
        // ignore
      }
    }
  };

  // 구글 시트에서 가져온 신규 기록 일괄 저장
  const importLogsBatch = async (newLogs: RunLog[]) => {
    if (!newLogs || newLogs.length === 0) return;
    try {
      const chunkSize = 400;
      for (let i = 0; i < newLogs.length; i += chunkSize) {
        const chunk = newLogs.slice(i, i + chunkSize);
        const batch = writeBatch(db);
        chunk.forEach((item) => {
          const cleanItem = Object.fromEntries(
            Object.entries(item).filter(([_, v]) => v !== undefined)
          );
          batch.set(doc(db, 'logs', item.id), cleanItem, { merge: true });
        });
        await batch.commit();
      }
    } catch (err) {
      console.warn('Firestore batch import warning, updating local state:', err);
      setLogs((prev) => {
        const existingIds = new Set(prev.map((l) => l.id));
        const uniqueNew = newLogs.filter((l) => !existingIds.has(l.id));
        return [...uniqueNew, ...prev];
      });
    }
  };

  // 기록 삭제
  const deleteLog = async (logId: string) => {
    const targetLog = logs.find((l) => l.id === logId);
    try {
      await deleteDoc(doc(db, 'logs', logId));
    } catch (err) {
      console.warn('Firestore log delete error, removing from local state:', err);
      setLogs((prev) => prev.filter((l) => l.id !== logId));
    }

    if (targetLog && activeChallenge?.sheetWebhookUrl && activeChallenge?.startDate) {
      try {
        const dayIndex = differenceInCalendarDays(
          parseISO(targetLog.date),
          parseISO(activeChallenge.startDate)
        );
        if (dayIndex >= 0) {
          sendSheetWebhookEvent(activeChallenge.sheetWebhookUrl, {
            action: 'upsert_log',
            userName: targetLog.userName,
            dayIndex,
            value: '',
          });
        }
      } catch {
        // ignore
      }
    }
  };

  // 챌린지 생성 (운영진 전용)
  const createChallenge = async (challengeData: Partial<Challenge>): Promise<Challenge | null> => {
    if (!isAdmin) {
      alert('운영진 권한이 없습니다.');
      return null;
    }

    const startStr = challengeData.startDate || format(new Date(), 'yyyy-MM-dd');
    const endStr = challengeData.endDate || format(new Date(), 'yyyy-MM-dd');
    let calcTotalDays = challengeData.totalDays || 107;
    try {
      const diff = differenceInCalendarDays(parseISO(endStr), parseISO(startStr)) + 1;
      if (diff > 0) calcTotalDays = diff;
    } catch {
      // ignore
    }

    const challengeId = `ku94run-${challengeData.year || new Date().getFullYear()}-${Date.now()}`;
    const newChallenge: Challenge = {
      id: challengeId,
      title: challengeData.title || DEFAULT_CHALLENGE_CONFIG.title,
      description: challengeData.description || DEFAULT_CHALLENGE_CONFIG.description,
      year: challengeData.year || new Date().getFullYear(),
      startDate: startStr,
      endDate: endStr,
      totalDays: calcTotalDays,
      targetRuns: challengeData.targetRuns || 100,
      maxRestDays: challengeData.maxRestDays || 7,
      minDistanceKm: challengeData.minDistanceKm || 4.0,
      maxPacePerKm: challengeData.maxPacePerKm || '09:00',
      spreadsheetId: challengeData.spreadsheetId || DEFAULT_MASTER_SPREADSHEET_ID,
      sheetUrl: challengeData.sheetUrl || DEFAULT_MASTER_SHEET_URL,
      ...(challengeData.sheetWebhookUrl ? { sheetWebhookUrl: challengeData.sheetWebhookUrl } : {}),
      status: challengeData.status || 'active',
      createdAt: Date.now(),
    };

    try {
      await setDoc(doc(db, 'challenges', challengeId), newChallenge);
    } catch (err) {
      console.warn('Firestore challenge create error, setting in local state:', err);
      setAllChallenges((prev) => [newChallenge, ...prev]);
      setActiveChallenge(newChallenge);
    }
    return newChallenge;
  };

  // 챌린지 구글시트 연동 정보 업데이트
  const updateChallengeSheetInfo = async (
    challengeId: string,
    info: { spreadsheetId?: string; sheetUrl?: string; sheetWebhookUrl?: string }
  ) => {
    if (!isAdmin) return;
    const cleanInfo = Object.fromEntries(
      Object.entries(info).filter(([_, v]) => v !== undefined)
    );
    try {
      await setDoc(doc(db, 'challenges', challengeId), cleanInfo, { merge: true });
    } catch (err) {
      console.warn('Firestore sheet info update warning:', err);
    }
  };

  // 챌린지 상태 변경 (관리자 전용)
  const updateChallengeStatus = async (challengeId: string, status: Challenge['status']) => {
    if (!isAdmin) return;
    try {
      await setDoc(doc(db, 'challenges', challengeId), { status }, { merge: true });
    } catch (err) {
      console.warn('Firestore challenge status update warning:', err);
      setAllChallenges((prev) =>
        prev.map((c) => (c.id === challengeId ? { ...c, status } : c))
      );
      if (activeChallenge?.id === challengeId) {
        setActiveChallenge((prev) => (prev ? { ...prev, status } : null));
      }
    }
  };

  // 챌린지 삭제 (관리자 전용)
  const deleteChallenge = async (challengeId: string) => {
    if (!isAdmin) {
      alert('관리자 권한이 없습니다.');
      return;
    }
    try {
      await deleteDoc(doc(db, 'challenges', challengeId));
    } catch (err) {
      console.warn('Firestore challenge delete warning:', err);
    }
    setAllChallenges((prev) => {
      const next = prev.filter((c) => c.id !== challengeId);
      if (activeChallenge?.id === challengeId) {
        setActiveChallenge(next.find((c) => c.status === 'active') || next[0] || null);
      }
      return next;
    });
  };

  // 응원(박수/불꽃) 토글
  const toggleCheer = async (logId: string, emoji: 'clap' | 'fire') => {
    if (!user) {
      alert('로그인이 필요합니다.');
      return;
    }

    const targetLog = logs.find((l) => l.id === logId);
    if (!targetLog) return;

    const currentCheers = { ...(targetLog.cheers || {}) };
    if (currentCheers[user.uid] === emoji) {
      delete currentCheers[user.uid]; // 취소
    } else {
      currentCheers[user.uid] = emoji; // 설정
    }

    try {
      await setDoc(doc(db, 'logs', logId), { cheers: currentCheers }, { merge: true });
    } catch (err) {
      console.warn('Firestore cheer update warning:', err);
    }
    setLogs((prev) =>
      prev.map((l) => (l.id === logId ? { ...l, cheers: currentCheers } : l))
    );
  };

  return (
    <ChallengeContext.Provider
      value={{
        activeChallenge,
        allChallenges,
        logs,
        myLogs,
        participants,
        loading,
        todayLog,
        yesterdayLog,
        addLog,
        importLogsBatch,
        deleteLog,
        createChallenge,
        updateChallengeStatus,
        updateChallengeSheetInfo,
        deleteChallenge,
        toggleCheer,
      }}
    >
      {children}
    </ChallengeContext.Provider>
  );
}
