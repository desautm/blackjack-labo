export function watch(controller, auth, refresh, error, period) {
  const { signal } = controller;
  let timer,
    running = false,
    dirty = false,
    full = false;
  function schedule(reset = false) {
    full ||= reset;
    dirty = true;
    if (timer || running || signal.aborted) return;
    timer = setTimeout(async () => {
      timer = null;
      if (signal.aborted) return;
      running = true;
      dirty = false;
      const reload = full;
      full = false;
      try {
        await refresh(reload);
      } catch (e) {
        if (!signal.aborted) error(e);
      } finally {
        running = false;
        if (dirty) schedule();
      }
    }, 180);
  }
  const poll = setInterval(() => schedule(), period);
  signal.addEventListener("abort", () => clearInterval(poll));
  async function connect() {
    try {
      const response = await fetch("/api/events", {
        headers: { Authorization: auth },
        signal,
      });
      if (!response.ok || !response.body) throw Error();
      const reader = response.body
        .pipeThrough(new TextDecoderStream())
        .getReader();
      let buffer = "";
      while (!signal.aborted) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const events = buffer.split("\n\n");
        buffer = events.pop();
        for (const event of events)
          if (event.startsWith("data:")) schedule(event.includes("ready"));
      }
    } catch {}
    if (!signal.aborted)
      setTimeout(() => {
        if (!signal.aborted) connect();
      }, 3500);
  }
  connect();
  schedule(true);
  return schedule;
}
