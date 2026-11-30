import type { Controls, ControlRequest, Delivery } from '../../../modules/controls/index.ts';
import { tx } from '../i18n.ts';
import { runAsAdminMarked } from '../game/keysender.ts';

export async function sendControl(controls: Controls, request: ControlRequest) {
  const result = await controls.send(request);
  if (result.delivery) {
    if (result.action) logKeyResult(result.action, result.delivery);
    return { status: 200, body: result.delivery };
  }
  const messages = {
    missing: tx('Esa acción no existe en tus controles.', 'That action does not exist in your controls.'),
    unbound: tx('Esta acción no tiene tecla asignada. Asígnale una en Opciones → Controles del juego.', 'This action has no key bound. Bind one in the game under Options → Keybindings.'),
    'not-keyboard': tx('Esta acción usa el ratón o un eje: la botonera solo puede enviar teclado.', 'This action uses the mouse or an axis: the button pad can only send keyboard input.'),
    confirm: tx('Confirma la acción antes de enviarla.', 'Confirm the action before sending it.'),
  };
  const { problem } = result;
  return {
    status: problem === 'missing' ? 404 : problem === 'confirm' ? 409 : 200,
    body: { ok: false, reason: problem === 'confirm' ? 'confirm' : 'unbound', message: messages[problem] },
  };
}

/**
 * Rastro de Mandos en commandglass.log (va en el informe de diagnóstico): la primera tecla que llega al juego
 * y cada fallo con su motivo y el programa que estaba delante. Un mismo fallo repetido solo se apunta cada 30 s.
 */
const keyLog = { okLogged: false, last: '', at: 0 };
function logKeyResult(action: string, r: Delivery): void {
  if (r.ok) {
    if (!keyLog.okLogged) console.log(`[mandos] primera tecla enviada al juego (${action})${adminNote()}`);
    keyLog.okLogged = true;
    return;
  }
  const why = `${r.reason}${r.foreground !== undefined ? ` · delante: ${r.foreground || '(nada)'}` : ''}`;
  const now = Date.now();
  if (why === keyLog.last && now - keyLog.at < 30_000) return;
  keyLog.last = why;
  keyLog.at = now;
  console.warn(`[mandos] ${action}: ${why}${adminNote()}`);
}
const adminNote = () => (runAsAdminMarked() ? ' · el RSI Launcher o el juego están marcados «Ejecutar como administrador»' : '');
