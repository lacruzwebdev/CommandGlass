import type { TradeRequest } from '../modules/trade/index.ts';
import type { LiveMessage } from '../modules/live/index.ts';
import type { ClientReportInput } from './diagnostics-ipc.ts';
import type { ContactNoteRequest } from './contacts-ipc.ts';
import type { ControlRequest } from '../modules/controls/index.ts';
import type { HistoryQuery } from '../modules/history/index.ts';
import type { HistoryOperation } from './history-ipc.ts';
import type { PreferenceChange } from '../modules/preferences/index.ts';

/** Explicit allowlist: adding a capability requires a named preload method and handler. */
export type ApplicationOperation = 'contracts' | 'contract' | 'blueprints' | 'archiveHistory' | 'archiveSummary' | 'archiveYear' | 'desktopInfo' | 'clientReport' | 'diagnostics' | HistoryOperation | 'map' | 'combat' | 'balance' | 'trade' | 'economy' | 'commodity' | 'marketToken' | 'ships' | 'shipDetail' | 'shipNames' | 'catalogItemName' | 'contacts' | 'contact' | 'contactNote' | 'telemetry' | 'telemetryDebug' | 'preferences' | 'updatePreferences' | 'controlCatalog' | 'controlFocus' | 'controlSend';
export type WorkerOperation = ApplicationOperation | 'planner';
export interface ApplicationResult { status: number; body: unknown }
export interface ApplicationBridge {
  preferences(): Promise<ApplicationResult>;
  updatePreferences(change: PreferenceChange): Promise<ApplicationResult>;
  controlCatalog(): Promise<ApplicationResult>;
  controlFocus(): Promise<ApplicationResult>;
  controlSend(request: ControlRequest): Promise<ApplicationResult>;
  historySessions(limit?: number): Promise<ApplicationResult>;
  historyOverview(): Promise<ApplicationResult>;
  historyEvents(query?: HistoryQuery): Promise<ApplicationResult>;
  contracts(limit?: number): Promise<ApplicationResult>;
  contract(id: string): Promise<ApplicationResult>;
  blueprints(): Promise<ApplicationResult>;
  map(): Promise<ApplicationResult>;
  desktopInfo(): Promise<ApplicationResult>;
  clientReport(report: ClientReportInput): Promise<ApplicationResult>;
  saveDiagnostics(options: { gameLog: boolean }): Promise<ApplicationResult>;
  balance(): Promise<ApplicationResult>;
  combat(): Promise<ApplicationResult>;
  trade(request: TradeRequest): Promise<ApplicationResult>;
  subscribeLive(listener: (message: LiveMessage) => void): () => void;
  ships(): Promise<ApplicationResult>;
  shipDetail(className: string): Promise<ApplicationResult>;
  shipNames(): Promise<ApplicationResult>;
  catalogItemName(className: string): Promise<ApplicationResult>;
  economy(): Promise<ApplicationResult>;
  commodity(id: number): Promise<ApplicationResult>;
  marketToken(token: string): Promise<ApplicationResult>;
  archiveHistory(): Promise<ApplicationResult>;
  archiveSummary(id: number | 'last'): Promise<ApplicationResult>;
  archiveYear(year: number): Promise<ApplicationResult>;
  contacts(): Promise<ApplicationResult>;
  contact(name: string): Promise<ApplicationResult>;
  contactNote(request: ContactNoteRequest): Promise<ApplicationResult>;
  telemetry(): Promise<ApplicationResult>;
  telemetryDebug(): Promise<ApplicationResult>;
}
export const validCommodityId = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
export const validMarketToken = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 1024;
export const unavailable = (): ApplicationResult => ({
  status: 503, body: { code: 'worker_unavailable', error: 'Application worker unavailable. Retry the request.' },
});

export function validControlRequest(value: unknown): value is ControlRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return Object.keys(r).every(k => ['id', 'phase', 'confirm'].includes(k))
    && typeof r.id === 'string' && r.id.length > 0 && r.id.length <= 512
    && (r.phase === 'tap' || r.phase === 'down' || r.phase === 'up')
    && (r.confirm === undefined || typeof r.confirm === 'boolean');
}

export function validTradeRequest(value: unknown): value is TradeRequest | undefined {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return Object.keys(r).every(k => ['budget', 'scu', 'illegal'].includes(k))
    && (r.budget === undefined || r.budget === 'wallet')
    && (r.scu === undefined || typeof r.scu === 'number' && Number.isFinite(r.scu))
    && (r.illegal === undefined || typeof r.illegal === 'boolean');
}

/** Game class identifiers, never URL paths or arbitrary catalog queries. */
export function validCatalogClass(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,255}$/.test(value) && !value.includes('..');
}
