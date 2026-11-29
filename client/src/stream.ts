/** One live subscription per window, shared by preferences and game data. */
class DesktopStream extends EventTarget {
  readyState = 0;
  private release: () => void;
  constructor() {
    super();
    this.release = window.commandglassApplication!.subscribeLive(({ event, data }) => {
      if (event === 'connection') {
        this.readyState = data ? 1 : 0;
        if (!data) latest.clear();
        this.dispatchEvent(new Event(data ? 'open' : 'error'));
      } else this.dispatchEvent(new MessageEvent(event, { data: JSON.stringify(data) }));
    });
  }
  close() { this.readyState = 2; this.release(); }
}
let source: EventSource | DesktopStream | null = null;
let users = 0;
const latest = new Map<string, Event>();

export function acquireStream() {
  if (!source) {
    latest.clear();
    source = window.commandglassApplication ? new DesktopStream() : new EventSource('/api/stream');
    for (const event of ['state', 'status', 'settings']) source.addEventListener(event, (value) => {
      if (event === 'state') latest.delete('status');
      latest.set(event, value);
    });
  }
  users += 1;
  const stream = source;
  let active = true;
  return {
    stream,
    replay(event: string, listener: (event: Event) => void) {
      const value = latest.get(event);
      if (value) listener(value);
    },
    release() {
      if (!active) return;
      active = false;
      users -= 1;
      if (users === 0) {
        stream.close();
        source = null;
      }
    },
  };
}
