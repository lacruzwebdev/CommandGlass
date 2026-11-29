import { APP_VERSION, DATA_DIR } from '../config.ts';
import { addClientReport, buildDiagnostics, type DiagnosticsDeps } from '../diagnostics.ts';
import { validClientReport } from '../../../shared/diagnostics-ipc.ts';

/** Shared application operations for the transitional HTTP and desktop adapters. */
export function desktopOperations(deps: () => DiagnosticsDeps, configured: () => boolean) {
  let hits: number[] = [];
  return {
    info() {
      const { config, tailer } = deps();
      return { version: APP_VERSION, gameDir: config.gameDir, gameDirFound: config.gameDirFound,
        dataDir: DATA_DIR, status: tailer.status(), uexConfigured: configured() };
    },
    report(input: unknown, device = 'Desktop') {
      const now = Date.now();
      hits = hits.filter(t => now - t < 60_000);
      if (hits.length >= 30) return { status: 429, body: { ok: false } };
      hits.push(now);
      if (!validClientReport(input)) return { status: 400, body: { ok: false } };
      const report = { ts: new Date(now).toISOString(), device,
        kind: input.kind === 'error' ? 'error' as const : 'hello' as const,
        message: input.message.slice(0, 600), detail: input.detail?.slice(0, 2000) };
      addClientReport(report);
      const line = `[panel] ${device} · ${report.kind === 'error' ? 'error' : 'conexión'}: ${report.message}`;
      if (report.kind === 'error') console.warn(`${line}${report.detail ? `\n${report.detail}` : ''}`);
      else console.log(line);
      return { status: 200, body: { ok: true } };
    },
    diagnostics(options: { gameLog: boolean }) { return buildDiagnostics(deps(), options); },
  };
}
export type DesktopOperations = ReturnType<typeof desktopOperations>;
