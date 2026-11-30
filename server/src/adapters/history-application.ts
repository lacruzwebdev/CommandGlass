import type { History, HistoryQuery } from '../../../modules/history/index.ts';
import type { ApplicationResult } from '../../../shared/application-ipc.ts';
import { validHistoryRequest, type HistoryOperation } from '../../../shared/history-ipc.ts';

export function historyOperation(history: History, operation: HistoryOperation, request?: unknown): ApplicationResult {
  if (!validHistoryRequest(operation, request)) return { status: 400, body: { error: 'Invalid history request' } };
  const body = operation === 'historyOverview' ? history.overview()
    : operation === 'historySessions' ? history.sessions(request as number | undefined)
    : history.events(request as HistoryQuery | undefined);
  return { status: 200, body };
}
