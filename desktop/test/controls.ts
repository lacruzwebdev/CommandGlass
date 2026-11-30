import type { Bindings, BoundAction } from '../../modules/controls/index.ts';
import { KeySender } from '../../server/src/game/keysender.ts';

export function simulatedBindings(): Bindings {
  const action: BoundAction = {
    name: 'v_eject', map: 'seat_general', id: 'seat_general.v_eject', custom: true, keys: ['n'],
    label: 'Eject', description: null, keyLabels: ['N'], sendable: true, mode: 'tap',
    plan: { holdMs: 50, taps: 2, momentary: false },
  };
  const hold = { ...action, map: 'spaceship_power', name: 'v_engineering_assignment_engine_increase',
    id: 'spaceship_power.v_engineering_assignment_engine_increase', mode: 'hold' };
  const actions = [action, hold, { ...action, id: 'seat_general.unbound', keys: null },
    { ...action, id: 'seat_general.mouse', keys: ['mouse1'], sendable: false }];
  return {
    get: () => ({
      extractedAt: '2026-01-01', userProfile: 'pilot', userProfileChangedAt: null,
      maps: [{ name: 'seat_general', label: 'Seat', category: 'Vehicle', actions }],
    }),
    find: id => actions.find(a => a.id === id) ?? null,
  };
}

export function simulatedKeyboard(dir: string) {
  // Run the actual helper protocol/EOF cleanup in a separate process. Replace only Win32 I/O.
  return new KeySender(dir, undefined, `
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Threading;
public static class ScmKeys {
  static string PathFor(string name) { return Path.Combine(@"${dir.replaceAll('"', '""')}", name); }
  public static string Foreground() { return File.Exists(PathFor("unfocused")) ? "Other" : "StarCitizen"; }
  public static uint Key(ushort scan, bool extended, bool up) {
    File.AppendAllText(PathFor("key-events"), (up ? "up " : "down ") + scan + Environment.NewLine);
    if (!up) {
      var deadline = DateTime.UtcNow.AddSeconds(15);
      while (File.Exists(PathFor("delay-key-ack")) && DateTime.UtcNow < deadline) Thread.Sleep(20);
    }
    return 1;
  }
}
'@
`);
}
