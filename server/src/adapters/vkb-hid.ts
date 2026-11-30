import hid from 'node-hid';
import { evoLeftSem, type HidTransport } from './vkb.ts';

export const windowsHid: HidTransport = {
  devices: () => hid.devices(evoLeftSem.vendorId, evoLeftSem.productId),
  open(path) {
    const handle = new hid.HID(path);
    return {
      // A nonblocking input read can fail on a removed handle even when Windows reused its path.
      isConnected() {
        try {
          handle.readTimeout(0);
          return true;
        } catch {
          return false;
        }
      },
      sendFeatureReport: report => handle.sendFeatureReport(report),
      close: () => handle.close(),
    };
  },
};
