import { Coins, Pickaxe, Receipt, ShoppingBag, Store } from 'lucide-react';
import { BlockHeader } from '../components/BlockHeader.tsx';
import { useEffect, useState } from 'react';
import { hhmm, n, shortDay } from '../format.ts';
import { useLang } from '../lang.tsx';
import { getJson, useLive } from '../live.tsx';
import { Mercado } from '../components/Mercado.tsx';
import './trade-edge.css';
import { BalancePanel } from '../components/BalancePanel.tsx';
import type { Balance } from '../../../shared/balance.ts';

/**
 * Comercio: Balance del juego, mercado e historial económico independiente.
 */

interface EconomyResponse {
  balance: Balance;
  totals: { spent: number; rewards: number; purchases: number };
  byKind: { key: string; spent: number; count: number }[];
  byShop: { key: string; spent: number; count: number }[];
  recent: { ts: string; item: string; name: string; quantity: number; price: number; shopName: string; kind: string }[];
  rewards: { ts: string; amount: number }[];
}

export function Comercio() {
  const { t } = useLang();
  const { liveEvents } = useLive();
  const [data, setData] = useState<EconomyResponse | null>(null);
  const [failed, setFailed] = useState(false);

  const [refinery, setRefinery] = useState<{ ts: string; station: string; orders: number }[]>([]);
  const load = () => {
    setFailed(false);
    getJson<EconomyResponse>('/api/economy').then(setData).catch(() => setFailed(true));
    getJson<{ refinery: { ts: string; station: string; orders: number }[] }>('/api/combat').then((c) => setRefinery(c.refinery)).catch(() => {});
  };
  const lastEconomy = liveEvents.find((e) => e.category === 'economy')?.id ?? 0;
  useEffect(() => {
    load();
  }, [lastEconomy]);

  const failure = <div className="panel">
    <div className="empty" role="alert">{t('No se pudo cargar el comercio.', 'Could not load trade.')}</div>
    <button className="chip" onClick={load}>{t('Reintentar', 'Retry')}</button>
  </div>;
  if (!data) return <div className="stack trade-view"><BalancePanel />{failed ? failure : <div className="panel"><div className="empty" role="status">{t('Cargando comercio…', 'Loading trade…')}</div></div>}</div>;
  const maxKind = Math.max(1, ...data.byKind.map((k) => k.spent));

  return (
    <div className="stack trade-view">
      {failed && failure}
      <div className="trade-market-slot"><Mercado /></div>
      <section className="stack trade-economy" tabIndex={0} aria-label={t('Economía personal', 'Personal economy')}>
      <div className="grid g2">
        <BalancePanel />

        <section className="panel headed-panel" aria-label={t('Totales', 'Totals')}>
          <BlockHeader icon={Coins}>{t('Desde que hay registro', 'Since logging began')}</BlockHeader>
          <div className="panel-body">
          <div className="stat-grid">
            <div className="stat bad"><div className="v">{n(data.totals.spent)}</div><div className="k">{t('aUEC gastados', 'aUEC spent')}</div></div>
            <div className="stat good"><div className="v">{n(data.totals.rewards)}</div><div className="k">{t('aUEC en recompensas', 'aUEC in rewards')}</div></div>
            <div className="stat">
              <div className="v">{n(data.totals.purchases)}</div>
              <div className="k">{t('compras', data.totals.purchases === 1 ? 'purchase' : 'purchases')}</div>
            </div>
          </div>
          <h3 className="brief-h"><ShoppingBag size={14} aria-hidden /> {t('En qué gastas', 'What you spend on')}</h3>
          {data.byKind.map((k) => (
            <div key={k.key} className="kind-row static">
              <span className="kind-name">{k.key}</span>
              <span className="kind-bar" aria-hidden><span className="bad" style={{ width: `${(100 * k.spent) / maxKind}%` }} /></span>
              <span className="kind-num">{n(k.spent)}</span>
            </div>
          ))}
          </div>
        </section>
      </div>

      <div className="grid g2">
        <section className="panel headed-panel" aria-label={t('Últimas compras', 'Recent purchases')}>
          <BlockHeader icon={Receipt}>{t('Últimas compras', 'Recent Purchases')}</BlockHeader>
          <div className="panel-body">
          {data.recent.length === 0 && <div className="empty">{t('Aún no hay compras registradas.', 'No purchases logged yet.')}</div>}
          {data.recent.slice(0, 30).map((p, i) => (
            <div key={i} className="kv">
              <span>
                {p.name}{p.quantity > 1 ? ` ×${p.quantity}` : ''}
                <span className="faint"> · {p.shopName}</span>
              </span>
              <span className="faint">{n(p.price)} aUEC · {shortDay(p.ts)} {hhmm(p.ts)}</span>
            </div>
          ))}
          </div>
        </section>

        <div className="stack">
          <section className="panel headed-panel" aria-label={t('Tiendas', 'Shops')}>
            <BlockHeader icon={Store}>{t('Dónde más compras', 'Where you shop most')}</BlockHeader>
            <div className="panel-body">
            {data.byShop.map((s) => (
              <div key={s.key} className="kv">
                <span>{s.key}</span>
                <span className="faint">
                  {t(`${s.count} compras`, `${n(s.count)} ${s.count === 1 ? 'purchase' : 'purchases'}`)} · {n(s.spent)} aUEC
                </span>
              </div>
            ))}
            </div>
          </section>
          <section className="panel headed-panel" aria-label={t('Refinería', 'Refinery')}>
            <BlockHeader icon={Pickaxe}>{t('Refinería', 'Refinery')}</BlockHeader>
            <div className="panel-body">
            {refinery.length === 0 ? (
              <div className="empty">
                {t(
                  'Ninguna orden de refinería terminada todavía. Te avisaré cuando una esté lista.',
                  "No refinery jobs finished yet. I'll let you know when one is ready.",
                )}
              </div>
            ) : (
              refinery.slice(0, 10).map((r, i) => (
                <div key={i} className="kv">
                  <span>{r.station}{r.orders > 1 ? ` · ${t(`${r.orders} órdenes`, `${r.orders} jobs`)}` : ''}</span>
                  <span className="faint">{shortDay(r.ts)} {hhmm(r.ts)}</span>
                </div>
              ))
            )}
            <p className="faint kind-note">
              {t(
                'El juego solo apunta cuándo termina una orden, no cuándo la empiezas: por eso no hay cuenta atrás.',
                "The game only logs when a job finishes, not when you start it, so there's no countdown.",
              )}
            </p>
            </div>
          </section>
          <section className="panel headed-panel" aria-label={t('Recompensas', 'Rewards')}>
            <BlockHeader icon={Coins}>{t('Últimas recompensas', 'Recent Rewards')}</BlockHeader>
            <div className="panel-body">
            {data.rewards.length === 0 && <div className="empty">{t('Sin recompensas en aUEC registradas.', 'No aUEC rewards logged.')}</div>}
            {data.rewards.slice(0, 12).map((r, i) => (
              <div key={i} className="kv">
                <span className="desk-ok">+{n(r.amount)} aUEC</span>
                <span className="faint">{shortDay(r.ts)} {hhmm(r.ts)}</span>
              </div>
            ))}
            </div>
          </section>
        </div>
      </div>
      </section>
    </div>
  );
}
