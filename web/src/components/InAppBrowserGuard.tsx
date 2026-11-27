'use client';

import React, { useEffect, useState } from 'react';
import { ExternalLink, Copy, Check } from 'lucide-react';

export default function InAppBrowserGuard() {
  const [isInApp, setIsInApp] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const ua = navigator.userAgent || navigator.vendor;
    const isKakao = /KAKAOTALK/i.test(ua);
    const isLine = /Line/i.test(ua);
    const isFB = /FBAN|FBAV/i.test(ua);
    const isInstagram = /Instagram/i.test(ua);
    const inApp = isKakao || isLine || isFB || isInstagram;

    if (inApp) {
      setIsInApp(true);
      const ios = /iPhone|iPad|iPod/i.test(ua);
      setIsIOS(ios);

      // 안드로이드인 경우 자동으로 크롬 인텐트로 리다이렉트 시도
      if (!ios && /Android/i.test(ua)) {
        const currentUrl = window.location.href.replace(/^https?:\/\//i, '');
        window.location.href = `intent://${currentUrl}#Intent;scheme=https;package=com.android.chrome;end`;
      }
    }
  }, []);

  const handleCopy = () => {
    if (typeof window !== 'undefined') {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleOpenAndroidChrome = () => {
    const currentUrl = window.location.href.replace(/^https?:\/\//i, '');
    window.location.href = `intent://${currentUrl}#Intent;scheme=https;package=com.android.chrome;end`;
  };

  if (!isInApp) return null;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-black/85 p-6 text-white backdrop-blur-md">
      <div className="w-full text-right">
        {/* 오른쪽 위 화살표 애니메이션 (카카오톡 상단 메뉴 가이드) */}
        <div className="inline-block animate-bounce text-sm font-semibold text-[#f8d070]">
          ↗ 오른쪽 위 [···] 또는 [아이콘]
        </div>
      </div>

      <div className="max-w-md text-center">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7a1735] text-3xl shadow-lg">
          🐯
        </div>
        <h2 className="text-xl font-bold">KU94 RUN 챌린지</h2>
        <p className="mt-2 text-sm leading-relaxed text-gray-200">
          카카오톡 인앱 브라우저에서는 구글 보안 정책상 로그인이 제한됩니다.
          <br />
          <strong className="text-[#f8d070]">기본 브라우저(Safari / Chrome)</strong>로 열어주세요!
        </p>

        <div className="mt-6 rounded-xl border border-white/20 bg-white/10 p-4 text-left text-xs leading-relaxed text-gray-300">
          {isIOS ? (
            <div>
              <p className="font-semibold text-white">📱 아이폰(Safari)으로 여는 법:</p>
              <p className="mt-1">1. 오른쪽 아래 <strong>[ ··· ]</strong> 버튼을 터치합니다.</p>
              <p>2. <strong>[다른 브라우저로 열기]</strong>를 누르면 Safari가 열립니다.</p>
            </div>
          ) : (
            <div>
              <p className="font-semibold text-white">📱 안드로이드(Chrome)로 여는 법:</p>
              <p className="mt-1">아래 [크롬 브라우저로 열기] 버튼을 누르거나, 오른쪽 위 [···]에서 <strong>[다른 브라우저로 열기]</strong>를 선택하세요.</p>
            </div>
          )}
        </div>

        <div className="mt-6 flex flex-col gap-3">
          {!isIOS && (
            <button
              onClick={handleOpenAndroidChrome}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#7a1735] py-3.5 text-sm font-bold text-white shadow-md active:scale-95 transition"
            >
              <ExternalLink size={18} /> Chrome 브라우저로 열기
            </button>
          )}

          <button
            onClick={handleCopy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/20 py-3 text-sm font-medium text-white hover:bg-white/30 active:scale-95 transition"
          >
            {copied ? <Check size={18} className="text-green-400" /> : <Copy size={18} />}
            {copied ? '주소가 복사되었습니다!' : '링크 주소 복사하기'}
          </button>
        </div>
      </div>

      <div className="text-center text-xs text-gray-400">
        링크 복사 후 Safari나 Chrome 주소창에 붙여넣으셔도 됩니다.
      </div>
    </div>
  );
}
