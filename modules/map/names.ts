/** Game log aliases retain obsolete destinations; use the current gateway pairing. */
const JP_ALIAS: Record<string, string> = { StantonMagnus: 'Nyx', NyxCastra: 'Stanton' };
export function jumpGate(code: string): { from: string; to: string } | null {
  const m = /^RR_JP_([A-Z][a-z]+)([A-Z][a-z]+)$/.exec(code);
  if (!m) return null;
  return { from: m[1]!, to: JP_ALIAS[`${m[1]}${m[2]}`] ?? m[2]! };
}
export function normName(s: string): string {
  return s.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]/g, '');
}
