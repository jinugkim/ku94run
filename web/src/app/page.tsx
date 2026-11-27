'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useChallenge } from '@/context/ChallengeContext';
import TodayBoard from '@/components/TodayBoard';
import Leaderboard from '@/components/Leaderboard';
import MyRecord from '@/components/MyRecord';
import MonthlyDashboard from '@/components/monthly/MonthlyDashboard';
import ThemeToggle from '@/components/ThemeToggle';
import AdminPage from './admin/page';
import { Activity, Home, Trophy, Calendar, Shield, LogOut, LogIn } from 'lucide-react';

type ActiveTab = 'today' | 'monthly' | 'leaderboard' | 'record' | 'admin';

export default function MainPage() {
  const { user, profile, isAdmin, signInWithGoogle, signOut, openProfileModal } = useAuth();
  const { activeChallenge, loading: challengeLoading } = useChallenge();
  const [activeTab, setActiveTab] = useState<ActiveTab>('monthly');
  const hasUserNavigated = useRef(false);

  const selectTab = (tab: ActiveTab) => {
    hasUserNavigated.current = true;
    setActiveTab(tab);
  };

  useEffect(() => {
    if (!challengeLoading && !hasUserNavigated.current) {
      setActiveTab(activeChallenge ? 'today' : 'monthly');
    }
  }, [challengeLoading, activeChallenge]);

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-[#fbf8f5] dark:bg-[#121013]">
      {/* 1. 상단 탑바 헤더 */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#eadfe2] bg-white/95 px-3 backdrop-blur-md safe-top dark:border-[#34262b] dark:bg-[#1c1518]/95">
        <button
          onClick={() => selectTab(activeChallenge ? 'today' : 'monthly')}
          className="flex shrink-0 items-center gap-1.5 transition hover:opacity-85"
        >
          <span className="text-xl">🐯</span>
          <span className="text-sm font-extrabold tracking-tight text-[#7a1735] sm:text-base dark:text-[#ff5e84]">
            KU94 RUN
          </span>
        </button>

        {/* 우측 테마 토글 · 관리자 · 프로필 버튼 */}
        <div className="flex min-w-0 shrink-0 items-center gap-1 sm:gap-1.5">
          <ThemeToggle />

          {isAdmin && (
            <button
              onClick={() => selectTab(activeTab === 'admin' ? (activeChallenge ? 'today' : 'monthly') : 'admin')}
              className={`flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] font-bold shadow-2xs transition active:scale-95 ${
                activeTab === 'admin'
                  ? 'border-[#7a1735] bg-[#7a1735] text-white ring-2 ring-[#7a1735]/20'
                  : 'border-[#e9d8b5] bg-[#7a1735] text-white hover:bg-[#5d1028]'
              }`}
              title="운영진 메뉴"
            >
              <Shield size={12} className="shrink-0 text-[#f6d365]" />
              <span>운영진</span>
            </button>
          )}

          {user ? (
            <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
              <button
                onClick={openProfileModal}
                className="flex max-w-[80px] items-center gap-1 truncate rounded-lg border border-gray-200 bg-gray-50 px-2 py-1 text-[11px] font-semibold text-gray-800 transition hover:bg-gray-100 active:scale-95 sm:max-w-[120px] dark:border-[#34262b] dark:bg-[#23191d] dark:text-gray-200"
                title="프로필 및 학과 수정"
              >
                <span className="truncate">{profile?.displayName || user.displayName || '동기'}</span>
                {profile?.department && (
                  <span className="hidden shrink-0 text-[9px] text-gray-400 sm:inline">
                    ({profile.department.replace('학과', '').replace('교육과', '')})
                  </span>
                )}
              </button>
              <button
                onClick={signOut}
                className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 active:scale-95 dark:hover:bg-[#2a1f24]"
                title="로그아웃"
              >
                <LogOut size={14} />
              </button>
            </div>
          ) : (
            <button
              onClick={signInWithGoogle}
              className="flex shrink-0 items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 text-xs font-semibold text-gray-700 shadow-2xs transition hover:bg-gray-50 active:scale-95 dark:border-[#34262b] dark:bg-[#23191d] dark:text-gray-200"
            >
              <LogIn size={13} />
              <span>로그인</span>
            </button>
          )}
        </div>
      </header>

      {/* 2. 메인 컨텐츠 영역 */}
      <main className="flex-1 p-4 pb-24">
        {activeTab === 'today' && <TodayBoard onOpenAdmin={() => selectTab('admin')} />}
        {activeTab === 'monthly' && <MonthlyDashboard />}
        {activeTab === 'leaderboard' && <Leaderboard />}
        {activeTab === 'record' && <MyRecord />}
        {activeTab === 'admin' && <AdminPage onBack={() => selectTab(activeChallenge ? 'today' : 'monthly')} />}
      </main>

      {/* 3. 하단 고정 네비게이션 바 */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 mx-auto flex h-16 max-w-md items-center justify-around border-t border-[#eadfe2] bg-white/95 px-1 shadow-lg backdrop-blur-md safe-bottom dark:border-[#34262b] dark:bg-[#1c1518]/95">
        <button
          onClick={() => selectTab('today')}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition active:scale-95 ${
            activeTab === 'today'
              ? 'text-[#7a1735] dark:text-[#ff5e84]'
              : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          <Home size={20} strokeWidth={activeTab === 'today' ? 2.5 : 2} />
          <span>챌린지</span>
        </button>

        <button
          onClick={() => selectTab('monthly')}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition active:scale-95 ${
            activeTab === 'monthly'
              ? 'text-[#7a1735] dark:text-[#ff5e84]'
              : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          <Activity size={20} strokeWidth={activeTab === 'monthly' ? 2.5 : 2} />
          <span>월간</span>
        </button>

        <button
          onClick={() => selectTab('leaderboard')}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition active:scale-95 ${
            activeTab === 'leaderboard'
              ? 'text-[#7a1735] dark:text-[#ff5e84]'
              : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          <Trophy size={20} strokeWidth={activeTab === 'leaderboard' ? 2.5 : 2} />
          <span>랭킹</span>
        </button>

        <button
          onClick={() => selectTab('record')}
          className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition active:scale-95 ${
            activeTab === 'record'
              ? 'text-[#7a1735] dark:text-[#ff5e84]'
              : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
          }`}
        >
          <Calendar size={20} strokeWidth={activeTab === 'record' ? 2.5 : 2} />
          <span>내 기록</span>
        </button>

        {isAdmin && (
          <button
            onClick={() => selectTab('admin')}
            className={`flex h-full flex-1 flex-col items-center justify-center gap-0.5 py-1 text-[11px] font-bold transition active:scale-95 ${
              activeTab === 'admin'
                ? 'text-[#7a1735] dark:text-[#ff5e84]'
                : 'text-gray-400 hover:text-gray-600 dark:hover:text-gray-300'
            }`}
          >
            <Shield size={20} strokeWidth={activeTab === 'admin' ? 2.5 : 2} />
            <span>운영진</span>
          </button>
        )}
      </nav>
    </div>
  );
}
