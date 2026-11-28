/** Una conexión SSE por ventana, compartida por preferencias y datos del juego. */
let source: EventSource | null = null;
let users = 0;
const latest = new Map<string, Event>();

export function acquireStream() {
  if (!source) {
    latest.clear();
    source = new EventSource('/api/stream');
    for (const event of ['state', 'status']) source.addEventListener(event, (value) => {
      if (event === 'state') latest.delete('status');
      latest.set(event, value);
    });
  }
  users += 1;
  const stream = source;
  return {
    stream,
    replay(event: string, listener: (event: Event) => void) {
      const value = latest.get(event);
      if (value) listener(value);
    },
    release() {
      users -= 1;
      if (users === 0) {
        stream.close();
        source = null;
      }
    },
  };
}
