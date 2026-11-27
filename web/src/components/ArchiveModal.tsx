'use client';

import React, { useState, useEffect } from 'react';
import { X, Trophy, Medal, Search, History } from 'lucide-react';

interface ArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface Runner2026 {
  name: string;
  runCount: number;
  restCount: number;
  isOfficialFinisher: boolean;
}

export default function ArchiveModal({ isOpen, onClose }: ArchiveModalProps) {
  const [loading, setLoading] = useState(true);
  const [runners, setRunners] = useState<Runner2026[]>([]);
  const [officialFinishers, setOfficialFinishers] = useState<string[]>([]);
  const [unofficialFinishers, setUnofficialFinishers] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const loadArchive = async () => {
      try {
        const [resData, resMeta] = await Promise.all([
          fetch('/data/2026.json'),
          fetch('/data/meta.json'),
        ]);

        if (resData.ok && resMeta.ok) {
          const rawList = await resData.json();
          const meta = await resMeta.json();

          const list: Runner2026[] = rawList
            .map((item: any) => {
              const name = String(item['이름'] || '').trim();
              const runCount = Number(item['달리기 횟수 '] || item['달리기 횟수'] || 0);
              const restCount = Number(item['휴식 횟수'] || 0);
              return {
                name,
                runCount,
                restCount,
                isOfficialFinisher: runCount >= 100,
              };
            })
            .filter((r: Runner2026) => r.name && r.runCount > 0);

          // 달리기 횟수 내림차순 정렬
          list.sort((a: Runner2026, b: Runner2026) => b.runCount - a.runCount);

          setRunners(list);
          setOfficialFinishers(
            list.filter((r: Runner2026) => r.isOfficialFinisher).map((r: Runner2026) => r.name)
          );
          setUnofficialFinishers(meta.unofficial_finishers?.['2026'] || ['김상종']);
        }
      } catch (err) {
        console.error('Failed to load 2026 archive:', err);
      } finally {
        setLoading(false);
      }
    };

    loadArchive();
  }, [isOpen]);

  if (!isOpen) return null;

  const filtered = runners.filter((r) =>
    r.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between border-b pb-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#7a1735]/10 text-[#7a1735]">
              <History size={20} />
            </div>
            <div>
              <h3 className="font-bold text-gray-900">2026 시즌 챌린지 아카이브</h3>
              <p className="text-xs text-gray-500">2026년 100일 챌린지 공식 기록 보관소</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-gray-400 hover:bg-gray-100">
            <X size={18} />
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-gray-400">2026년 기록 불러오는 중...</div>
        ) : (
          <div className="mt-4 space-y-4">
            {/* 1. 2026 완주자 명예의 전당 */}
            <div className="rounded-xl border border-[#e9d8b5] bg-[#fffaf0] p-4 text-xs">
              <div className="flex items-center gap-1.5 font-bold text-[#765b26]">
                <Trophy size={16} />
                <span>2026 공식 완주자 ({officialFinishers.length}명)</span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {officialFinishers.map((name) => (
                  <span
                    key={name}
                    className="rounded-full border border-[#eadbbd] bg-white px-2.5 py-1 font-bold text-[#604a22]"
                  >
                    🏆 {name}
                  </span>
                ))}
              </div>

              {unofficialFinishers.length > 0 && (
                <div className="mt-3 border-t border-[#e9d8b5]/60 pt-2">
                  <span className="font-semibold text-gray-600">🎖️ 비공식 완주자: </span>
                  <span className="font-bold text-gray-800">
                    {unofficialFinishers.join(', ')}
                  </span>
                </div>
              )}
            </div>

            {/* 2. 참여자 순위표 */}
            <div>
              <div className="flex items-center justify-between pb-2">
                <span className="text-xs font-bold text-gray-700">
                  전체 참여자 순위 (총 {runners.length}명)
                </span>
                <div className="relative w-32">
                  <input
                    type="text"
                    placeholder="이름 검색"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full rounded-lg border border-gray-200 py-1 pl-6 pr-2 text-xs"
                  />
                  <Search size={12} className="absolute left-2 top-2 text-gray-400" />
                </div>
              </div>

              <div className="max-h-72 divide-y overflow-y-auto rounded-xl border border-gray-100">
                {filtered.map((r, index) => (
                  <div key={r.name} className="flex items-center justify-between p-2.5 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-center font-bold text-gray-400">
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                      </span>
                      <span className="font-bold text-gray-900">{r.name}</span>
                      {r.isOfficialFinisher && (
                        <span className="text-[10px] text-[#b08a42]">🏆 완주</span>
                      )}
                    </div>
                    <div className="text-right">
                      <span className="font-extrabold text-[#7a1735]">{r.runCount}회</span>
                      <span className="ml-1 text-[10px] text-gray-400">(휴식 {r.restCount}일)</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
