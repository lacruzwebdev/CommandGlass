/** Native Windows services shared by the isolated worker and window supervisor. */
export { KeySender, runAsAdminMarked, hasAdminMark, type SendResult } from './keysender.ts';
export { keyLabel, parseCombo, scanKey } from './keys.ts';
export { isGameDir, locateGameDir, normalizeGameDir, gameDirsFromLauncherLog } from './locate.ts';
export { setLang } from '../i18n.ts';
