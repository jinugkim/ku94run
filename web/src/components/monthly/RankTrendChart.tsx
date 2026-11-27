'use client';

import React from 'react';
import { MonthlySnapshot } from '@/types/monthly';

interface RankTrendChartProps {
  snapshots: MonthlySnapshot[];
}

const LINE_COLORS = ['#e11d48', '#d97706', '#3b82f6', '#10b981', '#a855f7', '#94a3b8'];

export default function RankTrendChart({ snapshots }: RankTrendChartProps) {
  if (!snapshots || snapshots.length < 2) {
    return (
      <div className="rounded-2xl border border-[#eadfe2] bg-white p-4 text-center text-xs text-gray-500 dark:border-[#34262b] dark:bg-[#1c1518] dark:text-gray-400">
        최근 2일 이상의 스냅샷이 누적되면 상위 6명 거리 추이 그래프가 표시됩니다.
      </div>
    );
  }

  const latest = snapshots[snapshots.length - 1];
  const topNames = latest.participants.slice(0, 6).map((p) => p.name);

  const width = 420;
  const height = 200;
  const padLeft = 38;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  let maxKm = 50;
  snapshots.forEach((snap) => {
    snap.participants.forEach((p) => {
      if (topNames.includes(p.name) && p.distance_km > maxKm) {
        maxKm = p.distance_km;
      }
    });
  });
  maxKm = Math.ceil((maxKm * 1.1) / 10) * 10;

  const getX = (idx: number) =>
    padLeft + (snapshots.length === 1 ? plotW / 2 : (idx / (snapshots.length - 1)) * plotW);
  const getY = (km: number) => padTop + ((maxKm - km) / maxKm) * plotH;

  const xLabels = [0, Math.floor((snapshots.length - 1) / 2), snapshots.length - 1].filter(
    (v, i, arr) => arr.indexOf(v) === i
  );

  return (
    <section className="rounded-2xl border border-[#eadfe2] bg-white p-4 shadow-2xs dark:border-[#34262b] dark:bg-[#1c1518]">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-[#2b1b20] dark:text-[#f5e9ec]">
          상위 6명 누적 거리 추이
        </h3>
        <span className="text-[11px] text-gray-400">최근 {snapshots.length}회 기록</span>
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        {[0, Math.round(maxKm / 2), maxKm].map((val) => {
          const y = getY(val);
          return (
            <g key={val}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                className="stroke-[#f0e6e9] dark:stroke-[#2d2126]"
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-gray-400 text-[9px]"
              >
                {val}k
              </text>
            </g>
          );
        })}

        {xLabels.map((idx) => (
          <text
            key={idx}
            x={getX(idx)}
            y={height - 6}
            textAnchor="middle"
            className="fill-gray-400 text-[9px]"
          >
            {snapshots[idx].date.slice(5)}
          </text>
        ))}

        {topNames.map((name, cIdx) => {
          const color = LINE_COLORS[cIdx % LINE_COLORS.length];
          const points = snapshots
            .map((snap, sIdx) => {
              const found = snap.participants.find((p) => p.name === name);
              if (!found) return null;
              return { x: getX(sIdx), y: getY(found.distance_km), km: found.distance_km };
            })
            .filter(Boolean) as Array<{ x: number; y: number; km: number }>;

          if (points.length < 2) return null;
          const polyline = points.map((pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(' ');
          const last = points[points.length - 1];

          return (
            <g key={name}>
              <polyline
                fill="none"
                stroke={color}
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={polyline}
              />
              <circle cx={last.x} cy={last.y} r="3.2" fill={color} />
            </g>
          );
        })}
      </svg>

      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1.5 text-[11px]">
        {topNames.map((name, idx) => (
          <span key={name} className="inline-flex items-center gap-1 text-gray-700 dark:text-gray-300">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ backgroundColor: LINE_COLORS[idx % LINE_COLORS.length] }}
            />
            <span className="font-semibold">{name}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
