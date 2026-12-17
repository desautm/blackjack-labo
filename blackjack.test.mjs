import test from "node:test";
import assert from "node:assert/strict";
import { csvText } from "./public/dashboard.js";
import { score, fresh, rows, columns, handInfo } from "./lib/strategy.mjs";
import { visible } from "./lib/advice.mjs";
import { fork } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { mkdtempSync, readFileSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

test("Reconstitution au mélange sans consulter le sabot ni la carte cachée", () => {
  const player = {
    get shoe() {
      throw Error("Accès à l’ordre du sabot");
    },
    history: [
      { start: { decks: 0.5 }, cards: [{ r: 4 }], dealer: [{ r: 10 }] },
    ],
    hand: {
      start: { decks: 1 },
      cards: [{ r: 12 }, { r: 5 }],
      dealer: {
        0: { r: 2 },
        get 1() {
          throw Error("Accès à la carte cachée");
        },
      },
    },
  };
  const expected = fresh(1);
  for (const v of [10, 5, 2]) expected[v]--;
  assert.deepEqual(visible(player, { decks: 1 }), expected);
});

test("Les cinq tailles de sabot donnent des espérances bornées", () => {
  for (const decks of [1, 2, 4, 6, 8]) {
    const pool = fresh(decks);
    for (const [tab, hands] of Object.entries(rows)) {
      for (const cards of hands) {
        for (const up of columns) {
          const split = tab === "pairs";
          const result = score({ pool, cards, up, split });
          assert.ok(result, JSON.stringify({ decks, cards, up }));
          const { action, ev } = result;
          assert.equal(ev[action], Math.max(...Object.values(ev)));
          for (const [a, n] of Object.entries(ev)) {
            assert.ok(Math.abs(n) <= (a === "split" ? 2 : 1) + 1e-10);
          }
        }
      }
    }
  }
});

test("Décisions légales, prime naturelle et composition", () => {
  const pool = fresh(6);
  assert.equal(score({ pool, cards: [10, 1], up: 6 }).settlement, 1.5);
  assert.equal(
    score({ pool, cards: [10, 1], up: 6, afterSplit: true }).settlement,
    undefined,
  );
  const input = { pool, up: 2, cards: [8, 8] };
  assert.equal(score(input).ev.split, undefined);
  const pair = score({ ...input, split: true });
  assert.equal(pair.action, "split");
  assert.ok(pair.approx);
  assert.ok(Math.abs(pair.ev.stand + 0.29003816155) < 1e-9);
  const rich = fresh(1),
    poor = fresh(1);
  rich[5] -= 4;
  poor[10] -= 4;
  const choose = (pool) => score({ pool, up: 10, cards: [10, 6] }).action;
  assert.notEqual(choose(rich), choose(poor));
});
test("Blackjack exclu et arrêt sur 17 souple", () => {
  const pool = Array(11).fill(0);
  pool[1] = 1;
  pool[6] = 1;
  pool[10] = 6;
  pool[8] = 1;
  // Only a six is eligible behind the ace, all player draws bust.
  const result = score({ pool, up: 1, cards: [10, 8] });
  assert.deepEqual(result.ev, { stand: 1, hit: -1 });
});
test(
  "Activité 0.2, API, SSE, persistance et restrictions",
  { timeout: 30000 },
  async (t) => {
    const dir = mkdtempSync(join(tmpdir(), "bj-labo-")),
      file = join(dir, "db.json");
    const code = "ABCDEF",
      student = randomUUID(),
      password = randomUUID();
    const shoe = [];
    for (let i = 1; i <= 13; i++)
      for (let j = 0; j < 4; j++) shoe.push({ r: i, s: "♠" });
    const first = [
      1, 6, 1, 10, 10, 9, 2, 1, 9, 10, 7, 8, 6, 8, 10, 2, 3, 2,
    ].map(
      (v) =>
        shoe.splice(
          shoe.findIndex((c) => c.r === v),
          1,
        )[0],
    );
    shoe.push(...first.reverse());
    writeFileSync(
      file,
      JSON.stringify({
        rooms: {
          [code]: { code, capital: 1000, bet: 10, decks: 1, showCount: false },
        },
        players: {
          [student]: {
            code,
            name: "Test",
            balance: 1000,
            hand: null,
            history: [],
            shoe,
            rc: 0,
          },
        },
      }),
    );
    let child, url;
    async function start() {
      child = fork("./server.mjs", [], {
        env: {
          ...process.env,
          PORT: "0",
          DATA_DIR: dir,
          TEACHER_PASSWORD: password,
        },
      });
      const [port] = await once(child, "message");
      url = "http://127.0.0.1:" + port;
    }
    t.after(() => child?.kill());
    await start();
    const call = async (a, token = "", b = {}) =>
      (
        await fetch(url + "/api/" + a, {
          method: "POST",
          headers: { Authorization: token },
          body: JSON.stringify(b),
        })
      ).json();
    assert.equal(await (await fetch(url + "/health")).text(), "ok");
    const teacher = (await call("login", "", { password })).token;
    assert.ok(teacher);
    const before = statSync(file).mtimeMs;
    assert.equal((await call("state", student)).config.capital, 1000);
    assert.ok((await call("rooms", student)).error);
    assert.ok((await call("toggle", student, { code, strategy: true })).error);
    assert.ok((await call("state", "constructor")).error);
    assert.ok((await call("deal", student, { bet: 1001 })).error);
    assert.equal(statSync(file).mtimeMs, before);
    const room = await call("create", teacher, { decks: "6" });
    assert.equal(room.capital, 100);
    assert.equal(room.bet, 10);
    const other = await call("join", "", { code: room.code, name: "Autre" });
    assert.equal(other.balance, 100);
    assert.equal((await fetch(url + "/api/events")).ok, false);
    const stream = await fetch(url + "/api/events", {
      headers: { Authorization: student },
    });
    const reader = stream.body.getReader();
    const event = async () =>
      new TextDecoder().decode((await reader.read()).value);
    assert.match(await event(), /ready/);
    await call("toggle", teacher, {
      code,
      strategy: true,
      base: true,
      dynamic: true,
      highlight: true,
    });
    assert.match(await event(), /update/);
    await reader.cancel();
    const reconnected = await fetch(url + "/api/events", {
      headers: { Authorization: teacher },
    });
    const updates = reconnected.body.getReader();
    const nextEvent = async () =>
      new TextDecoder().decode((await updates.read()).value);
    assert.match(await nextEvent(), /ready/);
    assert.equal((await call("rooms", teacher))[0].strategy, true);
    const state = await call("deal", student);
    assert.match(await nextEvent(), /update/);
    await updates.cancel();
    assert.equal((await call("history", student)).items.length, 0);
    assert.equal(state.hand.dealer[1], null);
    assert.equal(state.count, null);
    assert.equal(state.canSplit, true);
    const current = { kind: "base", tab: "current" };
    assert.ok(
      (await call("advice", student, { ...current, kind: "dynamic" })).error,
    );
    assert.ok(
      (await call("advice", student, { ...current, compare: true })).error,
    );
    const rec = await call("advice", student, current);
    assert.equal(rec.result.action, "split");
    assert.equal(rec.result.ev, undefined);
    const [r] = await call("rooms", teacher);
    assert.equal(r.players[0].hand.dealer[1], null);
    assert.equal(r.players[0].count.rc, -1);
    await call("toggle", teacher, {
      code,
      dynamic: true,
      expect: true,
      showCount: true,
    });
    const dyn = await call("advice", student, { ...current, kind: "dynamic" });
    assert.ok(dyn.result.ev.split > 0);
    const final = await call("split", student, { shown: "base" });
    assert.equal(final.hand.done, true);
    assert.equal(final.played, 2);
    assert.equal(final.balance, 1020);
    assert.equal(final.count.remaining, 45);
    const [done] = await call("rooms", teacher);
    const p = done.players[0];
    assert.equal(p.decisions.length, 1);
    assert.equal(p.decisions[0].base.match, null);
    assert.equal(p.history.length, 2);
    const [delta] = await call("rooms", teacher, {
      cursors: { [p.id]: [2, 1] },
    });
    assert.equal(delta.players[0].history.length, 0);
    assert.equal(delta.players[0].decisions.length, 0);
    const own = await call("history", student);
    assert.equal(own.items.length, 2);
    assert.equal(own.items[0].start, undefined);
    assert.equal((await call("history", other.token)).items.length, 0);
    assert.equal(p.decisions[0].count.rc, -1);
    const csv = csvText(done, true, (c) => String(c.r));
    assert.ok(csv.startsWith("\ufeff"));
    const line = csv.split("\r\n")[1].split(";");
    assert.deepEqual(line.slice(8, 11), ['"20"', '"1020"', '"-1"']);
    assert.equal(line.length, csv.split("\r\n")[0].split(";").length);
    child.kill();
    await once(child, "exit");
    await start();
    assert.equal((await call("state", student)).balance, 1020);
    assert.ok((await call("rooms", teacher)).error);
    assert.equal(JSON.parse(readFileSync(file)).players[student].seen[1], 2);
    const nat = await call("deal", student);
    assert.equal(nat.hand.gain, 15);
    assert.equal(nat.balance, 1035);
    assert.ok((await call("deal", student)).canSplit);
    const separated = await call("split", student);
    assert.equal(separated.canSplit, false);
    assert.ok((await call("split", student)).error);
    assert.equal((await call("stand", student)).hand.active, 1);
    assert.equal((await call("stand", student)).hand.done, true);
    const saved = JSON.parse(readFileSync(file));
    child.kill();
    await once(child, "exit");
    saved.players[student].shoe = [];
    writeFileSync(file, JSON.stringify(saved));
    await start();
    const shuffled = await call("deal", student);
    assert.equal(shuffled.hand.start.rc, 0);
    assert.equal(shuffled.hand.start.decks, 1);
    const player = JSON.parse(readFileSync(file)).players[student];
    assert.equal(
      player.seen.reduce((a, b) => a + b),
      shuffled.hand.done ? 4 : 3,
    );
  },
);

test("As multiples, mains dures et souples", () => {
  assert.deepEqual(handInfo([1, 1, 5]), { total: 17, soft: true });
  assert.deepEqual(handInfo([1, 1, 5, 10]), { total: 17, soft: false });
  assert.deepEqual(handInfo([10, 9, 3]), { total: 22, soft: false });
});
test("Petit sabot : loi du croupier et tirage conditionnel", () => {
  const evaluate = (cards, unknown) => {
    const pool = Array(11).fill(0);
    for (const v of [10, ...cards, ...unknown]) pool[v]++;
    return score({ pool, cards, up: 10 }).ev;
  };
  // 17, 18 et 20 équiprobables contre 18.
  assert.deepEqual(evaluate([10, 8], [7, 8, 10]), { stand: 0, hit: -1 });
  // L’as ne peut être caché. Il sort une fois sur deux et donne 21.
  assert.deepEqual(evaluate([10, 10], [1, 7, 8]), { stand: 1, hit: 0 });
});
test("Références S17 à six paquets, annexe 9 de Wizard of Odds", () => {
  for (const [up, cards, stand, hit] of [
    [1, [1, 7], -0.100278, -0.095345],
    [1, [10, 6], -0.664825, -0.5158],
    [2, [10, 6], -0.293627, -0.470104],
    [2, [10, 7], -0.153831, -0.53651],
  ]) {
    const result = score({ pool: fresh(6), cards, up });
    assert.ok(Math.abs(result.ev.stand - stand) < 0.00000051);
    assert.ok(Math.abs(result.ev.hit - hit) < 0.00000051);
    assert.equal(result.action, stand > hit ? "stand" : "hit");
  }
});
test("Résumé CSV pour Excel, accents, guillemets et formule neutralisée", () => {
  const text = csvText(
    { players: [{ name: '=Élève "B"', initial: 100, balance: 110, gain: 10 }] },
    false,
  );
  assert.ok(text.startsWith('\ufeff"Étudiant"'));
  assert.ok(text.includes(`"'=Élève ""B""";"100";"110";"10"`));
});
