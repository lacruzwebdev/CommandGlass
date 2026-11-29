import { FileCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { n } from '../format.ts';
import { useLang } from '../lang.tsx';
import { useLive } from '../live.tsx';
import type { ActiveMission } from '../types.ts';
import { useNotices } from './Notices.tsx';

/** Lo que da un contrato: reputación por facción, recompensa y si es ilegal (datos de la wiki). */
export function ContractGains({ intel }: { intel: ActiveMission['intel'] }) {
  const { t } = useLang();
  if (!intel) return null;
  const reward = intel.rewardMin ? `${n(intel.rewardMin)}${intel.rewardMax && intel.rewardMax > intel.rewardMin ? `–${n(intel.rewardMax)}` : ''} aUEC` : null;
  if (!intel.reputation.length && !reward && !intel.illegal && !intel.blueprints && !intel.cooldown) return null;
  return (
    <div className="gains">
      {intel.reputation.map((r) => (
        <span key={`${r.faction}-${r.scope}`} className="badge green">+{n(r.amount)} rep · {r.faction}</span>
      ))}
      {reward && <span className="badge">{reward}</span>}
      {intel.blueprints && <span className="badge violet">{t('Puede dar blueprints', 'May award blueprints')}</span>}
      {intel.waves ? (
        <span className="badge amber">
          {intel.waves} {intel.waves === 1 ? t('oleada', 'wave') : t('oleadas', 'waves')}
        </span>
      ) : null}
      {intel.cooldown && <span className="badge muted">Cooldown {intel.cooldown}</span>}
      {intel.illegal && <span className="badge red">{t('Ilegal', 'Illegal')}</span>}
    </div>
  );
}

/**
 * Aviso emergente al aceptar un contrato en directo: qué es y cuánta reputación da.
 * Se basa en los contratos activos del estado, así que también salta si el contrato llega antes que su ficha.
 */
export function ContractToast() {
  const { snapshot } = useLive();
  const missions = snapshot?.state?.missions ?? [];
  const known = useRef<Set<string> | null>(null);
  const push = useNotices();

  useEffect(() => {
    const ids = new Set(missions.map((m) => m.id));
    // La primera vez solo se apunta lo que ya había: no se avisa de contratos antiguos al abrir la app.
    if (known.current === null) {
      if (snapshot) known.current = ids;
      return;
    }
    const fresh = missions.filter((m) => !known.current!.has(m.id));
    for (const mission of fresh) {
      known.current.add(mission.id);
      push({ id: `contract-${mission.id}`, level: 'info', duration: 14000,
        content: dismiss => <ContractNotice mission={mission} dismiss={dismiss} /> });
    }
  }, [missions, snapshot, push]);
  return null;
}

function ContractNotice({ mission, dismiss }: { mission: ActiveMission; dismiss: () => void }) {
  const { snapshot } = useLive();
  const { t } = useLang();
  const current = snapshot?.state?.missions.find(m => m.id === mission.id) ?? mission;

  if (!current) return null;
  return (
    <>
      <div className="toast-head">
        <FileCheck size={16} aria-hidden /> {t('Contrato aceptado', 'Contract accepted')}
      </div>
      <div className="toast-title">{current.title}</div>
      {current.intel ? (
        <>
          {(current.intel.giver || current.intel.rankRequired) && (
            <div className="faint toast-sub">
              {[current.intel.giver, current.intel.rankRequired && t(`rango ${current.intel.rankRequired}`, `rank ${current.intel.rankRequired}`)]
                .filter(Boolean)
                .join(' · ')}
            </div>
          )}
          <ContractGains intel={current.intel} />
        </>
      ) : (
        <div className="faint toast-sub">
          {t(
            'Sin datos de reputación para este contrato (puede ser de un evento).',
            'No reputation data for this contract (it may be from an event).',
          )}
        </div>
      )}
      <a className="chip toast-link" href="#contratos" onClick={dismiss}>{t('Ver briefing', 'View briefing')}</a>
    </>
  );
}
