export interface ContactNoteRequest { name: string; mark?: unknown; note?: unknown }
export function validContactName(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 512;
}
export function validContactNote(value: unknown): value is ContactNoteRequest {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r = value as Record<string, unknown>;
  return validContactName(r.name) && Object.keys(r).every(k => ['name', 'mark', 'note'].includes(k));
}
