import { useState } from 'react';
import { useLang } from '../lang.tsx';

export function Diagnostics() {
  const { t } = useLang();
  const [gameLog, setGameLog] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const application = window.commandglassApplication;
  if (!application) return null;
  const save = async () => {
    setBusy(true);
    setMessage('');
    try {
      const result = await application.saveDiagnostics({ gameLog });
      if (result.status !== 200) throw new Error('save failed');
      setMessage((result.body as { canceled?: boolean }).canceled
        ? t('Guardado cancelado', 'Save canceled') : t('Informe guardado', 'Report saved'));
    } catch {
      setMessage(t('No se ha podido guardar el informe de diagnóstico', 'Could not save diagnostic report'));
    } finally { setBusy(false); }
  };
  return <div className="desk-field">
    <label><input type="checkbox" checked={gameLog} disabled={busy} onChange={e => setGameLog(e.target.checked)} /> {t('Incluir Game.log', 'Include Game.log')}</label>
    <button className="chip" disabled={busy} onClick={() => void save()}>
      {busy ? t('Guardando…', 'Saving…') : t('Guardar informe de diagnóstico', 'Save diagnostic report')}
    </button>
    <div className="sub" role="status" style={{ minHeight: '2.5em' }}>{message}</div>
  </div>;
}
