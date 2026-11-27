'use client';

import React, { useState, useMemo } from 'react';
import { useChallenge } from '@/context/ChallengeContext';
import {
  build2026SheetMatrix,
  DEFAULT_MASTER_SHEET_URL,
} from '@/lib/googleSheets';
import { X, ExternalLink, Copy, Check, FileSpreadsheet } from 'lucide-react';

interface SheetMatrixModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SheetMatrixModal({ isOpen, onClose }: SheetMatrixModalProps) {
  const { activeChallenge, participants, logs } = useChallenge();
  const [copiedLink, setCopiedLink] = useState(false);

  const matrix = useMemo(() => {
    if (!activeChallenge) return [];
    return build2026SheetMatrix(activeChallenge, participants, logs, {
      useFormulas: false,
      minRows: Math.max(participants.length, 15),
    });
  }, [activeChallenge, participants, logs]);

  if (!isOpen) return null;

  const sheetUrl = activeChallenge?.sheetUrl || DEFAULT_MASTER_SHEET_URL;

  const handleCopySheetUrl = () => {
    if (typeof navigator !== 'undefined') {
      navigator.clipboard.writeText(sheetUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    }
  };

  const row1 = matrix[0] || [];
  const row2 = matrix[1] || [];
  const row3 = matrix[2] || [];
  const summaryRow = matrix[matrix.length - 1] || [];
  const participantRows = matrix.slice(3, Math.max(3, matrix.length - 3));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-2 sm:p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 모달 상단 바 */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b bg-[#fffdf9] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-green-700 text-white">
              <FileSpreadsheet size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-gray-900 truncate">
                {activeChallenge?.title || 'KU94 RUN'} · 실시간 출석부 시트
              </h3>
              <p className="text-[11px] text-gray-500 truncate">
                2026년 구글 시트 양식 동일 (O / 휴식 / 일자별 달린 러너 수 자동 집계)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={sheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 rounded-lg bg-green-700 px-2.5 py-1.5 text-[11px] font-bold text-white shadow-2xs hover:bg-green-800 whitespace-nowrap transition"
            >
              <ExternalLink size={12} />
              <span>구글 시트 열기</span>
            </a>

            <button
              onClick={handleCopySheetUrl}
              className="flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-gray-700 hover:bg-gray-50 whitespace-nowrap transition"
              title="운영진 및 단톡방 공유용 구글시트 링크 복사"
            >
              {copiedLink ? <Check size={12} className="text-green-600" /> : <Copy size={12} />}
              <span>{copiedLink ? '링크 복사됨' : '시트 링크 복사'}</span>
            </button>

            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100"
              title="닫기"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* 스프레드시트 테이블 영역 */}
        {!activeChallenge ? (
          <div className="p-10 text-center text-xs text-gray-500">
            현재 개설된 챌린지가 없습니다. 운영진 메뉴에서 챌린지를 개설하면 출석부 시트가 자동 생성됩니다.
          </div>
        ) : (
          <div className="flex-1 overflow-auto">
            <table className="border-collapse text-[11px] w-max min-w-full">
              <thead className="sticky top-0 z-20 bg-[#f8f1f3] text-gray-800 shadow-2xs">
                {/* 1행: 오늘 달린 러너 & 남은 일수 카운트다운 */}
                <tr className="border-b border-gray-300 bg-[#fdf7f8]">
                  <th
                    colSpan={2}
                    className="sticky left-0 z-30 bg-[#fdf7f8] border-r border-gray-300 px-2 py-1.5 text-center font-bold text-[#7a1735]"
                  >
                    오늘 달린 러너
                  </th>
                  <th
                    colSpan={2}
                    className="sticky left-[116px] z-30 bg-[#fdf7f8] border-r border-gray-300 px-2 py-1.5 text-center font-extrabold text-[#7a1735]"
                  >
                    {row1[2] || '-'}명
                  </th>
                  {row1.slice(4).map((val, idx) => (
                    <th
                      key={idx}
                      className="border-r border-gray-200 px-1.5 py-1 text-center font-mono text-[10px] font-semibold text-gray-500 min-w-[44px]"
                    >
                      {val}
                    </th>
                  ))}
                </tr>

                {/* 2행: 날짜 (M월 D일) */}
                <tr className="border-b border-gray-300 bg-[#f9eef0]">
                  <th
                    colSpan={4}
                    className="sticky left-0 z-30 bg-[#f9eef0] border-r border-gray-300 px-2 py-1 text-center text-[10px] font-semibold text-gray-500"
                  >
                    일자별 출석 현황
                  </th>
                  {row2.slice(4).map((dateLabel, idx) => (
                    <th
                      key={idx}
                      className="border-r border-gray-200 px-1 py-1 text-center text-[10px] font-bold text-gray-700 whitespace-nowrap"
                    >
                      {dateLabel}
                    </th>
                  ))}
                </tr>

                {/* 3행: NO. | 이름 | 달리기 횟수 | 휴식 횟수 | 요일 */}
                <tr className="border-b-2 border-[#7a1735]/30 bg-[#f4e3e6] text-[#7a1735]">
                  <th className="sticky left-0 z-30 w-[36px] min-w-[36px] bg-[#f4e3e6] border-r border-gray-300 px-1 py-1.5 text-center font-bold">
                    NO.
                  </th>
                  <th className="sticky left-[36px] z-30 w-[80px] min-w-[80px] bg-[#f4e3e6] border-r border-gray-300 px-2 py-1.5 text-center font-bold">
                    이름
                  </th>
                  <th className="sticky left-[116px] z-30 w-[56px] min-w-[56px] bg-[#f4e3e6] border-r border-gray-300 px-1 py-1.5 text-center font-bold">
                    달리기
                  </th>
                  <th className="sticky left-[172px] z-30 w-[48px] min-w-[48px] bg-[#f4e3e6] border-r-2 border-gray-400 px-1 py-1.5 text-center font-bold">
                    휴식
                  </th>
                  {row3.slice(4).map((dow, idx) => (
                    <th
                      key={idx}
                      className={`border-r border-gray-200 px-1 py-1.5 text-center font-bold ${
                        dow === '일'
                          ? 'text-red-600'
                          : dow === '토'
                          ? 'text-blue-600'
                          : 'text-gray-700'
                      }`}
                    >
                      {dow}
                    </th>
                  ))}
                </tr>
              </thead>

              <tbody className="divide-y divide-gray-200">
                {participantRows.map((r, rIdx) => {
                  const hasName = Boolean(r[1]);
                  return (
                    <tr
                      key={rIdx}
                      className={hasName ? 'bg-white hover:bg-[#fdf5f7]/60' : 'bg-gray-50/40 text-gray-300'}
                    >
                      <td className="sticky left-0 z-10 bg-inherit border-r border-gray-200 px-1 py-1.5 text-center font-mono text-[10px] text-gray-500">
                        {r[0]}
                      </td>
                      <td className="sticky left-[36px] z-10 bg-inherit border-r border-gray-200 px-2 py-1.5 text-center font-bold text-gray-900 whitespace-nowrap truncate max-w-[80px]">
                        {r[1] || '-'}
                      </td>
                      <td className="sticky left-[116px] z-10 bg-inherit border-r border-gray-200 px-1 py-1.5 text-center font-extrabold text-[#7a1735]">
                        {hasName ? r[2] : ''}
                      </td>
                      <td className="sticky left-[172px] z-10 bg-inherit border-r-2 border-gray-300 px-1 py-1.5 text-center font-semibold text-gray-600">
                        {hasName ? r[3] : ''}
                      </td>
                      {r.slice(4).map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`border-r border-gray-100 px-1 py-1.5 text-center font-bold ${
                            cell === 'O'
                              ? 'bg-blue-50/50 text-blue-700'
                              : cell === '휴식'
                              ? 'bg-amber-50/70 text-amber-700 text-[10px]'
                              : ''
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  );
                })}

                {/* 하단: 오늘 달린 러너 수 요약 행 */}
                <tr className="sticky bottom-0 z-20 border-t-2 border-[#7a1735]/40 bg-[#fff8ea] font-bold text-[#5c4316]">
                  <td
                    colSpan={4}
                    className="sticky left-0 z-30 bg-[#fff8ea] border-r-2 border-gray-400 px-2 py-2 text-center font-extrabold"
                  >
                    오늘 달린 러너 수
                  </td>
                  {summaryRow.slice(4).map((cnt, idx) => (
                    <td
                      key={idx}
                      className="border-r border-[#e9d8b5] px-1 py-2 text-center font-extrabold text-[#7a1735]"
                    >
                      {cnt}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
