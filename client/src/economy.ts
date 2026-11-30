import { applicationBody } from './application.ts';

export function economyMovements<T>(): Promise<T> {
  const bridge = window.commandglassApplication;
  return applicationBody<T>(bridge.economy());
}
export function commodityDetail<T>(id: number): Promise<T> {
  const bridge = window.commandglassApplication;
  return applicationBody<T>(bridge.commodity(id));
}
export function saveMarketToken(token: string): Promise<unknown> {
  const bridge = window.commandglassApplication;
  return applicationBody(bridge.marketToken(token));
}
