import type { History } from '../../../modules/history/index.ts';
import type { ApplicationResult } from '../../../shared/application-ipc.ts';
import type { HistoryOperation } from '../../../shared/history-ipc.ts';
import type { ApplicationRequest } from '../../../shared/application-validation.ts';

export function historyOperation(history: History, { operation, request }: Extract<ApplicationRequest, { operation: HistoryOperation }>): ApplicationResult {
  const body = operation === 'historyOverview' ? history.overview()
    : operation === 'historySessions' ? history.sessions(request)
    : history.events(request);
  return { status: 200, body };
}
