import { HeadedCard } from './HeadedCard.tsx';
import { Wallet } from 'lucide-react';
import { useBalance } from '../balance.tsx';
import { n } from '../format.ts';
import { useLang } from '../lang.tsx';
import { BlockHeader } from './BlockHeader.tsx';

export function BalancePanel() {
  const balance = useBalance();
  const { t, lang } = useLang();
  return (
    <HeadedCard className="balance-panel" aria-label="Balance" header={
      <BlockHeader icon={Wallet}>Balance</BlockHeader>
    }>
      <div className="big wallet-big">
        {balance.amount === null ? t('No disponible', 'Not available') : <>{n(balance.amount)} <small>aUEC</small></>}
      </div>
      <div className="sub">
        <span className={`badge ${balance.status === 'fresh' ? 'green' : 'amber'}`}>
          {balance.status === 'fresh' ? t('Actualizado', 'Up to date') : balance.status === 'stale' ? t('Desactualizado', 'Out of date') : t('No disponible', 'Not available')}
        </span>
        {balance.receivedAt && <> · {t('Última lectura: ', 'Last reading: ')}
          <time dateTime={balance.receivedAt}>{new Date(balance.receivedAt).toLocaleString(lang)}</time>
        </>}
      </div>
      <p className="faint kind-note">
        {t('Último saldo comunicado por el juego. Sin una lectura actualizada no se puede usar «Con mi cartera».', 'Last balance reported by the game. “Within my wallet” requires an up-to-date reading.')}
      </p>
    </HeadedCard>
  );
}
