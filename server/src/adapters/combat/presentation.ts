import type { CombatPresentation } from '../../../../modules/combat/index.ts';
import { tx } from '../../i18n.ts';
import { actorName, stripAiSuffix } from '../../parser/names.ts';
import { REASONS } from '../../parser/rules.ts';

export const combatPresentation: CombatPresentation = {
  text: tx, actorName, stripAiSuffix,
  reason(code) {
    const reason = REASONS[code];
    return reason ? tx(reason.es, reason.en) : undefined;
  },
};
