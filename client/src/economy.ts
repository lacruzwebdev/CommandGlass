import type { ApplicationResult } from '../../shared/application-ipc.ts';
import { getJson, postJson } from './live.tsx';
import './application.ts';

async function body<T>(pending: Promise<ApplicationResult>): Promise<T> {
  const result = await pending;
  if (result.status >= 400) throw new Error((result.body as { error?: string }).error ?? String(result.status));
  return result.body as T;
}

// Only the transitional non-desktop client uses HTTP; IPC errors are never replayed.
export function economyMovements<T>(): Promise<T> {
  const bridge = window.commandglassApplication;
  return bridge ? body<T>(bridge.economy()) : getJson<T>('/api/economy');
}
export function commodityDetail<T>(id: number): Promise<T> {
  const bridge = window.commandglassApplication;
  return bridge ? body<T>(bridge.commodity(id)) : getJson<T>(`/api/trade/commodity/${id}`);
}
export function saveMarketToken(token: string): Promise<unknown> {
  const bridge = window.commandglassApplication;
  return bridge ? body(bridge.marketToken(token)) : postJson('/api/trade/token', { token });
}
