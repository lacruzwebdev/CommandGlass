import { tx } from '../i18n.ts';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs';
import { join } from 'node:path';
import type { UexTerminal, UexCommodity, UexPrice, UexVehicle } from '../../../modules/trade/index.ts';
export type { UexTerminal, UexCommodity, UexPrice, UexVehicle, Route } from '../../../modules/trade/index.ts';
export { normName, terminalsAt, vehicleByName, bestRoutes } from '../../../modules/trade/index.ts';

/**
 * Mercado de UEX (uexcorp.space, API 2.0): precios de mercancías por terminal, que reportan los propios jugadores.
 * Cada usuario pone su token (el «Bearer Token» de uexcorp.space/api/apps, gratis) y se guarda solo en su PC;
 * nunca se devuelve a la interfaz ni se escribe en el registro.
 * Terminales, mercancías y naves se guardan un día en data/game/uex/; los precios, 20 minutos.
 * Límite de la API: 120 peticiones por minuto. CommandGlass hace como mucho cuatro cada 20 minutos.
 */

/**
 * La API de UEX responde en dos dominios. Si uno no contesta se prueba el otro, y se sigue con el que funcionó:
 * en España las operadoras bloquean a ratos rangos de IP de Cloudflare (durante el fútbol) y api.uexcorp.uk
 * se quedaba sin respuesta mientras api.uexcorp.space seguía funcionando.
 */
const HOSTS = ['https://api.uexcorp.uk/2.0/', 'https://api.uexcorp.space/2.0/'];
let preferred = 0;

/** Pide un recurso a UEX probando sus dominios. Solo cambia de dominio si no hay respuesta; un 401 o un 500 valen. */
export async function uexFetch(resource: string, headers: Record<string, string>, timeoutMs: number, fetchImpl: typeof fetch = fetch): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < HOSTS.length; i++) {
    const idx = (preferred + i) % HOSTS.length;
    try {
      const res = await fetchImpl(HOSTS[idx] + resource, { headers, signal: AbortSignal.timeout(timeoutMs) });
      if (idx !== preferred) console.log(`[uex] ${new URL(HOSTS[preferred]!).host} no responde; se usa ${new URL(HOSTS[idx]!).host}`);
      preferred = idx;
      return res;
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr;
}

const DAY = 24 * 3600_000;
const PRICES_MAX_AGE = 20 * 60_000;

interface Cached<T> {
  fetchedAt: string;
  data: T[];
}

export class UexMarket {
  private dir: string;
  private getToken: () => string | null;
  private cache = new Map<string, Cached<unknown>>();
  private pending = new Map<string, Promise<unknown[]>>();
  private generation = 0;
  private fetchImpl: typeof fetch;
  lastError: string | null = null;

  constructor(dataDir: string, getToken: () => string | null, fetchImpl: typeof fetch = fetch) {
    this.dir = join(dataDir, 'game', 'uex');
    mkdirSync(this.dir, { recursive: true });
    this.getToken = getToken;
    this.fetchImpl = fetchImpl;
  }

  get configured() {
    return Boolean(this.getToken());
  }

  fetchedAt(resource: string): string | null {
    return this.cache.get(resource)?.fetchedAt ?? this.readFile(resource)?.fetchedAt ?? null;
  }

  private file(resource: string) {
    return join(this.dir, `${resource.replace(/[^a-z0-9]+/gi, '_')}.json`);
  }

  private readFile(resource: string): Cached<unknown> | null {
    const f = this.file(resource);
    if (!existsSync(f)) return null;
    try {
      return JSON.parse(readFileSync(f, 'utf8')) as Cached<unknown>;
    } catch {
      return null;
    }
  }

  /** Comprueba un token nuevo antes de guardarlo. No lo guarda ni lo escribe en ningún sitio. */
  static async check(token: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
    const res = await uexFetch('game_versions', { authorization: `Bearer ${token}`, accept: 'application/json', 'user-agent': 'CommandGlass' }, 10_000, fetchImpl);
    if (res.status === 401 || res.status === 403) return false;
    const j = (await res.json().catch(() => null)) as { status?: string } | null;
    return res.ok && j?.status === 'ok';
  }

  /** Devuelve la copia guardada y la renueva si ha caducado. Sin red, se queda con la copia que hubiera. */
  async get<T>(resource: string, maxAge: number): Promise<T[]> {
    const generation = this.generation;
    let c = this.cache.get(resource) ?? this.readFile(resource);
    if (c) this.cache.set(resource, c);
    if (c && Date.now() - Date.parse(c.fetchedAt) < maxAge) return c.data as T[];
    const token = this.getToken();
    if (!token) return (c?.data as T[]) ?? [];
    let p = this.pending.get(resource);
    if (!p) {
      p = (async () => {
        const res = await uexFetch(resource, { authorization: `Bearer ${token}`, accept: 'application/json', 'user-agent': 'CommandGlass (herramienta de fans de Star Citizen)' }, 30_000, this.fetchImpl);
        if (res.status === 401 || res.status === 403) throw new Error(tx('UEX no acepta el token: revísalo en uexcorp.space/api/apps (Bearer Token)', 'UEX rejects the token: check it at uexcorp.space/api/apps (Bearer Token)'));
        if (res.status === 429) throw new Error(tx('UEX pide esperar un poco (demasiadas consultas)', 'UEX asks you to wait a bit (too many requests)'));
        if (!res.ok) throw new Error(tx(`UEX respondió ${res.status}`, `UEX responded ${res.status}`));
        const j = (await res.json()) as { status?: string; data?: unknown[] };
        if (j.status !== 'ok' || !Array.isArray(j.data)) throw new Error(tx('UEX no ha devuelto datos', 'UEX returned no data'));
        if (generation !== this.generation) return this.get<T>(resource, maxAge);
        const fresh: Cached<unknown> = { fetchedAt: new Date().toISOString(), data: j.data };
        this.cache.set(resource, fresh);
        writeFileSync(this.file(resource), JSON.stringify(fresh));
        this.lastError = null;
        return j.data;
      })().finally(() => { if (generation === this.generation) this.pending.delete(resource); });
      this.pending.set(resource, p);
    }
    try {
      return (await p) as T[];
    } catch (err) {
      if (generation !== this.generation) return this.get<T>(resource, maxAge);
      this.lastError = (err as Error).message;
      console.warn(`[uex] ${resource}: ${this.lastError}`);
      if (c) {
        // Se reintenta dentro de cinco minutos, no en cada consulta.
        const retry = { ...c, fetchedAt: new Date(Date.now() - maxAge + 5 * 60_000).toISOString() };
        this.cache.set(resource, retry);
      }
      return (c?.data as T[]) ?? [];
    }
  }

  terminals = () => this.get<UexTerminal>('terminals?type=commodity', DAY);
  commodities = () => this.get<UexCommodity>('commodities', DAY);
  vehicles = () => this.get<UexVehicle>('vehicles', DAY);
  prices = () => this.get<UexPrice>('commodities_prices_all', PRICES_MAX_AGE);

  /** Borra lo descargado con el token anterior para que no se mezcle. */
  forget() {
    this.generation++;
    this.cache.clear();
    this.pending.clear();
    for (const file of readdirSync(this.dir)) if (file.endsWith('.json')) unlinkSync(join(this.dir, file));
    this.lastError = null;
  }
}
