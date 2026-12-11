import { addDays, startOfDay } from 'date-fns';
import { useEffect, useState } from 'react';
import { toLocalDate } from '@/domain/date';
import type { LocalDate } from '@/domain/types';
import { useForegroundTask } from '../../lifecycle/useForegroundTask';

/** 자정 타이머가 시계보다 조금 일찍 깨어도 다시 맞추는 최소 간격 */
const MIN_RECHECK_MS = 100;

/**
 * 오늘 로컬 날짜. 로컬 자정에 맞춘 타이머와 앱 복귀 때 다시 계산한다(T5 6.6절, LC 6장).
 * 타이머가 자정 전에 깨면(시계 변경 등) 남은 시간만큼 다시 기다린다.
 */
export function useToday(): LocalDate {
  const [today, setToday] = useState(() => toLocalDate(new Date()));

  useForegroundTask(() => setToday(toLocalDate(new Date())));

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const now = new Date();
      const untilMidnight = addDays(startOfDay(now), 1).getTime() - now.getTime();
      timer = setTimeout(
        () => {
          setToday(toLocalDate(new Date()));
          schedule();
        },
        Math.max(untilMidnight, MIN_RECHECK_MS),
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, []);

  return today;
}
