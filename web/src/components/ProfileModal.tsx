'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { UserCheck, X, Shield, Mail, Bell } from 'lucide-react';
import { isSuperAdminEmail } from '@/lib/constants';
import { requestNotificationPermission } from '@/lib/fcm';

const COMMON_DEPARTMENTS = [
  '경영학과',
  '경제학과',
  '법학과',
  '컴퓨터학과',
  '전자공학과',
  '기계공학과',
  '화학공학과',
  '건축공학과',
  '토목공학과',
  '산업공학과',
  '재료공학과',
  '행정학과',
  '정치외교학과',
  '신문방송학과',
  '통계학과',
  '국어국문학과',
  '영어영문학과',
  '독어독문학과',
  '불어불문학과',
  '중어중문학과',
  '일어일문학과',
  '사학과',
  '철학과',
  '사회학과',
  '수학과',
  '물리학과',
  '화학과',
  '생물학과',
  '지질학과',
  '농화학과',
  '농학과',
  '의학과',
  '간호학과',
  '체육교육과',
  '교육학과',
  '기타 (직접 입력)',
];

export default function ProfileModal() {
  const { needsProfile, isProfileModalOpen, closeProfileModal, profile, updateProfile, user, isAdmin } = useAuth();

  const [name, setName] = useState('');
  const [selectedDept, setSelectedDept] = useState('');
  const [customDept, setCustomDept] = useState('');
  const [saving, setSaving] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setPushEnabled(Notification.permission === 'granted');
    }
  }, []);

  const handleTogglePush = async () => {
    setPushLoading(true);
    const res = await requestNotificationPermission(user?.uid || profile?.uid);
    if (res.success) {
      setPushEnabled(true);
      alert('🔔 알림이 성공적으로 활성화되었습니다!\n저녁 달리기 리마인더와 동기들의 응원 알림을 보내드립니다.');
    } else {
      alert(res.error || '알림 권한을 허용해 주세요.');
    }
    setPushLoading(false);
  };

  useEffect(() => {
    if (profile) {
      const initialName = profile.displayName || user?.displayName || '';
      setName(initialName);

      if (profile.department) {
        if (COMMON_DEPARTMENTS.includes(profile.department)) {
          setSelectedDept(profile.department);
        } else {
          setSelectedDept('기타 (직접 입력)');
          setCustomDept(profile.department);
        }
      }
    }
  }, [profile, user]);

  const isOpen = needsProfile || isProfileModalOpen;
  if (!isOpen) return null;

  const currentEmail = user?.email || profile?.email || '';
  const isSuper = isSuperAdminEmail(currentEmail);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      alert('실명을 입력해 주세요.');
      return;
    }

    const finalDept = selectedDept === '기타 (직접 입력)' ? customDept.trim() : selectedDept;

    setSaving(true);
    try {
      await updateProfile(name, finalDept);
      alert('프로필 정보가 저장되었습니다!');
      closeProfileModal();
    } catch (err: any) {
      alert('프로필 저장 중 오류가 발생했습니다: ' + err?.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl animate-in fade-in zoom-in-95">
        <div className="mb-4 flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7a1735]/10 text-[#7a1735]">
              <UserCheck size={22} />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">프로필 설정 (실명 / 학과)</h3>
              <p className="text-xs text-gray-500">챌린지 랭킹에 표시될 정보입니다</p>
            </div>
          </div>
          <button
            onClick={closeProfileModal}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
          >
            <X size={18} />
          </button>
        </div>

        {/* 현재 로그인 계정 및 권한 안내 배지 */}
        {currentEmail && (
          <div className="mb-4 rounded-xl bg-[#fbf8f5] p-3 text-xs border border-[#eadfe2]">
            <div className="flex items-center gap-1.5 text-gray-600 truncate">
              <Mail size={13} className="shrink-0 text-gray-400" />
              <span className="truncate font-mono">{currentEmail}</span>
            </div>
            <div className="mt-1.5 flex items-center gap-1.5">
              <Shield size={13} className={isAdmin && !isSuper ? 'text-[#7a1735]' : 'text-gray-400'} />
              <span className="text-gray-500">접속 권한:</span>
              {isAdmin && !isSuper ? (
                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 whitespace-nowrap">
                  운영진
                </span>
              ) : (
                <span className="rounded bg-gray-200 px-1.5 py-0.5 text-[10px] font-bold text-gray-700 whitespace-nowrap">
                  일반 참가자
                </span>
              )}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* 실시간 러닝 푸시 알림 설정 토글 (이름 위로 이동) */}
          <div className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50/80 p-3">
            <div className="flex items-center gap-2">
              <Bell size={16} className={pushEnabled ? 'text-[#7a1735]' : 'text-gray-400'} />
              <div>
                <p className="text-xs font-bold text-gray-800">실시간 러닝 푸시 알림</p>
                <p className="text-[10px] text-gray-500">저녁 미인증 리마인더 & 동기 응원</p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleTogglePush}
              disabled={pushLoading || pushEnabled}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                pushEnabled
                  ? 'bg-green-100 text-green-700'
                  : 'bg-[#7a1735] text-white hover:bg-[#5d1028]'
              }`}
            >
              {pushEnabled ? '✓ 켜짐' : pushLoading ? '요청 중...' : '알림 켜기'}
            </button>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700">
              실명 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="예: 김진욱"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 px-3.5 py-2.5 text-sm font-semibold text-gray-900 placeholder-gray-400 focus:border-[#7a1735] focus:outline-none focus:ring-1 focus:ring-[#7a1735]"
            />
            <p className="mt-1 text-[11px] text-gray-400">동기들이 알아볼 수 있는 실명을 적어주세요.</p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700">
              고려대 94학번 학과 선택
            </label>
            <select
              value={selectedDept}
              onChange={(e) => setSelectedDept(e.target.value)}
              className="mt-1 w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs font-medium text-gray-900 focus:border-[#7a1735] focus:outline-none"
            >
              <option value="">-- 학과를 선택하세요 --</option>
              {COMMON_DEPARTMENTS.map((dept) => (
                <option key={dept} value={dept}>
                  {dept}
                </option>
              ))}
            </select>
          </div>

          {selectedDept === '기타 (직접 입력)' && (
            <div>
              <label className="block text-xs font-semibold text-gray-700">학과 직접 입력</label>
              <input
                type="text"
                required
                placeholder="예: 동양사학과"
                value={customDept}
                onChange={(e) => setCustomDept(e.target.value)}
                className="mt-1 w-full rounded-xl border border-gray-300 px-3.5 py-2 text-xs text-gray-900 focus:border-[#7a1735] focus:outline-none"
              />
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving || !name.trim()}
              className="w-full rounded-xl bg-[#7a1735] py-3 text-sm font-bold text-white shadow-md hover:bg-[#5d1028] disabled:opacity-50 active:scale-[0.98] transition"
            >
              {saving ? '저장 중...' : '프로필 저장하기'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
