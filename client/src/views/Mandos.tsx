import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { ManufacturerTheme } from '../theme.ts';
import { tr, useLang } from '../lang.tsx';
import { useLive } from '../live.tsx';
import { readControls, send } from '../controls/transport.ts';
import type { BoundAction, ControlsResponse, SendResult } from '../types.ts';
import './mandos-edge.css';
import { ShipControls } from '../components/ShipControls.tsx';
import { useGameFocus } from '../components/GameFocus.tsx';
import { useNotices } from '../components/Notices.tsx';
import { ControlsCancellation, useControlsCancellation } from '../controls/cancellation.tsx';

interface Btn {
  id: string;
  longPressId?: string;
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

/** Controls always opens Ship; normalize and persist all retired mode preferences. */
export function Mandos({ navigation }: { theme: ManufacturerTheme; navigation?: ReactNode }) {
  const { snapshot, connected } = useLive();
  const workerAvailable = connected;
  const { lang, t } = useLang();
  const [data, setData] = useState<ControlsResponse | null>(null);
  const pushNotice = useNotices();
  const focus = useGameFocus();

  useEffect(() => {
    try { localStorage.setItem('cg-mandos', JSON.stringify({ mode: 'nave' })); } catch { /* storage unavailable */ }
  }, []);
  useEffect(() => {
    let current = true;
    if (!workerAvailable) { setData(null); return; }
    readControls('controlCatalog').then(catalog => {
      if (current) setData(catalog);
    }).catch(() => {
      if (current) setData({ available: false, error: tr('No se ha podido cargar la lista de controles.', "Couldn't load the list of controls."), catalog: null });
    });
    return () => { current = false; };
  }, [lang, workerAvailable]);

  const byId = useMemo(() => {
    const m = new Map<string, BoundAction>();
    for (const map of data?.catalog?.maps ?? []) for (const a of map.actions) m.set(a.id, a);
    return m;
  }, [data]);
  // Deliberately the log ship, NOT the active telemetry vehicle.
  const releaseContext = JSON.stringify([snapshot?.state?.sessionKey, snapshot?.state?.ship?.name, focus.focused, focus.available, workerAvailable]);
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
  const skipClick = useRef(false);
  const generation = useRef(0);
  const queued = useRef<AbortController | null>(null);
  const press = (phase: 'down' | 'tap', confirm = false, id = btn.id) => {
    queued.current ??= new AbortController();
    return send(id, phase, confirm, queued.current.signal);
  };
  useControlsCancellation(() => {
    generation.current++;
    queued.current?.abort();
    queued.current = null;
    setPhase('idle');
    window.clearTimeout(timer.current);
    if (arming.current && btn.longPressId) skipClick.current = true;
    arming.current = false;
    if (held.current) {
      held.current = false;
      void send(btn.id, 'up');
    }
  }, btn.id);

  if (!btn.id) return <span className="mx-gap" aria-hidden />;
  const action = byId.get(btn.id);
  const avail = availability(action);
  const longAction = btn.longPressId ? byId.get(btn.longPressId) : undefined;
  const longAvail = availability(longAction);
  const unavailable = avail !== 'ok' && longAvail !== 'ok';
  // Older catalogues can expose only a continuous step, without a limit action.
  const continuous = avail === 'ok' && !btn.danger && !longAction && action?.mode === 'hold';
  const label = labelOverride ?? (action ? cleanLabel(action.label) : fallbackLabel ?? btn.id.split('.').pop() ?? btn.id);
  const settle = (r: SendResult, started: number, actionLabel = label) => {
    if (started !== generation.current) return;
    if (r.ok) {
      setPhase('ok');
      if (labelOverride || fallbackLabel) notify('ok', `${actionLabel}: ${t('Entrada enviada · pendiente de observar el resultado', 'Input sent · result not yet observed')}`);
      timer.current = window.setTimeout(() => setPhase('idle'), 500);
    } else {
      setPhase('err');
      notify('err', `${actionLabel}: ${r.message}`);
      timer.current = window.setTimeout(() => setPhase('idle'), 1500);
    }
  };
  const explain = () => {
    if (avail === 'none') notify('warn', t(`${label}: sin tecla en tu perfil. Asígnale una en Opciones › Controles del juego y funcionará desde aquí.`, `${label}: no key in your profile. Bind one in the game under Options › Keybindings and it will work from here.`));
    else if (avail === 'mouse') notify('warn', t(`${label} va con el ratón en tu perfil. Asígnale una tecla de teclado para usarlo desde aquí.`, `${label} is on the mouse in your profile. Bind a keyboard key to use it from here.`));
    else notify('warn', t('Esta acción no existe en esta versión del juego.', "This action doesn't exist in this version of the game."));
  };
  const onClick = async () => {
    if (skipClick.current) { skipClick.current = false; return; }
    if (avail !== 'ok') return explain();
    if (continuous || btn.danger || phase === 'busy') return;
    window.clearTimeout(timer.current);
    setPhase('busy');
    const started = generation.current;
    settle(await press('tap'), started);
  };
  const onDown = () => {
    if (held.current || arming.current) return;
    skipClick.current = false;
    if (unavailable || (!btn.danger && !continuous && !btn.longPressId)) return;
    window.clearTimeout(timer.current);
    const started = ++generation.current;
    if (btn.longPressId && !continuous) {
      const id = btn.longPressId;
      arming.current = true;
      timer.current = window.setTimeout(async () => {
        arming.current = false;
        skipClick.current = true;
        if (longAvail !== 'ok') {
          notify('warn', t('La acción de pulsación larga no tiene una tecla disponible.', 'No keyboard binding available for the long press.'));
          return;
        }
        setPhase('busy');
        settle(await press('tap', false, id), started, longAction?.label || label);
      }, 500);
    } else if (btn.danger) {
      arming.current = true;
      setPhase('arming');
      timer.current = window.setTimeout(async () => {
        arming.current = false;
        setPhase('busy');
        settle(await press('tap', true), started);
      }, ARM_MS);
    } else if (continuous) {
      held.current = true;
      setPhase('holding');
      void press('down').then((r) => !r.ok && settle(r, started));
    }
  };
  const onUp = () => {
    if (arming.current) {
      generation.current++;
      arming.current = false;
      window.clearTimeout(timer.current);
      setPhase('idle');
      if (btn.danger) notify('warn', t('Has soltado antes de tiempo: no se ha enviado nada.', 'Released too early: nothing was sent.'));
    } else if (held.current) {
      generation.current++;
      held.current = false;
      setPhase('idle');
      void send(btn.id, 'up');
    }
  };
  const cancelGesture = () => {
    if (btn.longPressId && arming.current) skipClick.current = true;
    onUp();
  };
  let badge: string | null = null;
  if (avail !== 'ok' && longAvail === 'ok') badge = t('Mantén 0,5 s', 'Hold 0.5 s');
  else if (avail === 'none') badge = t('Sin tecla', 'Unbound');
  else if (avail === 'mouse') badge = t('Solo ratón', 'Mouse only');
  else if (avail === 'missing') badge = t('No disponible', 'Unavailable');
  else if (btn.danger) badge = t('Mantén 1,5 s', 'Hold 1.5 s');
  else if (continuous) badge = t('Mientras pulses', 'While held');
  const classes = ['mpad', className, btn.tone ? `toned t-${btn.tone}` : '', btn.danger ? 'toned t-red danger' : '', btn.big ? 'big' : '', btn.wide ? 'wide' : '',
    unavailable ? 'off' : '', phase].filter(Boolean).join(' ');
  const handlesPressKey = (key: string) => (key === ' ' || key === 'Enter') && (continuous || btn.danger || btn.longPressId);
  return (
    <button type="button"
      aria-disabled={((labelOverride || fallbackLabel) && unavailable) || undefined}
      className={classes}
      style={{ ...style, ...(action ? { ['--hold' as string]: `${Math.max(action.plan.holdMs, 300)}ms` } : {}) }}
      onClick={onClick} onPointerDown={e => { if (e.button === 0) onDown(); }} onPointerUp={onUp} onPointerLeave={cancelGesture} onPointerCancel={cancelGesture} onBlur={cancelGesture}
      onKeyDown={e => {
        if (handlesPressKey(e.key)) {
          e.preventDefault();
          if (!e.repeat) onDown();
        } else if (e.key === 'Escape') cancelGesture();
      }}
      onKeyUp={e => {
        if (handlesPressKey(e.key)) {
          e.preventDefault();
          const shortPress = btn.longPressId && arming.current;
          onUp();
          if (shortPress) void onClick();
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
