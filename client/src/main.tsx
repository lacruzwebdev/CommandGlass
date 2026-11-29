import '@fontsource/rajdhani/400.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/saira-semi-condensed/400.css';
import '@fontsource/saira-semi-condensed/500.css';
import '@fontsource/saira-semi-condensed/600.css';
import './styles.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import { ContractToast } from './components/ContractGains.tsx';
import { AlertCenter, AlertSoundProvider } from './components/AlertCenter.tsx';
import { LangProvider } from './lang.tsx';
import { LiveProvider } from './live.tsx';
import { startClientLog } from './clientLog.ts';
import { GameFocusProvider } from './components/GameFocus.tsx';
import { NoticeProvider } from './components/Notices.tsx';

// Navegador, pantalla y errores de la interfaz al registro del PC (para el informe de diagnóstico).
startClientLog('panel local');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* El idioma va por fuera: al cambiarlo se reabre la conexión en directo y llegan los textos del servidor ya traducidos. */}
    <LangProvider>
      <LiveProvider>
        <AlertSoundProvider>
          <NoticeProvider>
          <GameFocusProvider><App /></GameFocusProvider>
          <ContractToast />
          <AlertCenter />
          </NoticeProvider>
        </AlertSoundProvider>
      </LiveProvider>
    </LangProvider>
  </StrictMode>,
);
