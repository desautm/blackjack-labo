const streams = new Set();
export const last = new Map();
export function listen(res, room) {
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache, no-transform",
    "X-Accel-Buffering": "no",
  });
  const client = { res, room };
  streams.add(client);
  res.on("close", () => streams.delete(client));
  res.write("data: ready\n\n");
}
export function notify(room) {
  for (const c of streams) if (c.room === room) c.res.write("data: update\n\n");
}
setInterval(() => {
  for (const c of streams) if (!c.res.write(": heartbeat\n\n")) c.res.destroy();
}, 15000).unref();
export const flags = [
  "showCount",
  "strategy",
  "base",
  "dynamic",
  "compare",
  "expect",
  "highlight",
];
export function settings(b) {
  const result = {};
  for (const key of flags)
    if (Object.hasOwn(b, key)) {
      if (![true, false, "on"].includes(b[key])) throw Error("Option invalide");
      result[key] = b[key] === true || b[key] === "on";
    }
  return result;
}
export function snapshot(db, cursors, count) {
  return Object.values(db.rooms).map((r) => ({
    ...r,
    players: Object.values(db.players)
      .filter((p) => p.code === r.code)
      .map((p) => {
        const { id, name, balance, hand, history, decisions = [] } = p;
        const [i, j] = Array.isArray(cursors?.[id]) ? cursors[id] : [];
        const offset = (n, a) =>
          Number.isSafeInteger(n) && n >= 0 && n <= a.length ? n : 0;
        const from = offset(i, history),
          start = offset(j, decisions);
        const seen = last.get(p) || p.last || 0;
        return {
          id,
          name,
          balance,
          seen,
          online: Date.now() - seen <= 60000,
          count: count(p),
          hand:
            hand && !hand.revealed
              ? { ...hand, dealer: [hand.dealer[0], null] }
              : hand,
          from,
          start,
          history: history.slice(from),
          decisions: decisions.slice(start),
        };
      }),
  }));
}
