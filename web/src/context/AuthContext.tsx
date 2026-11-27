'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  User as FirebaseUser,
  signInWithPopup,
  signOut as firebaseSignOut,
  onAuthStateChanged,
} from 'firebase/auth';
import { doc, getDoc, setDoc, collection, query, where, getDocs, deleteDoc } from 'firebase/firestore';
import { auth, googleProvider, db } from '@/lib/firebase';
import { UserProfile } from '@/types';
import { ADMIN_EMAILS, isSuperAdminEmail } from '@/lib/constants';

interface AuthContextType {
  user: FirebaseUser | null;
  profile: UserProfile | null;
  loading: boolean;
  isAdmin: boolean;
  needsProfile: boolean;
  isProfileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInAsDev: (role: 'admin' | 'member') => void;
  signOut: () => Promise<void>;
  updateProfile: (displayName: string, department?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  profile: null,
  loading: true,
  isAdmin: false,
  needsProfile: false,
  isProfileModalOpen: false,
  openProfileModal: () => {},
  closeProfileModal: () => {},
  signInWithGoogle: async () => {},
  signInAsDev: () => {},
  signOut: async () => {},
  updateProfile: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsProfile, setNeedsProfile] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  const openProfileModal = () => setIsProfileModalOpen(true);
  const closeProfileModal = () => setIsProfileModalOpen(false);

  // 1. 초기 렌더링 시 localStorage 캐시된 프로필 즉시 복원 (깜빡임 방지)
  useEffect(() => {
    try {
      const cached = localStorage.getItem('ku94_profile');
      if (cached) {
        const parsed: UserProfile = JSON.parse(cached);
        setProfile(parsed);
      }
    } catch (e) {
      console.warn('Cached profile parse error:', e);
    }
  }, []);

  // 2. Firebase Auth 상태 변경 리스너
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        const normalizedEmail = (fbUser.email || '').trim().toLowerCase();
        const isSuper = isSuperAdminEmail(normalizedEmail);

