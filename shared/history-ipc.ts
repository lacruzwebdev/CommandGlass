import type { HistoryQuery } from '../modules/history/index.ts';

export type HistoryOperation = 'historySessions' | 'historyOverview' | 'historyEvents';
export function validHistoryRequest(operation: HistoryOperation, value: unknown): boolean {
  if (operation === 'historyOverview') return value === undefined;
  if (operation === 'historySessions') return value === undefined || integer(value, 1, 500);
  if (value === undefined) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const q = value as Record<string, unknown>;
  return Object.keys(q).every(key => ['session', 'beforeId', 'limit', 'minImportance', 'categories', 'search', 'mention'].includes(key))
    && (q.session === undefined || q.session === 'current' || integer(q.session, 1))
    && (q.beforeId === undefined || integer(q.beforeId, 1))
    && (q.limit === undefined || integer(q.limit, 1, 500))
    && (q.minImportance === undefined || integer(q.minImportance, 0, 3))
    && (q.categories === undefined || Array.isArray(q.categories) && q.categories.length <= 30 && q.categories.every(v => typeof v === 'string' && v.length <= 80))
    && (q.search === undefined || typeof q.search === 'string' && q.search.length <= 2000)
    && (q.mention === undefined || typeof q.mention === 'string' && q.mention.length <= 200);
}
function integer(value: unknown, min: number, max = Number.MAX_SAFE_INTEGER) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max;
}
export function historyQuery(params: URLSearchParams): HistoryQuery {
  const number = (key: string) => params.get(key) ? Number(params.get(key)) : undefined;
  return {
    session: params.get('session') === 'current' ? 'current' : number('session'),
    beforeId: number('before'), limit: number('limit'), minImportance: number('min'),
    categories: params.get('cat')?.split(',').filter(Boolean),
    search: params.get('q') ?? undefined, mention: params.get('mention') ?? undefined,
  };
}
