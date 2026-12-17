import { visible, decision, advice } from "./lib/advice.mjs";
import { value } from "./lib/strategy.mjs";
import { listen, notify, last, settings, snapshot } from "./lib/live.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
const locked = new WeakSet(),
  requests = new WeakMap();
const dir = process.env.DATA_DIR || "./data";
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, "db.json");
let db = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : { rooms: {}, players: {} };
const save = () => {
  fs.writeFileSync(file + ".tmp", JSON.stringify(db));
  fs.renameSync(file + ".tmp", file);
};
const token = () => randomBytes(24).toString("hex");
for (const p of Object.values(db.players)) p.id ||= token();
const secret = process.env.TEACHER_PASSWORD;
if (!secret) throw Error("TEACHER_PASSWORD requis");
const sessions = new Set();
const fail = (s) => {
  throw Object.assign(Error(s), { client: true });
};
const numeric = (x) =>
  typeof x === "number" || (typeof x === "string" && /^\d+$/.test(x))
    ? Number(x)
    : NaN;
const val = (c) => Math.min(c.r, 10);
const total = (a) => {
  let n = a.reduce((s, c) => s + val(c), 0);
  if (a.some((c) => c.r === 1) && n <= 11) n += 10;
  return n;
};
const hilo = (c) =>
  c.r >= 2 && c.r <= 6 ? 1 : c.r === 1 || c.r >= 10 ? -1 : 0;
