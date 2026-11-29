export interface ClientReportInput { kind?: string; message: string; detail?: string }
export function validClientReport(value: unknown): value is ClientReportInput {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return Object.keys(r).every(k => ['kind', 'message', 'detail'].includes(k))
    && typeof r.message === 'string' && (r.kind === undefined || typeof r.kind === 'string')
    && (r.detail === undefined || typeof r.detail === 'string')
    && new TextEncoder().encode(JSON.stringify(value)).length <= 8192;
}
export function validDiagnosticsOptions(value: unknown): value is { gameLog: boolean } {
  return !!value && typeof value === 'object' && !Array.isArray(value)
    && Object.keys(value).length === 1 && typeof (value as { gameLog?: unknown }).gameLog === 'boolean';
}