        try {
          const userDocRef = doc(db, 'users', fbUser.uid);
          const userDoc = await getDoc(userDocRef);

          let finalProfile: UserProfile;

          if (userDoc.exists()) {
            const data = userDoc.data() as UserProfile;
            const shouldBeAdmin = isSuper || data.role === 'admin';
            finalProfile = {
              ...data,
              uid: fbUser.uid,
              email: fbUser.email || data.email || '',
              displayName: data.displayName || fbUser.displayName || '',
              department: data.department || '',
              role: shouldBeAdmin ? 'admin' : 'member',
              photoURL: fbUser.photoURL || data.photoURL,
              updatedAt: Date.now(),
            };

            // 만약 대표 관리자인데 Firestore에 role이 admin이 아니면 업데이트
            if (isSuper && data.role !== 'admin') {
              await setDoc(userDocRef, { role: 'admin' }, { merge: true });
            }
          } else {
            // admin_invites/{normalizedEmail} 문서로 사전 초대된 관리자인지 확인
            let isInvitedAdmin = isSuper;
            let inviteDocRef = normalizedEmail ? doc(db, 'admin_invites', normalizedEmail) : null;
            let hasInviteDoc = false;
            try {
              if (inviteDocRef) {
                const inviteSnap = await getDoc(inviteDocRef);
                if (inviteSnap.exists()) {
                  isInvitedAdmin = true;
                  hasInviteDoc = true;
                }
              }
            } catch (err) {
              console.warn('Pre-registered admin check warning:', err);
            }

            // 최초 로그인 사용자: Firestore users 컬렉션에 즉시 영구 저장
            finalProfile = {
              uid: fbUser.uid,
              email: fbUser.email || '',
              displayName: fbUser.displayName || '',
              department: '',
              role: isInvitedAdmin ? 'admin' : 'member',
              photoURL: fbUser.photoURL || undefined,
              createdAt: Date.now(),
              updatedAt: Date.now(),
            };
            await setDoc(userDocRef, finalProfile, { merge: true });

            // 권한 승격 완료 후 1회성 초대 문서 정리
            if (hasInviteDoc && inviteDocRef) {
              try {
                await deleteDoc(inviteDocRef);
              } catch {}
            }
          }

          setProfile(finalProfile);
          try {
            localStorage.setItem('ku94_profile', JSON.stringify(finalProfile));
          } catch {}

          // 실명이나 학과가 없으면 프로필 완성 모달 오픈
          if (!finalProfile.displayName || !finalProfile.department) {
            setNeedsProfile(true);
          } else {
            setNeedsProfile(false);
          }
        } catch (err) {
          console.warn('Firestore user fetch failed or offline, using fallback auth data:', err);
          const fallbackProfile: UserProfile = {
            uid: fbUser.uid,
            email: fbUser.email || '',
            displayName: fbUser.displayName || '',
            department: '',
            role: isSuper ? 'admin' : 'member',
            createdAt: Date.now(),
          };
          setProfile(fallbackProfile);
          try {
            localStorage.setItem('ku94_profile', JSON.stringify(fallbackProfile));
          } catch {}
        }
      } else {
        // 비로그인 상태일 때, 만약 개발 모드로 로그인한 게 아니라면 초기화
        setProfile((prev) => (prev?.uid.includes('-dev-uid') ? prev : null));
        setNeedsProfile(false);
        try {
          const cached = localStorage.getItem('ku94_profile');
          if (cached && !cached.includes('-dev-uid')) {
            localStorage.removeItem('ku94_profile');
          }
        } catch {}
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error: any) {
      if (error?.code === 'auth/popup-closed-by-user') return;

      console.error('Google Sign-In Error:', error);
      let errorMsg = error?.message || String(error);

      if (error?.code === 'auth/popup-blocked') {
        errorMsg = '브라우저에서 로그인 팝업이 차단되었습니다. 팝업 허용 후 다시 시도해 주세요.';
      } else if (error?.code === 'auth/operation-not-allowed') {
        errorMsg = 'Google 로그인이 활성화되어 있지 않습니다. 관리자에게 문의해 주세요.';
      } else if (error?.code === 'auth/unauthorized-domain') {
        errorMsg = '현재 도메인이 Firebase Authentication 승인된 도메인에 등록되어 있지 않습니다.';
      } else if (error?.code === 'auth/invalid-api-key') {
        errorMsg = 'Firebase 설정을 확인해 주세요.';
      }

      if (process.env.NODE_ENV === 'development') {
        const useDevLogin = window.confirm(
          `[개발 모드 구글 로그인 오류]\n${errorMsg}\n\n로컬 개발용 관리자 계정으로 테스트 로그인하시겠습니까?`
        );
        if (useDevLogin) {
          signInAsDev('admin');
        }
      } else {
        window.alert(`로그인 중 문제가 발생했습니다.\n${errorMsg}`);
      }
    }
  };

  const signInAsDev = (role: 'admin' | 'member') => {
    const isAdm = role === 'admin';
    const devProfile: UserProfile = {
      uid: isAdm ? 'admin-dev-uid' : 'member-dev-uid',
      email: isAdm ? 'jinug.kim@gmail.com' : 'runner@korea.ac.kr',
      displayName: isAdm ? '김진욱 (관리자)' : '홍길동 (동기)',
      department: isAdm ? '컴퓨터학과' : '경영학과',
      role: isAdm ? 'admin' : 'member',
      createdAt: Date.now(),
    };
    setUser({
      uid: devProfile.uid,
      email: devProfile.email,
      displayName: devProfile.displayName,
    } as any);
    setProfile(devProfile);
    try {
      localStorage.setItem('ku94_profile', JSON.stringify(devProfile));
    } catch {}
    setNeedsProfile(false);
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch (error) {
      console.error('Sign Out Error:', error);
    }
    setUser(null);
    setProfile(null);
    try {
      localStorage.removeItem('ku94_profile');
    } catch {}
  };

  const updateProfile = async (displayName: string, department?: string) => {
    const currentUid = user?.uid || profile?.uid;
    const currentEmail = user?.email || profile?.email || '';
    if (!currentUid) return;

    const normalizedEmail = currentEmail.trim().toLowerCase();
    const isSuper = isSuperAdminEmail(normalizedEmail);
    const isAdminUser = isSuper || profile?.role === 'admin';

    const updated: UserProfile = {
      uid: currentUid,
      email: currentEmail,
      displayName: displayName.trim(),
      department: department?.trim(),
      role: isAdminUser ? 'admin' : 'member',
      photoURL: user?.photoURL || profile?.photoURL || undefined,
      createdAt: profile?.createdAt || Date.now(),
      updatedAt: Date.now(),
    };

    try {
      await setDoc(doc(db, 'users', currentUid), updated, { merge: true });
    } catch (err) {
      console.warn('Firestore profile save warning (offline/preview):', err);
    }
    setProfile(updated);
    try {
      localStorage.setItem('ku94_profile', JSON.stringify(updated));
    } catch {}
    setNeedsProfile(false);
  };

  // 관리자 판정: SuperAdmin 이메일 일치 OR Firestore role == 'admin'
  const userEmail = (user?.email || profile?.email || '').trim().toLowerCase();
  const isAdmin = Boolean(
    isSuperAdminEmail(userEmail) ||
    profile?.role === 'admin'
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        isAdmin,
        needsProfile,
        isProfileModalOpen,
        openProfileModal,
        closeProfileModal,
        signInWithGoogle,
        signInAsDev,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
