export { buildSessionSummary, summaryText, type SessionSummary } from './summary.ts';
export { buildWrapped, type Wrapped, type ArchiveYearData } from './year.ts';
export type { ArchiveSession, ArchiveEvent, ArchiveMission, ArchiveLanguage } from './types.ts';

import { summaryText, type SessionSummary } from './summary.ts';
import type { Wrapped } from './year.ts';
import type { ArchiveLanguage } from './types.ts';

export interface ArchiveSource {
  history(): { overview: unknown; sessions: unknown[] };
  latest(): number | null;
  summary(id: number): SessionSummary | null;
  year(year: number): Promise<Wrapped>;
}
export class Archive {
  private source: ArchiveSource;
  private language: ArchiveLanguage;
  constructor(source: ArchiveSource, language: ArchiveLanguage) { this.source = source; this.language = language; }
  summary(id: number | 'last') {
    const selected = id === 'last' ? this.source.latest() : id;
    const summary = selected === null ? null : this.source.summary(selected);
    return summary ? { summary, text: summaryText(summary, this.language) } : null;
  }
  year(year: number) { return this.source.year(year); }
  history() { return this.source.history(); }
}
