'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useChallenge, computeParticipantsSummary } from '@/context/ChallengeContext';
import {
  Shield,
  Plus,
  Copy,
  Check,
  ArrowLeft,
  Trash2,
  Users,
  FileSpreadsheet,
  Search,
  UserCheck,
  Bell,
  Share2,
  ExternalLink,
  RefreshCw,
} from 'lucide-react';
import Link from 'next/link';
import { format } from 'date-fns';
import { collection, getDocs, doc, updateDoc, setDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { UserProfile } from '@/types';
import { isSuperAdminEmail } from '@/lib/constants';
import {
  DEFAULT_MASTER_SHEET_URL,
  DEFAULT_MASTER_SPREADSHEET_ID,
  syncBidirectionalGoogleSheets,
  grantSheetEditPermissions,
} from '@/lib/googleSheets';
import SheetMatrixModal from '@/components/SheetMatrixModal';

export default function AdminPage({ onBack }: { onBack?: () => void } = {}) {
  const { user, profile, isAdmin, loading: authLoading, signInWithGoogle } = useAuth();
  const {
    activeChallenge,
    allChallenges,
    logs,
    participants,
    createChallenge,
    importLogsBatch,
    updateChallengeStatus,
    updateChallengeSheetInfo,
    deleteChallenge,
    deleteLog,
  } = useChallenge();

  const [copied, setCopied] = useState(false);
  const [copiedSheetUrl, setCopiedSheetUrl] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [syncingSheet, setSyncingSheet] = useState(false);
  const [isSheetModalOpen, setIsSheetModalOpen] = useState(false);

  // 새 챌린지 폼 상태
  const [title, setTitle] = useState('KU94 RUN 2027 챌린지');
  const [year, setYear] = useState('2027');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [targetRuns, setTargetRuns] = useState('100');
  const [maxRestDays, setMaxRestDays] = useState('7');
  const [minDistanceKm, setMinDistanceKm] = useState('4.0');
  const [maxPacePerKm, setMaxPacePerKm] = useState('09:00');
  const [todayStr, setTodayStr] = useState('');

  // 전체 가입 동기 목록 상태
  const [userList, setUserList] = useState<UserProfile[]>([]);
  const [userSearchTerm, setUserSearchTerm] = useState('');
  const [loadingUsers, setLoadingUsers] = useState(false);

  useEffect(() => {
    const t = format(new Date(), 'yyyy-MM-dd');
    setTodayStr(t);
    setStartDate(t);
    setEndDate(t);
  }, []);

  // 전체 가입 유저 목록 불러오기
  useEffect(() => {
    if (!isAdmin) return;

    const fetchUsers = async () => {
      setLoadingUsers(true);
      try {
        const snap = await getDocs(collection(db, 'users'));
        const list: UserProfile[] = [];
        snap.forEach((d) => list.push({ uid: d.id, ...(d.data() as any) }));
        setUserList(list);
      } catch (err) {
        console.warn('Users fetch warning, using fallback participants:', err);
      } finally {
        setLoadingUsers(false);
      }
    };

    fetchUsers();
  }, [isAdmin]);

  if (authLoading) {
    return <div className="p-8 text-center text-sm text-gray-500">인증 확인 중...</div>;
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-md p-8 text-center safe-top safe-bottom">
        <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-red-100 text-red-600">
          <Shield size={24} />
        </div>
        <h2 className="text-lg font-bold text-gray-900">운영진 전용 페이지</h2>
        <p className="mt-1 text-xs text-gray-500">
          이 페이지는 챌린지 운영진만 접근할 수 있습니다.
        </p>
        <div className="mt-3 rounded-xl bg-gray-50 p-3 text-xs text-gray-600 font-mono border border-gray-200">
          현재 로그인 계정: {user?.email || profile?.email || '로그인되지 않음'}
        </div>
        <div className="mt-4 flex flex-col gap-2">
          {!user && (
            <button
              onClick={signInWithGoogle}
              className="w-full rounded-xl bg-[#7a1735] px-4 py-2.5 text-xs font-bold text-white shadow hover:bg-[#5d1028] transition"
            >
              구글 계정으로 로그인
            </button>
          )}
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50"
          >
            <ArrowLeft size={14} /> 홈으로 돌아가기
          </Link>
        </div>
      </div>
    );
  }

  // 전체 운영진 이메일 목록 추출 (구글 시트 편집 권한 부여용)
  const getAllAdminEmails = (extraEmail?: string) => {
    const emails = userList
      .filter((u) => u.role === 'admin' && u.email)
      .map((u) => u.email);
    if (user?.email) emails.push(user.email);
    if (extraEmail) emails.push(extraEmail);
    return Array.from(new Set(emails));
  };

  // 1. 새 챌린지 생성 처리 (구글 시트 2026 양식 자동 생성 및 운영진 편집권 자동 부여 포함)
  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate || !endDate) {
      alert('필수 항목을 모두 입력해 주세요.');
      return;
    }

    const created = await createChallenge({
      title: title.trim(),
      year: parseInt(year) || new Date().getFullYear(),
      startDate,
      endDate,
      targetRuns: parseInt(targetRuns) || 100,
      maxRestDays: parseInt(maxRestDays) || 7,
      minDistanceKm: parseFloat(minDistanceKm) || 4.0,
      maxPacePerKm,
      status: 'active',
    });

    if (created) {
      try {
        setSyncingSheet(true);
        const res = await syncBidirectionalGoogleSheets(
          created,
          [],
          userList,
          (mergedLogs) => computeParticipantsSummary(mergedLogs, created.targetRuns || 100),
          { createNewDocument: false, adminEmails: getAllAdminEmails() }
        );
        await updateChallengeSheetInfo(created.id, {
          spreadsheetId: res.spreadsheetId,
          sheetUrl: res.sheetUrl,
        });
      } catch (err) {
        console.warn('Auto sheet sync fallback:', err);
      } finally {
        setSyncingSheet(false);
      }
    }
    alert('새로운 챌린지가 시작되었습니다!\n(운영진 전원에게 구글 시트 편집 권한이 기본 부여됩니다.)');
    setShowCreateForm(false);
  };

  // 구글 시트 <-> 웹앱 원클릭 동기화
  const handleSyncGoogleSheet = async () => {
    if (!activeChallenge) {
      alert('먼저 챌린지 시즌을 개설해 주세요.');
      return;
    }
    setSyncingSheet(true);
    try {
      const res = await syncBidirectionalGoogleSheets(
        activeChallenge,
        logs,
        userList,
        (mergedLogs) => computeParticipantsSummary(mergedLogs, activeChallenge.targetRuns || 100),
        { createNewDocument: false, adminEmails: getAllAdminEmails() }
      );

      if (res.importedLogs.length > 0) {
        await importLogsBatch(res.importedLogs);
      }

      await updateChallengeSheetInfo(activeChallenge.id, {
        spreadsheetId: res.spreadsheetId,
        sheetUrl: res.sheetUrl,
      });

      alert(
        res.importedLogs.length > 0
          ? `구글 시트 동기화 완료!\n시트에서 새로 적힌 기록 ${res.importedLogs.length}건을 가져왔고, 웹앱 기록도 시트에 반영했습니다.`
          : '구글 시트와 웹앱 기록이 똑같이 맞춰졌습니다!'
      );
    } catch (err: any) {
      alert(`구글 계정 로그인 창이 뜨면 [허용]을 눌러주세요.\n(${err?.message || ''})`);
    } finally {
      setSyncingSheet(false);
    }
  };

  const currentSheetUrl = activeChallenge?.sheetUrl || DEFAULT_MASTER_SHEET_URL;

  const handleCopySheetLink = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(currentSheetUrl);
      setCopiedSheetUrl(true);
      setTimeout(() => setCopiedSheetUrl(false), 2500);
    }
  };

  // 2. 단톡방 일일 브리핑 자동 생성
  const todayRuns = logs.filter((l) => l.date === todayStr && l.type === 'run');
  const todayTotalKm = Math.round(todayRuns.reduce((sum, l) => sum + (l.distanceKm || 0), 0) * 10) / 10;
  const targetGoalRuns = activeChallenge?.targetRuns || 100;
  const finishers = participants.filter((p) => p.isFinished || p.totalRuns >= targetGoalRuns);

  // 오늘 달린 주자 명단 요약 (최대 10명까지 표시)
  const todayRunnersSummary = todayRuns
    .map((l) => `${l.userName}${l.distanceKm ? `(${l.distanceKm}km)` : ''}`)
    .slice(0, 10)
    .join(', ');
  const remainingCount = todayRuns.length > 10 ? ` 외 ${todayRuns.length - 10}명` : '';

  const briefingText = `[🐯 ${activeChallenge?.title || 'KU94 RUN 챌린지'} 일일 브리핑]
📅 일자: ${todayStr}
🔥 오늘 달린 동기: ${todayRuns.length}명 (${todayTotalKm}km)
${todayRuns.length > 0 ? `🏃 오늘 주자: ${todayRunnersSummary}${remainingCount}\n` : ''}🏆 ${targetGoalRuns}회 완주자: ${finishers.length}명 ${
    finishers.length > 0 ? `(${finishers.map((f) => f.userName).join(', ')})` : ''
  }
👉 실시간 순위 및 내 기록 확인:
${typeof window !== 'undefined' ? window.location.origin : 'https://ku94run-challenge.web.app'}`;

  const handleCopyBriefing = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(briefingText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleShareBriefing = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `🐯 KU94 RUN 일일 브리핑 (${todayStr})`,
          text: briefingText,
        });
        return;
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
      }
    }
    handleCopyBriefing();
    alert('브리핑 문구가 복사되었습니다. 카카오톡 단톡방에 붙여넣어 주세요!');
  };

  // 새 관리자 등록 폼 상태
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [addingAdmin, setAddingAdmin] = useState(false);

  // 5. 관리자 권한 토글
  const toggleUserAdmin = async (targetUser: UserProfile) => {
    if (targetUser.email === 'jinug.kim@gmail.com') {
      alert('대표 관리자(jinug.kim@gmail.com)의 권한은 해제할 수 없습니다.');
      return;
    }

    const isTargetAdmin = targetUser.role === 'admin';
    const nextRole = isTargetAdmin ? 'member' : 'admin';
    const confirmChange = window.confirm(
      `${targetUser.displayName || targetUser.email}님을 ${
        nextRole === 'admin' ? '운영진으로 지정' : '운영진 권한 해제'
      }하시겠습니까?`
    );
    if (!confirmChange) return;

    try {
      await updateDoc(doc(db, 'users', targetUser.uid), { role: nextRole });
      setUserList((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u))
      );
      if (nextRole === 'admin' && targetUser.email) {
        const sheetId = activeChallenge?.spreadsheetId || DEFAULT_MASTER_SPREADSHEET_ID;
        grantSheetEditPermissions(sheetId, [targetUser.email]).catch(() => {});
      }
      alert('운영진 권한이 성공적으로 변경되었습니다.');
    } catch (err) {
      alert('권한 변경 중 오류가 발생했습니다.');
    }
  };

  // 6. 이메일로 새 운영진 직접 추가
  const handleAddAdminByEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailToGrant = newAdminEmail.trim().toLowerCase();
    if (!emailToGrant || !emailToGrant.includes('@')) {
      alert('올바른 이메일 주소를 입력해 주세요.');
      return;
    }

    setAddingAdmin(true);
    try {
      // 1. 이미 가입된 유저인지 확인
      const existingUser = userList.find((u) => u.email.toLowerCase() === emailToGrant);
      if (existingUser) {
        if (existingUser.role === 'admin') {
          alert('이미 운영진으로 등록된 동기입니다.');
          setAddingAdmin(false);
          return;
        }
        await updateDoc(doc(db, 'users', existingUser.uid), { role: 'admin' });
        setUserList((prev) =>
          prev.map((u) => (u.uid === existingUser.uid ? { ...u, role: 'admin' } : u))
        );
        alert(`${existingUser.displayName || emailToGrant}님이 운영진으로 지정되었습니다!`);
      } else {
        // 아직 미가입자이면 사전 등록 (setDoc 사용)
        const fakeUid = `admin_${Date.now()}`;
        const newAdminDoc: UserProfile = {
          uid: fakeUid,
          email: emailToGrant,
          displayName: '초대된 운영진',
          role: 'admin',
          createdAt: Date.now(),
        };
        await setDoc(doc(db, 'users', fakeUid), newAdminDoc as any);
        setUserList((prev) => [newAdminDoc, ...prev]);
        alert(`${emailToGrant} 이메일이 운영진으로 사전 등록되었습니다.\n해당 구글 계정으로 로그인 시 즉시 운영진 권한이 부여됩니다.`);
      }
      const sheetId = activeChallenge?.spreadsheetId || DEFAULT_MASTER_SPREADSHEET_ID;
      grantSheetEditPermissions(sheetId, [emailToGrant]).catch(() => {});
      setNewAdminEmail('');
    } catch (err) {
      console.error(err);
      alert('운영진 등록 중 오류가 발생했습니다.');
    } finally {
      setAddingAdmin(false);
    }
  };

  // 현재 관리자 목록 (히든 관리자는 운영진 명단 및 카운팅에서 제외)
  const currentAdmins = userList.filter(
    (u) => u.role === 'admin' && !isSuperAdminEmail(u.email)
  );

  // 가입 유저 필터링
  const filteredUsers = userList.filter(
    (u) =>
      u.displayName?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      u.department?.toLowerCase().includes(userSearchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearchTerm.toLowerCase())
  );

  return (
    <div className="mx-auto max-w-xl space-y-5 px-3.5 pt-3 pb-16 safe-top safe-bottom">
      {/* 헤더 */}
      <div className="flex items-center justify-between gap-2 border-b pb-4">
        <div className="flex items-center gap-1.5 min-w-0">
          {onBack ? (
            <button
              onClick={onBack}
              className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 active:scale-95 transition shrink-0"
              title="돌아가기"
            >
              <ArrowLeft size={18} />
            </button>
          ) : (
            <Link href="/" className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100 shrink-0">
              <ArrowLeft size={18} />
            </Link>
          )}
          <div className="flex items-center gap-1.5 min-w-0">
            <Shield size={19} className="text-[#7a1735] shrink-0" />
            <h1 className="text-base sm:text-lg font-bold text-gray-900 whitespace-nowrap truncate">
              운영진 관리
            </h1>
          </div>
        </div>
        <span className="rounded-full bg-[#fdf5f7] px-2.5 py-1 text-[11px] font-bold text-[#7a1735] whitespace-nowrap shrink-0 max-w-[140px] truncate">
          {isSuperAdminEmail(user?.email) ? '🔒 운영진 모드' : user?.email}
        </span>
      </div>

      {/* 👑 운영진 목록 및 새 운영진 추가 */}
      <div className="rounded-2xl border border-[#e9d8b5] bg-[#fffcf5] p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-[#e9d8b5]/60 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <Shield size={18} className="text-[#b08a42] shrink-0" />
            <div className="min-w-0">
              <h2 className="font-bold text-[#5c4316] whitespace-nowrap truncate">운영진 권한 관리</h2>
              <p className="text-xs text-[#8c6b32] truncate">운영진 추가, 위임 및 해제</p>
            </div>
          </div>
          <span className="rounded-full bg-[#f4e6c8] px-2.5 py-0.5 text-[11px] font-bold text-[#604a22] whitespace-nowrap shrink-0">
            {currentAdmins.length}명 활동 중
          </span>
        </div>

        {/* 현재 운영진 목록 */}
        <div className="mt-3 divide-y divide-[#e9d8b5]/40">
          {currentAdmins.length === 0 ? (
            <div className="py-3 text-center text-xs text-gray-500">
              현재 지정된 운영진이 없습니다. 아래에서 운영진을 추가해 보세요.
            </div>
          ) : (
            currentAdmins.map((adm) => (
              <div key={adm.uid || adm.email} className="flex items-center justify-between gap-2 py-2.5 text-xs">
                <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                  <span className="font-bold text-gray-900 whitespace-nowrap">{adm.displayName || '이름 미등록'}</span>
                  {adm.department && <span className="text-[10px] text-gray-500 whitespace-nowrap">({adm.department})</span>}
                  <span className="text-[11px] text-gray-400 font-mono truncate">{adm.email}</span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-bold text-amber-800 whitespace-nowrap">
                    운영진
                  </span>
                </div>

                <button
                  onClick={() => toggleUserAdmin(adm)}
                  className="rounded px-2 py-1 text-[10px] font-bold text-red-600 hover:bg-red-50 border border-red-200 whitespace-nowrap shrink-0 transition"
                >
                  권한 해제
                </button>
              </div>
            ))
          )}
        </div>

        {/* 새 운영진 추가 폼 */}
        <form onSubmit={handleAddAdminByEmail} className="mt-4 flex gap-2 border-t border-[#e9d8b5]/60 pt-3">
          <input
            type="email"
            required
            placeholder="추가할 동기의 구글 이메일 입력"
            value={newAdminEmail}
            onChange={(e) => setNewAdminEmail(e.target.value)}
            className="min-w-0 flex-1 rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs text-gray-900 placeholder-gray-400 focus:border-[#7a1735] focus:outline-none"
          />
          <button
            type="submit"
            disabled={addingAdmin}
            className="rounded-xl bg-[#7a1735] px-3 py-2 text-xs font-bold text-white whitespace-nowrap shrink-0 shadow-xs hover:bg-[#5d1028] disabled:opacity-50 transition"
          >
            {addingAdmin ? '추가 중...' : '➕ 운영진 추가'}
          </button>
        </form>
      </div>

      {/* 1. 📊 100일 출석부 & 구글 시트 (원클릭 심플 UI) */}
      <div className="rounded-2xl border border-green-200 bg-gradient-to-br from-[#f6fdf8] to-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2 border-b border-green-200/70 pb-3">
          <div className="flex items-center gap-2 min-w-0">
            <FileSpreadsheet size={19} className="text-green-700 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-bold text-gray-900 whitespace-nowrap truncate">
                100일 출석부 · 구글 시트
              </h2>
              <p className="text-xs text-gray-500 truncate">
                버튼 한 번으로 구글 시트와 웹앱 기록을 똑같이 맞춥니다
              </p>
            </div>
          </div>
          <a
            href={currentSheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 rounded-xl bg-green-700 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-green-800 whitespace-nowrap shrink-0 transition"
          >
            <ExternalLink size={13} />
            <span>구글 시트 열기</span>
          </a>
        </div>

        {/* 시트 액션 버튼 2개만 심플하게 배치 */}
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={handleSyncGoogleSheet}
            disabled={syncingSheet}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-green-700 py-3 px-2 text-xs font-bold text-white shadow-xs hover:bg-green-800 disabled:opacity-50 whitespace-nowrap transition"
          >
            <RefreshCw size={14} className={syncingSheet ? 'animate-spin' : ''} />
            <span>{syncingSheet ? '맞추는 중...' : '구글 시트와 맞추기'}</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSheetModalOpen(true)}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-green-300 bg-white py-3 px-2 text-xs font-bold text-green-900 hover:bg-green-50 whitespace-nowrap transition"
          >
            <FileSpreadsheet size={14} />
            <span>출석부 표 바로보기</span>
          </button>
        </div>

        {/* 단톡방 공유용 시트 링크 복사 */}
        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-green-200/80 bg-white px-3 py-2">
          <span className="text-[11px] text-gray-500 truncate">
            단톡방에 시트 주소를 공유하려면 오른쪽 버튼을 누르세요
          </span>
          <button
            type="button"
            onClick={handleCopySheetLink}
            className="flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1 text-[11px] font-bold text-green-800 hover:bg-green-100 whitespace-nowrap shrink-0 transition"
          >
            {copiedSheetUrl ? <Check size={12} /> : <Copy size={12} />}
            <span>{copiedSheetUrl ? '복사됨!' : '시트 링크 복사'}</span>
          </button>
        </div>
      </div>

      {/* 2. 👥 동기 명단 일괄 조회 및 권한 관리 테이블 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#7a1735]" />
            <div>
              <h2 className="font-bold text-gray-900">가입 동기 명단 관리</h2>
              <p className="text-xs text-gray-500">총 {userList.length}명의 동기 가입</p>
            </div>
          </div>

          <div className="relative w-36">
            <input
              type="text"
              placeholder="이름/학과/이메일"
              value={userSearchTerm}
              onChange={(e) => setUserSearchTerm(e.target.value)}
              className="w-full rounded-xl border border-gray-200 py-1.5 pl-7 pr-2 text-xs text-gray-900 placeholder-gray-400 focus:border-[#7a1735] focus:outline-none"
            />
            <Search size={13} className="absolute left-2.5 top-2.5 text-gray-400" />
          </div>
        </div>

        {loadingUsers ? (
          <div className="py-8 text-center text-xs text-gray-400">동기 명단을 불러오는 중...</div>
        ) : filteredUsers.length === 0 ? (
          <div className="py-8 text-center text-xs text-gray-400">가입된 동기가 없습니다.</div>
        ) : (
          <div className="mt-3 divide-y max-h-72 overflow-y-auto">
            {filteredUsers.map((u) => {
              const summary = participants.find((p) => p.userId === u.uid);
              return (
                <div key={u.uid} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-gray-900">{u.displayName || '이름 미등록'}</span>
                      {u.department && (
                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] text-gray-600">
                          {u.department}
                        </span>
                      )}
                      {u.role === 'admin' && !isSuperAdminEmail(u.email) && (
                        <span className="rounded bg-[#7a1735]/10 px-1.5 py-0.5 text-[10px] font-bold text-[#7a1735]">
                          운영진
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-gray-400">{u.email}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <span className="font-bold text-[#7a1735]">{summary?.totalRuns || 0}회</span>
                      <span className="ml-1 text-[10px] text-gray-400">
                        (휴식 {summary?.totalRests || 0}일)
                      </span>
                    </div>

                    {!isSuperAdminEmail(u.email) ? (
                      <button
                        onClick={() => toggleUserAdmin(u)}
                        className={`rounded px-2 py-1 text-[10px] font-bold whitespace-nowrap shrink-0 transition ${
                          u.role === 'admin'
                            ? 'border border-gray-200 text-gray-500 hover:bg-gray-100'
                            : 'bg-[#7a1735]/10 text-[#7a1735] hover:bg-[#7a1735]/20'
                        }`}
                        title="운영진 권한 변경"
                      >
                        {u.role === 'admin' ? '권한해제' : '운영진지정'}
                      </button>
                    ) : (
                      <span className="rounded bg-gray-100 px-2 py-1 text-[10px] font-bold text-gray-500 whitespace-nowrap shrink-0">
                        참가자
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. 단톡방 일일 브리핑 복사 & 공유 카드 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div>
            <h2 className="font-bold text-gray-900">📢 단톡방 일일 브리핑 (실시간 자동 생성)</h2>
            <p className="text-xs text-gray-500">오늘 달린 동기 수와 명단, 완주자 자동 집계</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              onClick={handleShareBriefing}
              className="flex items-center gap-1 rounded-lg bg-[#fae100] px-2.5 py-1.5 text-xs font-bold text-[#371d1e] hover:bg-[#ebd300] transition active:scale-95 shadow-2xs"
              title="카카오톡 단톡방으로 바로 공유"
            >
              <Share2 size={13} />
              <span className="hidden sm:inline">단톡방 바로 공유</span>
              <span className="sm:hidden">공유</span>
            </button>
            <button
              onClick={handleCopyBriefing}
              className="flex items-center gap-1 rounded-lg bg-[#7a1735] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#5d1028] transition active:scale-95 shadow-2xs"
              title="텍스트 전체 복사"
            >
              {copied ? <Check size={13} /> : <Copy size={13} />}
              <span>{copied ? '복사됨!' : '복사'}</span>
            </button>
          </div>
        </div>
        <div className="mt-3 rounded-xl bg-gray-50 p-3 text-xs leading-relaxed text-gray-700 whitespace-pre-line font-mono border border-gray-100">
          {briefingText}
        </div>
      </div>

      {/* 3.5 FCM 푸시 알림 현황 카드 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-[#7a1735]" />
            <div>
              <h2 className="font-bold text-gray-900">🔔 FCM 웹 푸시 알림 현황</h2>
              <p className="text-xs text-gray-500">저녁 미인증 리마인더 & 동기 알림 수신 대상</p>
            </div>
          </div>
          <span className="rounded-full bg-green-50 px-2.5 py-0.5 text-xs font-bold text-green-700">
            {userList.filter((u) => (u as any).pushEnabled).length}명 수신 등록
          </span>
        </div>
        <p className="mt-3 text-xs text-gray-600 leading-relaxed">
          동기들이 프로필 설정에서 [알림 켜기]를 허용하면 여기에 등록됩니다. 
          안드로이드(삼성 인터넷/크롬) 및 아이폰(홈 화면 추가 시) 모두 지원됩니다.
        </p>
      </div>

      {/* 4. 챌린지 시즌 개설 및 관리 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between border-b pb-3">
          <h2 className="font-bold text-gray-900">🏆 챌린지 시즌 관리</h2>
          <button
            onClick={() => setShowCreateForm(!showCreateForm)}
            className="flex items-center gap-1 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-bold text-gray-700 hover:bg-gray-200"
          >
            <Plus size={14} />
            {showCreateForm ? '닫기' : '새 챌린지 개설'}
          </button>
        </div>

        {/* 새 챌린지 생성 폼 */}
        {showCreateForm && (
          <form onSubmit={handleCreateChallenge} className="mt-4 space-y-3 rounded-xl bg-[#fbf8f5] p-4">
            <h3 className="text-xs font-bold text-[#7a1735]">새 챌린지 개설하기</h3>
            <div>
              <label className="text-[11px] font-semibold text-gray-700">챌린지명</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-gray-700">시작일</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-700">종료일</label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-xs"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-gray-700">목표 횟수</label>
                <input
                  type="number"
                  value={targetRuns}
                  onChange={(e) => setTargetRuns(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-700">최대 휴식(일)</label>
                <input
                  type="number"
                  value={maxRestDays}
                  onChange={(e) => setMaxRestDays(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-gray-700">최소 거리(km)</label>
                <input
                  type="number"
                  step="0.1"
                  value={minDistanceKm}
                  onChange={(e) => setMinDistanceKm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-gray-300 bg-white p-2 text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={syncingSheet}
              className="mt-3 w-full rounded-xl bg-[#7a1735] py-2.5 text-xs font-bold text-white shadow-md hover:bg-[#5d1028] disabled:opacity-50"
            >
              {syncingSheet ? '챌린지 시작하는 중...' : '챌린지 시작하기 🚀'}
            </button>
          </form>
        )}

        {/* 기존 챌린지 목록 */}
        <div className="mt-4 divide-y">
          {allChallenges.map((c) => (
            <div key={c.id} className="flex items-center justify-between py-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-gray-900">{c.title}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.status === 'active'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {c.status === 'active' ? '진행 중' : '종료됨'}
                  </span>
                </div>
                <p className="text-xs text-gray-500">
                  {c.startDate} ~ {c.endDate} · {c.minDistanceKm}km 이상 · 목표 {c.targetRuns}회
                </p>
              </div>

              <div className="flex items-center gap-1.5">
                {c.status === 'active' ? (
                  <button
                    onClick={() => updateChallengeStatus(c.id, 'completed')}
                    className="rounded-lg border border-gray-300 px-2.5 py-1 text-xs text-gray-600 hover:bg-gray-100"
                  >
                    종료하기
                  </button>
                ) : (
                  <button
                    onClick={() => updateChallengeStatus(c.id, 'active')}
                    className="rounded-lg bg-[#7a1735] px-2.5 py-1 text-xs font-bold text-white hover:bg-[#5d1028]"
                  >
                    활성화
                  </button>
                )}

                <button
                  onClick={async () => {
                    const ok = window.confirm(
                      `"${c.title}" 챌린지를 완전히 삭제하시겠습니까?\n\n※ 잘못 생성되었거나 불필요한 챌린지만 삭제하세요.`
                    );
                    if (ok) {
                      await deleteChallenge(c.id);
                    }
                  }}
                  className="rounded-lg p-1.5 text-gray-400 hover:bg-red-50 hover:text-red-600 transition"
                  title="챌린지 삭제"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* 5. 최근 인증 로그 및 오입력 정정 */}
      <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
        <h2 className="font-bold text-gray-900 border-b pb-3">🛠 최근 참여자 기록 관리 (정정/삭제)</h2>
        <p className="mt-1 text-xs text-gray-500">
          오입력된 기록이나 잘못된 거리는 관리자가 직접 삭제할 수 있습니다.
        </p>

        <div className="mt-4 max-h-80 overflow-y-auto divide-y">
          {logs.slice(0, 30).map((log) => (
            <div key={log.id} className="flex items-center justify-between py-2.5 text-xs">
              <div>
                <span className="font-bold text-gray-900">{log.userName}</span>
                <span className="ml-2 text-gray-500">{log.date}</span>
                <span className="ml-2 font-semibold text-[#7a1735]">
                  {log.type === 'run' ? `${log.distanceKm}km (${log.pace || '-'})` : '휴식'}
                </span>
                {log.note && <span className="ml-2 text-gray-400">"{log.note}"</span>}
              </div>

              <button
                onClick={async () => {
                  if (confirm(`${log.userName}님의 ${log.date} 기록을 삭제하시겠습니까?`)) {
                    await deleteLog(log.id);
                  }
                }}
                className="rounded-lg p-1 text-gray-400 hover:bg-red-50 hover:text-red-500"
                title="기록 삭제"
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* 실시간 출석부 시트 모달 */}
      <SheetMatrixModal isOpen={isSheetModalOpen} onClose={() => setIsSheetModalOpen(false)} />
    </div>
  );
}
