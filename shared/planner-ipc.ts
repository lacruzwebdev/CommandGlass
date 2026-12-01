import type { PlannerRow } from '../modules/planner/consult.ts';
import type { ApplicationResult } from './application-ipc.ts';

export type ProfileKind = 'citizen' | 'gremlin';
export type PlannerImport = { kind: ProfileKind; path: string };
export interface PlannerSnapshot {
  paths: Partial<Record<ProfileKind, string>>;
  errors: Partial<Record<ProfileKind, string>>;
  modes: { name: string; modifier: boolean }[];
  rows: PlannerRow[];
  contexts?: string[];
}
export interface PlannerBridge {
  read(): Promise<ApplicationResult>;
  choose(kind: ProfileKind): Promise<ApplicationResult>;
  exportPng(): Promise<ApplicationResult>;
}
export function validPlannerImport(value: unknown): value is PlannerImport | undefined {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object') return false;
  const r = value as Partial<PlannerImport>;
  return Object.keys(r).length === 2 && (r.kind === 'citizen' || r.kind === 'gremlin') &&
    typeof r.path === 'string' && r.path.length < 32768 && /\.xml$/i.test(r.path);
}
