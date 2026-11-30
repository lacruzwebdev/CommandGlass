export function validArchiveSession(value: unknown): value is number | 'last' {
  return value === 'last' || typeof value === 'number' && Number.isSafeInteger(value) && value > 0;
}
export function validArchiveYear(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 9999;
}
