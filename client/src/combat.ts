import type { CombatSummary } from '../../modules/combat/index.ts';
import { applicationRead } from './application.ts';

export async function readCombat(): Promise<CombatSummary> {
  const response = await applicationRead('combat');
  if (!response.ok) throw new Error(`Combat read failed: ${response.status}`);
  return response.json();
}
