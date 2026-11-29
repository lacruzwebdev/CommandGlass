import type { TradeRequest } from '../modules/trade/index.ts';
import type { ContactNoteRequest } from './contacts-ipc.ts';

/** Explicit allowlist: adding a capability requires a named preload method and handler. */
export type ApplicationOperation = 'balance' | 'trade' | 'archiveHistory' | 'archiveSummary' | 'archiveYear' | 'contacts' | 'contact' | 'contactNote';
export interface ApplicationResult { status: number; body: unknown }
export interface ApplicationBridge {
  balance(): Promise<ApplicationResult>;
  trade(request: TradeRequest): Promise<ApplicationResult>;
  archiveHistory(): Promise<ApplicationResult>;
  archiveSummary(id: number | 'last'): Promise<ApplicationResult>;
  archiveYear(year: number): Promise<ApplicationResult>;
  contacts(): Promise<ApplicationResult>;
  contact(name: string): Promise<ApplicationResult>;
  contactNote(request: ContactNoteRequest): Promise<ApplicationResult>;
}
export const unavailable = (): ApplicationResult => ({
  status: 503, body: { code: 'worker_unavailable', error: 'Application worker unavailable. Retry the request.' },
});

export function validTradeRequest(value: unknown): value is TradeRequest | undefined {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return Object.keys(r).every(k => ['budget', 'scu', 'illegal'].includes(k))
    && (r.budget === undefined || r.budget === 'wallet')
    && (r.scu === undefined || typeof r.scu === 'number' && Number.isFinite(r.scu))
    && (r.illegal === undefined || typeof r.illegal === 'boolean');
}
