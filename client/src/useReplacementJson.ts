import { useEffect, useState } from 'react';
import { applicationBody } from './application.ts';
import type { ApplicationResult } from '../../shared/application-ipc.ts';

/** Selection replaces the previous result; late requests cannot replace the current selection. */
export function useReplacementJson<T, K>(key: K, read: (key: K) => Promise<ApplicationResult>) {
  const [data, setData] = useState<T | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setData(null);
    setFailed(false);
    applicationBody<T>(read(key))
      .then(value => { if (active) setData(value); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [key, attempt, read]);
  return { data, failed, retry: () => setAttempt(a => a + 1) };
}
