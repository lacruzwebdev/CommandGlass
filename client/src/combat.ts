import type { CombatSummary } from '../../modules/combat/index.ts';
import { applicationBody } from './application.ts';

export async function readCombat(): Promise<CombatSummary> {
  return applicationBody(window.commandglassApplication.combat());
}
