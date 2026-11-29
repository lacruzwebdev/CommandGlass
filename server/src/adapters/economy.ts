import { Economy } from '../../../modules/economy/index.ts';
import { MarketDetails } from '../../../modules/trade/index.ts';
import type { GameBalance } from '../../../modules/balance/index.ts';
import type { Store } from '../store/db.ts';
import { loadEconomy } from '../store/economy.ts';
import { saveUexToken } from '../store/uexToken.ts';
import { itemName } from '../parser/names.ts';
import type { WikiCatalog } from '../game/catalog.ts';
import { UexMarket } from '../game/uex.ts';
import { tx } from '../i18n.ts';
import type { ApplicationResult } from '../../../shared/application-ipc.ts';

export function createEconomyCapabilities(deps: {
  store: Store; balance: GameBalance; telemetry: { touch(): void };
  catalog: Pick<WikiCatalog, 'itemName'>; uex: UexMarket; sharedDir: string;
}) {
  return {
    economy: new Economy({
      history: () => loadEconomy(deps.store), balance: () => deps.balance.snapshot(),
      acquireBalance: () => deps.telemetry.touch(),
      itemName: async item => itemName(item) ?? await deps.catalog.itemName(item),
    }),
    marketDetails: new MarketDetails({
      terminals: () => deps.uex.terminals(), prices: () => deps.uex.prices(),
      check: token => UexMarket.check(token),
      save: token => saveUexToken(deps.store, deps.sharedDir, token),
      forget: () => deps.uex.forget(),
    }),
  };
}

export interface EconomyCapabilities { economy: Economy; marketDetails: MarketDetails }
export function economyOperations({ economy, marketDetails }: EconomyCapabilities) {
  return {
    async economy(): Promise<ApplicationResult> { return { status: 200, body: await economy.movements() }; },
    async commodity(id: number): Promise<ApplicationResult> { return { status: 200, body: await marketDetails.commodity(id) }; },
    async marketToken(token: unknown): Promise<ApplicationResult> {
      const result = await marketDetails.saveToken(token);
      if (!('code' in result)) return { status: 200, body: result };
      const error = result.code === 'invalid_token_format'
        ? tx('Pega el token tal cual lo da UEX: solo letras y números.', 'Paste the token exactly as UEX gives it: letters and numbers only.')
        : result.code === 'invalid_token'
          ? tx('UEX no reconoce ese token. Cópialo otra vez de uexcorp.space/api/apps (Bearer Token).', 'UEX does not recognize that token. Copy it again from uexcorp.space/api/apps (Bearer Token).')
          : tx('No se ha podido contactar con UEX. Comprueba la conexión a Internet y vuelve a probar.', 'Could not reach UEX. Check your internet connection and try again.');
      return { status: result.code === 'market_unavailable' ? 502 : 400, body: { ...result, error } };
    },
  };
}
