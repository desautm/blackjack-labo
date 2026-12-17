import { Worker } from "node:worker_threads";
import {
  fresh,
  value,
  rows,
  columns,
  handInfo,
  tolerance,
} from "./strategy.mjs";

const pending = new Map(),
  cache = new Map(),
  urgent = [],
  normal = [];
// A separate lane keeps table generation off the critical path of a move.
function lane(queue) {
  let worker, active;
  return function pump() {
    if (active) return;
    active = queue.shift();
    if (!active) return;
    if (!worker) {
      worker = new Worker(new URL("./worker.mjs", import.meta.url), {
        resourceLimits: { maxOldGenerationSizeMb: 128 },
      });
      worker.on("message", (results) => {
        for (const [i, result] of results.entries()) {
          const { key, resolve } = active[i];
          pending.delete(key);
          if (cache.size >= 12000) cache.delete(cache.keys().next().value);
          cache.set(key, result);
          resolve(result);
        }
        active = null;
        pump();
      });
      worker.on("error", () => {});
      worker.on("exit", () => {
        worker = null;
        for (const job of active || []) {
          pending.delete(job.key);
          job.resolve(null);
        }
        active = null;
        pump();
      });
    }
    worker.postMessage(active.map((x) => x.input));
  };
}
const playNext = lane(urgent),
  tableNext = lane(normal);
function compute(input, priority) {
  const key = JSON.stringify(input);
  if (cache.has(key)) return Promise.resolve(cache.get(key));
  if (pending.has(key)) {
    const job = pending.get(key);
    if (priority && normal.includes(job.batch)) {
      normal.splice(normal.indexOf(job.batch), 1);
      urgent.push(job.batch);
      playNext();
    }
    return job.promise;
  }
  if (pending.size > (priority ? 9500 : 9000)) return Promise.resolve(null);
  const queue = priority ? urgent : normal;
  if (!queue.length || queue.at(-1).length >= 4) queue.push([]);
  const batch = queue.at(-1);
  let resolve;
  const promise = new Promise((r) => (resolve = r));
  const job = { promise, resolve, input, key, batch };
  batch.push(job);
  pending.set(key, job);
  if (priority) playNext();
  else tableNext();
  return promise;
}
// Restore the public composition of legacy games from completed hands.
export function visible(p, r) {
  if (!p.seen) {
    p.seen = Array(11).fill(0);
    for (const h of p.history) {
      if (h.part !== 2 && h.start.decks === r.decks) p.seen.fill(0);
      for (const c of [...h.cards, ...(h.part === 2 ? [] : h.dealer)])
        p.seen[value(c)]++;
    }
    const h = p.hand;
    if (h && !h.done) {
      if (h.start.decks === r.decks) p.seen.fill(0);
      for (const c of [
        h.dealer[0],
        ...(h.parts || [h]).flatMap((x) => x.cards),
      ])
        p.seen[value(c)]++;
    }
  }
  return fresh(r.decks).map((n, i) => n - p.seen[i]);
}
function situation(p, r, dynamic, split) {
  const h = p.hand;
  if (!h || h.done) return null;
  const cards = (h.parts || [h])[h.active || 0].cards.map(value),
    up = value(h.dealer[0]);
  const pool = dynamic ? visible(p, r) : fresh(r.decks);
  if (dynamic) for (const i of [...cards, up]) pool[i]++;
  return { pool, cards, up, split, afterSplit: h.parts?.length === 2 };
}
export async function decision(p, r, split, action, b) {
  const h = p.hand;
  const date = new Date().toISOString();
  const shown =
    r.strategy &&
    ["base", "dynamic", "compare"].includes(b.shown) &&
    r[b.shown] &&
    (b.shown !== "compare" || (r.base && r.dynamic))
      ? b.shown
      : null;
  const highlight = !!(shown && r.highlight && b.highlight === true);
  const expect = !!(highlight && r.expect && b.expect === true);
  const [base, dynamic] = await Promise.all(
    [false, true].map((d) => compute(situation(p, r, d, split), true)),
  );
  const evaluate = (x) =>
    x && {
      ...x,
      match:
        x.approx || !x.action
          ? null
          : x.ev[x.action] - x.ev[action] <= tolerance,
    };
  return {
    date,
    bet: h.bet,
    round: p.history.length + 1,
    part: (h.active || 0) + 1,
    cards: [...(h.parts || [h])[h.active || 0].cards],
    up: h.dealer[0],
    action,
    base: evaluate(base),
    dynamic: evaluate(dynamic),
    shown,
    highlight,
    expect,
  };
}
export async function advice(p, r, split, { kind, tab }) {
  if (
    !r.strategy ||
    !["base", "dynamic"].includes(kind) ||
    !r[kind] ||
    (kind === "dynamic" && !r.showCount)
  )
    throw Error("Stratégie non autorisée");
  const dynamic = kind === "dynamic";
  const filter = (x) =>
    x && {
      action: x.action,
      approx: x.approx,
      ev: r.expect ? x.ev : undefined,
    };
  if (tab === "current") {
    const input = situation(p, r, dynamic, split);
    if (!r.highlight || !input) return null;
    const { cards, up } = input,
      { total, soft } = handInfo(cards);
    const active = (p.hand.parts || [p.hand])[p.hand.active || 0].cards;
    const pair = active.length === 2 && active[0].r === active[1].r;
    return {
      up,
      total,
      tab: pair ? "pairs" : soft ? "soft" : "hard",
      row: pair ? columns.indexOf(cards[0]) : soft ? total - 12 : total - 4,
      result: filter(await compute(input, true)),
    };
  }
  if (!Object.hasOwn(rows, tab)) throw Error("Tableau inconnu");
  const pool = dynamic ? visible(p, r) : fresh(r.decks);
  const h = p.hand;
  if (dynamic && h && !h.done)
    for (const c of [h.dealer[0], ...(h.parts || [h]).flatMap((x) => x.cards)])
      pool[value(c)]++;
  const canPair = h && !h.done ? split : p.balance >= 2 * r.bet;
  return Promise.all(
    rows[tab].map(async (cards, index) => ({
      label:
        tab === "hard"
          ? index + 4
          : tab === "soft" && index === 9
            ? "21"
            : cards.map((i) => (i === 1 ? "A" : i)).join(","),
      cells:
        handInfo(cards).total === 21
          ? columns.map(() => null)
          : await Promise.all(
              columns.map((up) =>
                compute(
                  {
                    pool,
                    cards,
                    up,
                    split: tab === "pairs" && canPair,
                    afterSplit: false,
                  },
                  false,
                ).then(filter),
              ),
            ),
    })),
  );
}
