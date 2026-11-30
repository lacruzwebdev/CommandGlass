import type { SendPlan } from '../modules/controls/index.ts';

/** Worker-to-supervisor only; never exposed on the renderer bridge. */
export type KeyboardCommand =
  | { method: 'foreground' }
  | { method: 'down'; id: string; keys: string[] }
  | { method: 'up'; id: string }
  | { method: 'tap'; keys: string[]; plan: SendPlan };
