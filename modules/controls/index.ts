export type ControlLanguage = 'en' | 'es';
export interface SendPlan {
  /** Cuánto mantener pulsada la tecla en un toque (ms). */
  holdMs: number;
  /** Pulsaciones seguidas (2 = doble toque). */
  taps: number;
  /** La acción responde a mantener pulsado: el botón puede funcionar como "mientras lo tocas". */
  momentary: boolean;
}

export interface BoundAction {
  id: string;
  map: string;
  name: string;
  label: string;
  description: string | null;
  keys: string[] | null;
  keyLabels: string[];
  /** Se puede enviar desde la botonera (solo teclado; ratón y ejes no). */
  sendable: boolean;
  mode: string;
  plan: SendPlan;
  /** La has cambiado tú en el juego. */
  custom: boolean;
}

export interface BindingMap {
  name: string;
  label: string;
  category: string;
  actions: BoundAction[];
}

export interface Catalog {
  maps: BindingMap[];
  extractedAt: string;
  userProfile: string | null;
  userProfileChangedAt: string | null;
}

export interface Bindings {
  get(language: ControlLanguage): Catalog;
  find(id: string): BoundAction | null;
}
export interface Keyboard {
  readonly available: boolean;
  foreground(): Promise<string | null>;
  up(id: string): Promise<Delivery>;
  down(id: string, keys: string[]): Promise<Delivery>;
  tap(keys: string[], plan: SendPlan): Promise<Delivery>;
}
export type Delivery = { ok: true } | { ok: false; reason: string; message: string; foreground?: string };
export interface ControlRequest { id: string; phase: 'tap' | 'down' | 'up'; confirm?: boolean }
const guarded = new Set(['v_self_destruct', 'v_eject', 'force_respawn', 'v_emergency_exit']);

export class Controls {
  private bindings: Bindings;
  private keys: Keyboard;
  private language: () => ControlLanguage;
  constructor(bindings: Bindings, keys: Keyboard, language: () => ControlLanguage) {
    this.bindings = bindings;
    this.keys = keys;
    this.language = language;
  }

  catalog() {
    try {
      const lang = this.language();
      return { available: this.keys.available, lang, catalog: this.bindings.get(lang) };
    } catch (error) {
      return { available: false, error: (error as Error).message, catalog: null };
    }
  }

  async focus() {
    const foreground = await this.keys.foreground();
    return { foreground, focused: foreground === null ? null : foreground === 'StarCitizen', available: this.keys.available };
  }

  async send({ id, phase, confirm }: ControlRequest) {
    // A release uses the keys registered at down, regardless of today's catalogue or focus.
    if (phase === 'up') return { delivery: await this.keys.up(id) };
    const action = this.bindings.find(id);
    if (!action) return { problem: 'missing' } as const;
    if (!action.keys) return { problem: 'unbound' } as const;
    if (!action.sendable) return { problem: 'not-keyboard' } as const;
    if (guarded.has(action.name) && confirm !== true) return { problem: 'confirm' } as const;
    const delivery = phase === 'down' ? await this.keys.down(id, action.keys) : await this.keys.tap(action.keys, action.plan);
    return { action: action.name, delivery };
  }
}
