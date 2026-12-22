import { useEffect, useState } from 'react';
import { toLocalDateKey } from '../utils/activityDates';

/** Today as YYYY-MM-DD. Re-renders at midnight, and on return to a tab left open overnight. */
export function useToday(): string {
  const [today, setToday] = useState(() => toLocalDateKey(new Date())!);

  useEffect(() => {
    const check = () => setToday(toLocalDateKey(new Date())!);
    const timer = setInterval(check, 30_000);
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return today;
}
