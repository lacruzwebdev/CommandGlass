import { historyQuery } from '../../shared/history-ipc.ts';
import type { ApplicationResult } from '../../shared/application-ipc.ts';

/** Named History bridge reads. Failure never retries over HTTP. */
export function historyRead(url: string): Promise<Response> | undefined {
  const bridge = window.commandglassApplication;
  if (!bridge) return;
  const parsed = new URL(url, window.location.href);
  let pending: Promise<ApplicationResult>;
  if (parsed.pathname === '/api/overview') pending = bridge.historyOverview();
  else if (parsed.pathname === '/api/sessions') pending = bridge.historySessions(Number(parsed.searchParams.get('limit') ?? 50));
  else if (parsed.pathname === '/api/events') pending = bridge.historyEvents(historyQuery(parsed.searchParams));
  else return;
  return pending.then(result => new Response(JSON.stringify(result.body), {
    status: result.status, headers: { 'Content-Type': 'application/json' },
  }));
}
