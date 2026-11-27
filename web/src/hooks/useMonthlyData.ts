'use client';

import { useEffect, useState } from 'react';
import { collection, doc, getDocs, onSnapshot, orderBy, query } from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { MonthlyArchiveDoc, MonthlyCurrentDoc, MonthlyYearlyDoc } from '@/types/monthly';

interface MonthlyDataState {
  current: MonthlyCurrentDoc | null;
  archives: MonthlyArchiveDoc[];
  yearlyByYear: Record<number, MonthlyYearlyDoc>;
  loading: boolean;
  error: string | null;
}

export function useMonthlyData(): MonthlyDataState {
  const [current, setCurrent] = useState<MonthlyCurrentDoc | null>(null);
  const [archives, setArchives] = useState<MonthlyArchiveDoc[]>([]);
  const [yearlyByYear, setYearlyByYear] = useState<Record<number, MonthlyYearlyDoc>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const unsubCurrent = onSnapshot(
      doc(db, 'monthly_current', 'latest'),
      (snap) => {
        if (!active) return;
        setCurrent(snap.exists() ? (snap.data() as MonthlyCurrentDoc) : null);
        setLoading(false);
      },
      (err) => {
        if (!active) return;
        console.warn('monthly_current subscription error:', err);
        setError('월간 챌린지 데이터를 불러오지 못했습니다.');
        setLoading(false);
      }
    );

    const loadStaticCollections = async () => {
      try {
        const [archSnap, yearlySnap] = await Promise.all([
          getDocs(query(collection(db, 'monthly_archives'), orderBy('year_month', 'desc'))),
          getDocs(collection(db, 'monthly_yearly')),
        ]);
        if (!active) return;

        const archList: MonthlyArchiveDoc[] = [];
        archSnap.forEach((d) => archList.push(d.data() as MonthlyArchiveDoc));
        setArchives(archList);

        const yearlyMap: Record<number, MonthlyYearlyDoc> = {};
        yearlySnap.forEach((d) => {
          const item = d.data() as MonthlyYearlyDoc;
          if (item?.year) {
            yearlyMap[item.year] = item;
          }
        });
        setYearlyByYear(yearlyMap);
      } catch (err) {
        console.warn('monthly archives/yearly load error:', err);
      }
    };

    loadStaticCollections();

    return () => {
      active = false;
      unsubCurrent();
    };
  }, []);

  return { current, archives, yearlyByYear, loading, error };
}
