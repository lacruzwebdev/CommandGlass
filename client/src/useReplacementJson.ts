import { useEffect, useState } from 'react';
import { getJson } from './live.tsx';

/** Selection replaces the previous result; late requests cannot replace the current selection. */
export function useReplacementJson<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null);
    setFailed(false);
    getJson<T>(url)
      .then(value => { if (active) setData(value); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [url, attempt]);
  return { data, failed, retry: () => setAttempt(a => a + 1) };
}
