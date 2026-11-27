'use client';

import React, { useState } from 'react';
import { Share2, Copy, Check, MessageCircle, X } from 'lucide-react';

interface ShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  text: string;
  url?: string;
}

export default function ShareModal({ isOpen, onClose, title, text, url }: ShareModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const targetUrl = url || (typeof window !== 'undefined' ? window.location.origin : '');
  const shareText = `${title}\n\n${text}\n\n👉 실시간 랭킹 보러가기: ${targetUrl}`;

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title,
          text: `${text}\n👉 실시간 랭킹:`,
          url: targetUrl,
        });
        onClose();
        return;
      } catch (err: any) {
        if (err.name !== 'AbortError') {
          console.warn('Native share failed, falling back to copy:', err);
        }
      }
    }
    handleCopy();
  };

  const handleCopy = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
      }, 2500);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#7a1735]/10 text-[#7a1735]">
              <Share2 size={20} />
            </div>
            <h3 className="font-bold text-gray-900">단톡방에 공유하기</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="my-4 rounded-xl border border-gray-100 bg-[#fbf8f5] p-3 text-xs leading-relaxed text-gray-700 whitespace-pre-line">
          {shareText}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            onClick={handleNativeShare}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#fae100] py-3 text-sm font-bold text-[#371d1e] shadow-md hover:bg-[#ebd300] active:scale-[0.98] transition"
          >
            <MessageCircle size={18} fill="#371d1e" />
            카카오톡 단톡방으로 보내기
          </button>

          <button
            onClick={handleCopy}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-50 py-2.5 text-xs font-semibold text-gray-700 hover:bg-gray-100 active:scale-[0.98] transition"
          >
            {copied ? <Check size={16} className="text-green-600" /> : <Copy size={16} />}
            {copied ? '메시지가 복사되었습니다! 단톡방에 붙여넣으세요' : '문구 전체 복사하기'}
          </button>
        </div>
      </div>
    </div>
  );
}
