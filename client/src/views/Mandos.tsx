import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { ManufacturerTheme } from '../theme.ts';
import { tr, useLang } from '../lang.tsx';
import { getJson, useLive } from '../live.tsx';
import type { BoundAction, ControlsResponse, SendResult } from '../types.ts';
import './mandos-edge.css';
import { ShipControls } from '../components/ShipControls.tsx';
import { useGameFocus } from '../components/GameFocus.tsx';
import { useNotices } from '../components/Notices.tsx';
import { ControlsCancellation, useControlsCancellation } from '../controls/cancellation.tsx';

interface Btn {
  id: string;
  tone?: 'accent' | 'green' | 'red' | 'amber' | 'violet';
  big?: boolean;
  danger?: boolean;
  wide?: boolean;
}

const ARM_MS = 1500;

/** Preserve official labels while removing input-mode suffixes. Shared by Ship utilities. */
export function cleanLabel(label: string): string {
  return label
    .replace(/\s*\((?:alternar|mantener|pulsar|toggle|hold|tap|press|short press|long press|pulsación corta|pulsación larga)\).*$/i, '')
    .trim();
}

interface Ctx {
  byId: Map<string, BoundAction>;
  notify: (kind: 'warn' | 'err' | 'ok', text: string) => void;
}
const MandosCtx = createContext<Ctx>({ byId: new Map(), notify: () => {} });
const useMandos = () => useContext(MandosCtx);

type Avail = 'ok' | 'none' | 'mouse' | 'missing';
function availability(a: BoundAction | undefined): Avail {
  if (!a) return 'missing';
  if (!a.keys) return 'none';
  if (!a.sendable) return 'mouse';
  return 'ok';
}

// Keep ordering across unmount/remount and duplicate controls for the same action.
const sends = new Map<string, Promise<SendResult>>();
const SEND_TIMEOUT_MS = 8_000;
function send(id: string, phase: 'tap' | 'down' | 'up', confirm = false): Promise<SendResult> {
  const previous = sends.get(id);
  const next = previous ? previous.then(() => deliver(id, phase, confirm)) : deliver(id, phase, confirm);
  sends.set(id, next);
  void next.then(() => { if (sends.get(id) === next) sends.delete(id); });
  return next;
}

async function deliver(id: string, phase: 'tap' | 'down' | 'up', confirm: boolean): Promise<SendResult> {
  const controller = new AbortController();
  // Covers headers AND body. An ambiguous down must still let the queued up
  // reach the server, whose hold registry serializes release after execution.
  const timer = window.setTimeout(() => controller.abort(), SEND_TIMEOUT_MS);
  try {
    const res = await fetch('/api/controls/send', {
      signal: controller.signal,
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, phase, confirm }),
    });
    return (await res.json()) as SendResult;
  } catch {
    return { ok: false, reason: 'error', message: tr('Sin conexión con el PC. Comprueba que CommandGlass sigue abierto.', 'No connection to the PC. Make sure CommandGlass is still running.') };
  } finally {
    window.clearTimeout(timer);
  }
}

/** Controls always opens Ship; normalize and persist all retired mode preferences. */
export function Mandos({ navigation }: { theme: ManufacturerTheme; navigation?: ReactNode }) {
  const { snapshot } = useLive();
  const { lang, t } = useLang();
  const [data, setData] = useState<ControlsResponse | null>(null);
  const pushNotice = useNotices();
  const focus = useGameFocus();

  useEffect(() => {
    try { localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'nave' })); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    getJson<ControlsResponse>('/api/controls').then(setData).catch(() =>
      setData({ available: false, error: tr('No se ha podido cargar la lista de controles.', "Couldn't load the list of controls."), catalog: null }),
    );
  }, [lang]);

  const byId = useMemo(() => {
    const m = new Map<string, BoundAction>();
    for (const map of data?.catalog?.maps ?? []) for (const a of map.actions) m.set(a.id, a);
    return m;
  }, [data]);
  // Deliberately the log ship, NOT the active telemetry vehicle.
  const releaseContext = JSON.stringify([snapshot?.state?.sessionKey, snapshot?.state?.ship?.name, focus.focused, focus.available]);
  const ctx: Ctx = useMemo(() => ({
    byId,
    notify: (kind, text) => {
      pushNotice({ id: crypto.randomUUID(), level: kind === 'err' ? 'danger' : kind === 'warn' ? 'warn' : 'good',
        content: () => <><div className="toast-head">{t('Mandos', 'Controls')}</div><div>{text}</div></> });
    },
  }), [byId, pushNotice, t]);
  const catalogueStatus = !data
    ? <div className="mx-error" role="status">{t('Cargando controles…', 'Loading controls…')}</div>
    : data.error ? <div className="mx-error" role="alert">{data.error}</div> : null;

  return (
    <ControlsCancellation context={releaseContext}>
      <MandosCtx.Provider value={ctx}>
        <div className="mx mfd-active" data-mode="nave">
          <div className="mx-body"><ShipControls status={catalogueStatus} action={Pad} /></div>
          {navigation}
        </div>
      </MandosCtx.Provider>
    </ControlsCancellation>
  );
}

