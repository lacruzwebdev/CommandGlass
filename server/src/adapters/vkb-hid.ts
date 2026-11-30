import hid from 'node-hid';
import type { HidTransport } from './vkb.ts';

export const windowsHid: HidTransport = {
  devices: () => hid.devices(0x231d, 0x0205),
  open: path => new hid.HID(path),
};