function shoe(p, r) {
  p.shoe = [];
  for (let d = 0; d < r.decks; d++)
    for (const s of ["♠", "♥", "♦", "♣"])
      for (let n = 1; n <= 13; n++) p.shoe.push({ r: n, s });
  for (let i = p.shoe.length - 1; i > 0; i--) {
    let j = randomInt(i + 1);
    [p.shoe[i], p.shoe[j]] = [p.shoe[j], p.shoe[i]];
  }
  p.rc = 0;
  p.seen = Array(11).fill(0);
}
function draw(p, visible = true) {
  const c = p.shoe.pop();
  if (!c) fail("Sabot épuisé");
  if (visible) {
    p.rc += hilo(c);
    p.seen[value(c)]++;
  }
  return c;
}
const count = (p) => ({
  remaining: p.shoe.length,
  rc: p.rc,
  decks: p.shoe.length / 52,
  tc: p.shoe.length ? p.rc / (p.shoe.length / 52) : 0,
});
function parts(h) {
  return (h.parts ||= [{ cards: h.cards, actions: h.actions, bet: h.bet }]);
}
function finish(p) {
  let h = p.hand,
    ps = parts(h);
  if (!h.revealed) {
    p.rc += hilo(h.dealer[1]);
    p.seen[value(h.dealer[1])]++;
    h.revealed = true;
  }
  let dnat = total(h.dealer) === 21 && h.dealer.length === 2;
  const natural = (x) =>
    ps.length === 1 && x.cards.length === 2 && total(x.cards) === 21;
  if (!dnat && ps.some((x) => total(x.cards) <= 21 && !natural(x)))
    while (total(h.dealer) < 17) h.dealer.push(draw(p));
  let b = total(h.dealer);
  h.gain = 0;
  let round = p.history.length + 1;
  for (let [i, x] of ps.entries()) {
    let a = total(x.cards),
      nat = natural(x);
    x.gain =
      a > 21
        ? -x.bet
        : dnat
          ? nat
            ? 0
            : -x.bet
          : nat
            ? 1.5 * x.bet
            : b > 21 || a > b
              ? x.bet
              : a === b
                ? 0
                : -x.bet;
    p.balance += x.gain;
    h.gain += x.gain;
    x.done = true;
    p.history.push({
      date: new Date().toISOString(),
      round,
      part: i + 1,
      split: ps.length > 1,
      cards: x.cards,
      dealer: h.dealer,
      start: h.start,
      end: count(p),
      bet: x.bet,
      gain: x.gain,
      balance: p.balance,
      actions: x.actions,
    });
  }
  h.balance = p.balance;
  h.done = true;
  h.end = count(p);
}
function advance(p) {
  let h = p.hand,
    ps = parts(h);
  ps[h.active || 0].done = true;
  let next = ps.findIndex((x) => !x.done);
  if (next < 0) finish(p);
  else h.active = next;
}
function canSplit(p) {
  let h = p.hand;
  if (!h || h.done) return false;
  let ps = h.parts || [h],
    x = ps[0];
  return (
    ps.length === 1 &&
    x.cards.length === 2 &&
    x.cards[0].r === x.cards[1].r &&
    p.balance >= 2 * h.bet &&
    p.shoe.length >= 2
  );
}
function view(p, r) {
  let h = p.hand ? structuredClone(p.hand) : null;
  if (h && !h.revealed) h.dealer[1] = null;
  if (h && !r.showCount) {
    delete h.start;
    delete h.end;
  }
  return {
    name: p.name,
    balance: p.balance,
    hand: h,
    played: p.history.length,
    canSplit: canSplit(p),
    config: r,
    count: r.showCount ? count(p) : null,
  };
}
const server = http.createServer(async (req, res) => {
  let changed, room, lock, rollback;
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/health") return res.end("ok");
    if (!url.pathname.startsWith("/api/")) {
      let f = url.pathname === "/" ? "index.html" : url.pathname.slice(1);
      if (
        ![
          "index.html",
          "app.js",
          "dashboard.js",
          "live.js",
          "strategy.js",
          "strategie.js",
          "style.css",
        ].includes(f)
      ) {
        res.writeHead(404);
        return res.end();
      }
      res.setHeader(
        "Content-Type",
        f.endsWith(".js")
          ? "text/javascript"
          : f.endsWith(".css")
            ? "text/css"
            : "text/html; charset=utf-8",
      );
      return res.end(fs.readFileSync("public/" + f));
    }
    res.setHeader("Cache-Control", "no-store");
    if (
      req.method !== "POST" &&
      !(url.pathname === "/api/events" && req.method === "GET")
    )
      fail("Méthode invalide");
    req.setEncoding("utf8");
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 20000) fail("Requête trop longue");
    }
    let b = raw ? JSON.parse(raw) : {};
    if (!b || typeof b !== "object" || Array.isArray(b)) fail("Objet requis");
    let t = req.headers.authorization || "";
    let a = url.pathname.slice(5),
      out;
    const teacher = () => {
      if (!sessions.has(t)) fail("Connexion enseignant requise");
    };
    if (a === "events") {
      if (sessions.has(t)) return listen(res, null);
      if (!Object.hasOwn(db.players, t)) fail("Session inconnue");
      return listen(res, db.players[t].code);
    }
    if (a === "login") {
      if (
        typeof b.password !== "string" ||
        Buffer.byteLength(b.password) !== Buffer.byteLength(secret) ||
        !timingSafeEqual(Buffer.from(b.password), Buffer.from(secret))
      )
        fail("Mot de passe incorrect");
      let t = token();
      sessions.add(t);
      out = { token: t };
    } else if (a === "create") {
      teacher();
      if (b.title !== undefined && typeof b.title !== "string")
        fail("Titre invalide");
      let decks = numeric(b.decks),
        capital = numeric(b.capital ?? 100),
        bet = numeric(b.bet ?? 10);
      if (
        ![1, 2, 4, 6, 8].includes(decks) ||
        !Number.isSafeInteger(capital) ||
        capital < 1 ||
        capital > 1000000 ||
        !Number.isSafeInteger(bet) ||
        bet < 1 ||
        bet > capital
      )
        fail("Paramètres invalides");
      let options;
      try {
        options = settings(b);
      } catch {
        fail("Option invalide");
      }
      let code;
      do {
        code = randomBytes(3).toString("hex").toUpperCase();
      } while (db.rooms[code]);
      rollback = () => {
        delete db.rooms[code];
      };
      db.rooms[code] = {
        code,
        title: String(b.title || "Activité").slice(0, 80),
        decks,
        capital,
        bet,
        showCount: false,
        ...options,
      };
      changed = true;
      out = db.rooms[code];
    } else if (a === "rooms") {
      teacher();
      out = snapshot(db, b.cursors, count);
    } else if (a === "toggle") {
      teacher();
      if (typeof b.code !== "string" || !Object.hasOwn(db.rooms, b.code))
        fail("Activité inconnue");
      const original = { ...db.rooms[b.code] };
      rollback = () => {
        db.rooms[b.code] = original;
      };
      try {
        out = Object.assign(db.rooms[b.code], settings(b));
      } catch {
        fail("Option invalide");
      }
      changed = true;
      room = b.code;
    } else if (a === "join") {
      let r = db.rooms[String(b.code).trim().toUpperCase()];
      if (!r || typeof b.code !== "string" || typeof b.name !== "string")
        fail("Code ou nom invalide");
      let name = String(b.name || "")
        .trim()
        .slice(0, 60);
      if (!name) fail("Identifiant requis");
      let t = token(),
        p = {
          id: token(),
          last: Date.now(),
          name,
          code: r.code,
          balance: r.capital,
          history: [],
          hand: null,
        };
      shoe(p, r);
      rollback = () => {
        delete db.players[t];
      };
      db.players[t] = p;
      changed = true;
      out = { token: t, ...view(p, r) };
    } else {
      let p = db.players[t];
      if (!Object.hasOwn(db.players, t)) fail("Session inconnue");
      let r = db.rooms[p.code];
      last.set(p, Date.now());
      if (a === "history") {
        const offset = b.offset ?? 0;
        if (!Number.isSafeInteger(offset) || offset < 0) fail("Page invalide");
        const end = Math.max(0, p.history.length - offset);
        const items = p.history
          .slice(Math.max(0, end - 25), end)
          .reverse()
          .map(
            (
              { round, part, cards, dealer, bet, gain, balance, actions },
              i,
            ) => ({
              round: round ?? end - i,
              part: part ?? 1,
              cards,
              dealer,
              bet,
              gain,
              balance,
              actions,
            }),
          );
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify({ items, more: end > 25 }));
      }
      if (a === "advice") {
        if (
          typeof b.kind !== "string" ||
          typeof b.tab !== "string" ||
          !["base", "dynamic"].includes(b.kind) ||
          !["current", "hard", "soft", "pairs"].includes(b.tab)
        )
          fail("Demande invalide");
        if (b.compare && !(r.showCount && r.compare && r.base && r.dynamic))
          fail("Comparaison non autorisée");
        const key = JSON.stringify([b.kind, b.tab]);
        if (!requests.has(p)) requests.set(p, new Map());
        const jobs = requests.get(p);
        if (!jobs.has(key)) {
          if (jobs.size >= 5) fail("Calcul en cours");
          jobs.set(
            key,
            advice(p, r, canSplit(p), b).finally(() => jobs.delete(key)),
          );
        }
        const config = JSON.stringify(r);
        try {
          out = await jobs.get(key);
        } catch {
          fail("Stratégie indisponible");
        }
        if (config !== JSON.stringify(r)) fail("Paramètres modifiés");
        res.setHeader("Content-Type", "application/json");
        return res.end(JSON.stringify(out));
      }
      if (a !== "state") {
        if (locked.has(p)) fail("Action en cours");
        locked.add(p);
        lock = p;
        visible(p, r);
        const previous = {
          hand: structuredClone(p.hand),
          balance: p.balance,
          shoe: p.shoe.slice(),
          rc: p.rc,
          seen: p.seen.slice(),
          last: p.last,
        };
        const historyLength = p.history.length,
          decisionLength = p.decisions?.length || 0;
        rollback = () => {
          Object.assign(p, previous);
          p.history.length = historyLength;
          if (p.decisions) p.decisions.length = decisionLength;
        };
        if (["hit", "stand", "split"].includes(a)) {
          if (!p.hand || p.hand.done || (a === "split" && !canSplit(p)))
            fail("Action impossible");
          const record = await decision(p, r, canSplit(p), a, b);
          record.count = count(p);
          (p.decisions ||= []).push(record);
        }
      }
      if (a === "deal") {
        if (p.hand && !p.hand.done) fail("Main en cours");
        let bet = numeric(b.bet ?? r.bet);
        if (!Number.isSafeInteger(bet) || bet < 1 || bet > p.balance)
          fail("Mise invalide ou solde insuffisant");
        if (p.shoe.length < Math.max(20, r.decks * 13)) shoe(p, r);
        let start = count(p);
        p.hand = {
          start,
          bet,
          cards: [draw(p)],
          dealer: [draw(p)],
          actions: [],
          revealed: false,
          done: false,
        };
        p.hand.cards.push(draw(p));
        p.hand.dealer.push(draw(p, false));
        if (total(p.hand.cards) === 21 || total(p.hand.dealer) === 21)
          finish(p);
      } else if (a === "split") {
        if (!canSplit(p)) fail("Séparation impossible");
        let h = p.hand;
        h.parts = h.cards.map((c) => ({
          cards: [c, draw(p)],
          bet: h.bet,
          actions: ["split"],
          done: false,
        }));
        h.active = 0;
        if (h.cards[0].r === 1) {
          finish(p);
        } else {
          for (let x of h.parts) if (total(x.cards) === 21) x.done = true;
          let next = h.parts.findIndex((x) => !x.done);
          if (next < 0) finish(p);
          else h.active = next;
        }
      } else if (a === "hit" || a === "stand") {
        let h = p.hand;
        if (!h || h.done) fail("Aucune main active");
        let x = parts(h)[h.active || 0];
        x.actions.push(a);
        if (a === "hit") {
          x.cards.push(draw(p));
          if (total(x.cards) >= 21) advance(p);
        } else advance(p);
      } else if (a !== "state") fail("Action inconnue");
      if (a !== "state") {
        changed = true;
        p.last = Date.now();
        requests.delete(p);
      }
      out = view(p, r);
    }
    if (changed) {
      save();
      rollback = null;
      notify(null);
      if (room) notify(room);
    }
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(out));
  } catch (e) {
    rollback?.();
    const expected = e.client || e instanceof SyntaxError;
    if (!expected) console.error(e.name, e.code);
    res.writeHead(expected ? 400 : 500, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        error: e.client
          ? e.message
          : expected
            ? "JSON invalide"
            : "Erreur interne",
      }),
    );
  } finally {
    if (lock) locked.delete(lock);
  }
});
server.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  process.send?.(server.address().port),
);
