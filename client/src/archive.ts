import type { ApplicationResult } from '../../shared/application-ipc.ts';
import { getJson } from './live.tsx';
import './application.ts';

/** Archive's transitional URLs are UI keys; desktop always uses named IPC methods. */
export async function archiveJson<T>(url: string): Promise<T> {
  const bridge = window.commandglassApplication;
  if (!bridge) {
    // Preserve the browser adapter during migration.
    if (url === '/api/archive') {
      const [overview, sessions] = await Promise.all([getJson('/api/overview'), getJson('/api/sessions?limit=60')]);
      return { overview, sessions } as T;
    }
    return getJson<T>(url);
  }
  let result: ApplicationResult;
  const summary = /^\/api\/sessions\/(\d+|last)\/summary$/.exec(url);
  if (url === '/api/archive') result = await bridge.archiveHistory();
  else if (summary) result = await bridge.archiveSummary(summary[1] === 'last' ? 'last' : Number(summary[1]));
  else if (url.startsWith('/api/wrapped?year=')) result = await bridge.archiveYear(Number(url.split('=')[1]));
  else throw new Error('Unknown Archive operation');
  if (result.status !== 200) throw new Error(`Archive request failed (${result.status})`);
  return result.body as T;
}
