import { useEffect, useState } from 'react';
import { getTodayISO } from '../lib/date';

/** 오늘 날짜('YYYY-MM-DD'). 앱을 켜 둔 채 자정이 지나면 자동으로 갱신된다. */
export function useToday() {
  const [today, setToday] = useState(getTodayISO);
  useEffect(() => {
    const check = () => setToday(getTodayISO());
    const timer = setInterval(check, 60 * 1000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}
