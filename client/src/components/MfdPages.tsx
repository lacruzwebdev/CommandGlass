import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLang } from '../lang.tsx';
import { EnergyPage, type MfdAction } from './Mfd.tsx';
import { MfdConfiguration } from './MfdConfiguration.tsx';
import './mfd-pages.css';

const STORE = 'cg-mfd-page';
function loadPage() {
  try {
    const saved = sessionStorage.getItem(STORE) ?? localStorage.getItem(STORE);
    const page = saved === 'configuration' ? 'configuration' : 'energy';
    sessionStorage.setItem(STORE, page);
    return page;
  }
  catch { return 'energy'; }
}

export function MfdPages({ action, onContextChange }: { action: MfdAction; onContextChange: () => void }) {
  const [page, setPage] = useState(loadPage);
  const { t } = useLang();
  const cycle = () => {
    onContextChange();
    const next = page === 'energy' ? 'configuration' : 'energy';
    setPage(next);
    try { sessionStorage.setItem(STORE, next); } catch { /* storage unavailable */ }
  };
  return (
    <div className="mfd-pages">
      <div className="mfd-page-content" key={page}>
        {page === 'energy' ? <EnergyPage action={action} /> : <MfdConfiguration action={action} onContextChange={onContextChange} />}
      </div>
      <nav className="mfd-page-navigation" aria-label={t('Páginas del MFD', 'MFD pages')}>
        <button type="button" onClick={cycle} aria-label={t('Página anterior del MFD', 'Previous MFD page')}><ChevronLeft aria-hidden /></button>
        <span>{t('Página del MFD', 'MFD page')} · {page === 'energy' ? t('Energía', 'Energy') : t('Configuración', 'Configuration')}</span>
        <button type="button" onClick={cycle} aria-label={t('Página siguiente del MFD', 'Next MFD page')}><ChevronRight aria-hidden /></button>
      </nav>
    </div>
  );
}
