export interface ArchiveSession {
  id: number;
  started_at: string | null;
  ended_at: string | null;
  state: string | null;
}
export interface ArchiveEvent { session_id: number; ts: string; type: string; data: string }
export interface ArchiveMission { title: string | null; contract: string | null; outcome: string; acceptedAt: string | null; kind: string }
export interface ArchiveLanguage {
  tx(es: string, en: string): string;
  fmtN(n: number): string;
}
