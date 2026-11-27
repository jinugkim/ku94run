'use client';

import React from 'react';
import Link from 'next/link';
import MonthlyDashboard from '@/components/monthly/MonthlyDashboard';
import ThemeToggle from '@/components/ThemeToggle';
import { ArrowLeft } from 'lucide-react';

export default function MonthlyPage() {
  return (
    <div className="mx-auto flex min-h-screen w-full max-w-md flex-col bg-[#fbf8f5] dark:bg-[#121013]">
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[#eadfe2] bg-white/95 px-3 backdrop-blur-md safe-top dark:border-[#34262b] dark:bg-[#1c1518]/95">
        <div className="flex items-center gap-2">
          <Link
            href="/"
            className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-[#7a1735] hover:bg-gray-100 dark:text-[#ff5e84] dark:hover:bg-[#2a1f24]"
          >
            <ArrowLeft size={14} />
            <span>홈</span>
          </Link>
          <span className="text-sm font-extrabold tracking-tight text-[#2b1b20] dark:text-[#f5e9ec]">
            🐯 KU94 RUN · 월간
          </span>
        </div>
        <ThemeToggle />
      </header>
      <main className="flex-1 p-4 pb-12">
        <MonthlyDashboard />
      </main>
    </div>
  );
}