/** Tap delivery, continuous holds and guarded 1.5-second confirmation. */
export function Pad({ btn, className = '', children, style, label: labelOverride, fallbackLabel }: { btn: Btn; className?: string; children?: ReactNode; style?: CSSProperties; label?: string; fallbackLabel?: string }) {
  const { byId, notify } = useMandos();
  const { t } = useLang();
  const [phase, setPhase] = useState<'idle' | 'busy' | 'ok' | 'err' | 'holding' | 'arming'>('idle');
  const timer = useRef<number | undefined>(undefined);
  const held = useRef(false);
  const arming = useRef(false);
  const generation = useRef(0);
  useControlsCancellation(() => {
    generation.current++;
    setPhase('idle');
    window.clearTimeout(timer.current);
    arming.current = false;
    if (held.current) {
      held.current = false;
      void send(btn.id, 'up');
    }
  }, btn.id);

  if (!btn.id) return <span className="mx-gap" aria-hidden />;
  const action = byId.get(btn.id);
  const avail = availability(action);
  const continuous = avail === 'ok' && !btn.danger && action?.mode === 'hold';
  const label = labelOverride ?? (action ? cleanLabel(action.label) : fallbackLabel ?? btn.id.split('.').pop() ?? btn.id);
  const settle = (r: SendResult, started: number) => {
    if (started !== generation.current) return;
    if (r.ok) {
      setPhase('ok');
      if (labelOverride || fallbackLabel) notify('ok', `${label}: ${t('Entrada enviada · pendiente de observar el resultado', 'Input sent · result not yet observed')}`);
      timer.current = window.setTimeout(() => setPhase('idle'), 500);
    } else {
      setPhase('err');
      notify('err', `${label}: ${r.message}`);
      timer.current = window.setTimeout(() => setPhase('idle'), 1500);
    }
  };
  const explain = () => {
    if (avail === 'none') notify('warn', t(`${label}: sin tecla en tu perfil. Asígnale una en Opciones › Controles del juego y funcionará desde aquí.`, `${label}: no key in your profile. Bind one in the game under Options › Keybindings and it will work from here.`));
    else if (avail === 'mouse') notify('warn', t(`${label} va con el ratón en tu perfil. Asígnale una tecla de teclado para usarlo desde aquí.`, `${label} is on the mouse in your profile. Bind a keyboard key to use it from here.`));
    else notify('warn', t('Esta acción no existe en esta versión del juego.', "This action doesn't exist in this version of the game."));
  };
  const onClick = async () => {
    if (avail !== 'ok') return explain();
    if (continuous || btn.danger || phase === 'busy') return;
    window.clearTimeout(timer.current);
    setPhase('busy');
    const started = generation.current;
    settle(await send(btn.id, 'tap'), started);
  };
  const onDown = () => {
    if (avail !== 'ok' || held.current || arming.current) return;
    window.clearTimeout(timer.current);
    const started = generation.current;
    if (btn.danger) {
      arming.current = true;
      setPhase('arming');
      timer.current = window.setTimeout(async () => {
        arming.current = false;
        setPhase('busy');
        settle(await send(btn.id, 'tap', true), started);
      }, ARM_MS);
    } else if (continuous) {
      held.current = true;
      setPhase('holding');
      void send(btn.id, 'down').then((r) => !r.ok && settle(r, started));
    }
  };
  const onUp = () => {
    if (arming.current) {
      generation.current++;
      arming.current = false;
      window.clearTimeout(timer.current);
      setPhase('idle');
      notify('warn', t('Has soltado antes de tiempo: no se ha enviado nada.', 'Released too early: nothing was sent.'));
    } else if (held.current) {
      generation.current++;
      held.current = false;
      setPhase('idle');
      void send(btn.id, 'up');
    }
  };
  let badge: string | null = null;
  if (avail === 'none') badge = t('Sin tecla', 'Unbound');
  else if (avail === 'mouse') badge = t('Solo ratón', 'Mouse only');
  else if (avail === 'missing') badge = t('No disponible', 'Unavailable');
  else if (btn.danger) badge = t('Mantén 1,5 s', 'Hold 1.5 s');
  else if (continuous) badge = t('Mientras pulses', 'While held');
  const classes = ['mpad', className, btn.tone ? `toned t-${btn.tone}` : '', btn.danger ? 'toned t-red danger' : '', btn.big ? 'big' : '', btn.wide ? 'wide' : '',
    avail !== 'ok' ? 'off' : '', phase].filter(Boolean).join(' ');
  return (
    <button type="button"
      aria-disabled={((labelOverride || fallbackLabel) && avail !== 'ok') || undefined}
      className={classes}
      style={{ ...style, ...(action ? { ['--hold' as string]: `${Math.max(action.plan.holdMs, 300)}ms` } : {}) }}
      onClick={onClick} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp} onPointerCancel={onUp} onBlur={onUp}
      onKeyDown={e => {
        if ((e.key === ' ' || e.key === 'Enter') && (continuous || btn.danger)) {
          e.preventDefault();
          if (!e.repeat) onDown();
        } else if (e.key === 'Escape') onUp();
      }}
      onKeyUp={e => {
        if ((e.key === ' ' || e.key === 'Enter') && (continuous || btn.danger)) {
          e.preventDefault();
          onUp();
        }
      }}
      onContextMenu={(e) => e.preventDefault()} title={action?.description ?? undefined}
      aria-label={badge ? `${label}, ${badge}` : label}>
      <span className="mpad-fill" aria-hidden />
      {children ?? <span className="mpad-label">{label}</span>}
      {badge && <span className="mpad-badge">{badge}</span>}
    </button>
  );
}
