'use client';

import React, { useEffect, useState } from 'react';
import { Download, X, Smartphone, Share, ArrowDownToLine, Menu } from 'lucide-react';

export default function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [browserType, setBrowserType] = useState<'samsung' | 'chrome' | 'ios' | 'other'>('other');
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 이미 PWA standalone(바탕화면 앱) 모드로 실행 중이면 배너 미노출
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as any).standalone === true;
    if (isStandalone) return;

    // 7일 내에 닫은 적이 있는지 확인
    const dismissedTime = localStorage.getItem('ku94_pwa_dismissed');
    if (dismissedTime) {
      const diffDays = (Date.now() - parseInt(dismissedTime, 10)) / (1000 * 60 * 60 * 24);
      if (diffDays < 7) return;
    }

    const ua = navigator.userAgent || '';
    const isIOSDevice = /iPhone|iPad|iPod/i.test(ua);
    const isSamsungBrowser = /SamsungBrowser/i.test(ua);
    const isChromeBrowser = /Chrome/i.test(ua) && !isSamsungBrowser;

    if (isIOSDevice) {
      setBrowserType('ios');
    } else if (isSamsungBrowser) {
      setBrowserType('samsung');
    } else if (isChromeBrowser) {
      setBrowserType('chrome');
    } else {
      setBrowserType('other');
    }

    // 모바일 브라우저이면 항상 배너 노출
    setIsVisible(true);

    // 안드로이드 native beforeinstallprompt 이벤트 가로채기
    const handleBeforeInstallPrompt = (e: any) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    // 1. 브라우저가 native prompt를 지원하고 발화된 경우 즉시 팝업
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setIsVisible(false);
        }
        setDeferredPrompt(null);
        return;
      } catch (e) {
        console.warn('Native install prompt failed, falling back to guide:', e);
      }
    }

    // 2. native prompt가 아직 없거나 삼성브라우저/사파리인 경우 맞춤형 가이드 모달 표시
    setShowGuideModal(true);
  };

  const handleDismiss = () => {
    setIsVisible(false);
    try {
      localStorage.setItem('ku94_pwa_dismissed', String(Date.now()));
    } catch {}
  };

  if (!isVisible) return null;

  return (
    <>
      {/* PWA 설치 유도 배너 */}
      <div className="relative overflow-hidden rounded-2xl border border-[#e9d8b5] bg-gradient-to-r from-[#fff9ef] via-[#fffbf5] to-[#fdf4e7] p-3.5 shadow-xs animate-in fade-in">
        <div className="flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#7a1735] text-white shadow-xs">
              <Smartphone size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold text-gray-900 truncate">
                🐯 스마트폰 홈 화면에 앱 추가하기
              </p>
              <p className="text-[11px] text-gray-500 truncate">
                바탕화면 아이콘으로 1초 만에 바로 접속하세요
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={handleInstallClick}
              className="flex items-center gap-1 rounded-xl bg-[#7a1735] px-2.5 py-1.5 text-[11px] font-bold text-white shadow-xs hover:bg-[#5d1028] active:scale-95 transition"
            >
              <Download size={12} />
              <span>설치</span>
            </button>
            <button
              onClick={handleDismiss}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 transition"
              title="7일간 닫기"
            >
              <X size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* 브라우저별 홈 화면 추가 안내 모달 */}
      {showGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-gray-900 text-sm">
                📱 {browserType === 'samsung' ? '삼성 인터넷' : browserType === 'ios' ? '아이폰(Safari)' : 'Chrome'} 홈 화면 앱 추가
              </h3>
              <button onClick={() => setShowGuideModal(false)} className="rounded-lg p-1 text-gray-400">
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs leading-relaxed text-gray-700">
              {browserType === 'samsung' ? (
                <>
                  <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/60 p-3 border border-amber-200/50">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7a1735] text-[10px] font-bold text-white">
                      방법 1
                    </span>
                    <p>
                      상단 주소창 맨 오른쪽의 <strong>[ ⬇️ (다운로드 아이콘) ]</strong>을 터치하면 바로 설치됩니다.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl bg-gray-50 p-3 border border-gray-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7a1735] text-[10px] font-bold text-white">
                      방법 2
                    </span>
                    <p>
                      우측 하단 <strong>[ ≡ 메뉴 ]</strong> → <strong>[ + 현재 페이지 추가 ]</strong> → <strong>[ 홈 화면 ]</strong>을 누르세요.
                    </p>
                  </div>
                </>
              ) : browserType === 'ios' ? (
                <>
                  <div className="flex items-start gap-2.5 rounded-xl bg-gray-50 p-3 border border-gray-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7a1735] text-[10px] font-bold text-white">
                      1
                    </span>
                    <p>
                      사파리 하단 중앙의 <strong>[ 공유 버튼( <Share size={12} className="inline mb-0.5" /> ) ]</strong>을 누릅니다.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl bg-gray-50 p-3 border border-gray-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7a1735] text-[10px] font-bold text-white">
                      2
                    </span>
                    <p>
                      스크롤을 내려 <strong>[ 홈 화면에 추가 ]</strong>를 누른 후 우측 상단 <strong>[ 추가 ]</strong>를 누릅니다.
                    </p>
                  </div>
                </>
              ) : (
                <>
                  <div className="flex items-start gap-2.5 rounded-xl bg-gray-50 p-3 border border-gray-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7a1735] text-[10px] font-bold text-white">
                      1
                    </span>
                    <p>
                      우측 상단 <strong>[ 메뉴(⋮) ]</strong>를 터치합니다.
                    </p>
                  </div>
                  <div className="flex items-start gap-2.5 rounded-xl bg-gray-50 p-3 border border-gray-200">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#7a1735] text-[10px] font-bold text-white">
                      2
                    </span>
                    <p>
                      <strong>[ 홈 화면에 추가 ]</strong> 또는 <strong>[ 앱 설치 ]</strong>를 선택합니다.
                    </p>
                  </div>
                </>
              )}
            </div>

            <button
              onClick={() => setShowGuideModal(false)}
              className="mt-4 w-full rounded-xl bg-[#7a1735] py-2.5 text-xs font-bold text-white hover:bg-[#5d1028] transition"
            >
              확인했습니다
            </button>
          </div>
        </div>
      )}
    </>
  );
}
