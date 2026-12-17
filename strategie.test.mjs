import test from "node:test";
import assert from "node:assert/strict";
import { situation, conseils, conseiller } from "./public/strategie.js";

const cards = (...ranks) => ranks.map((r) => ({ r }));

test("Conseil masqué à chaque rendu et case active du tableau", () => {
  const p = state([10, 6], 10);
  Object.assign(p.config, { strategy: true, base: true, highlight: true });
  p.config.showCount = false;
  function render() {
    const nodes = {
      "#reveal": { setAttribute() {} },
      "#tip": {
        innerHTML: "",
        replaceChildren() {
          this.innerHTML = "";
        },
      },
      details: { open: false },
      "#charts": {},
    };
    const root = { querySelector: (key) => nodes[key] };
    conseiller(root, p);
    assert.doesNotMatch(root.innerHTML, /id="adjust"/);
    assert.equal(nodes["#tip"].innerHTML, "");
    nodes["#reveal"].onclick();
    nodes.details.open = true;
    nodes.details.ontoggle();
    assert.equal(nodes["#charts"].innerHTML.match(/aria-current/g).length, 1);
    return nodes["#tip"].innerHTML;
  }
  assert.match(render(), /Tirer/);
  p.hand.cards.push({ r: 2 });
  assert.match(render(), /Rester/);
});
function state(ranks, up, canSplit = false, decks = 6) {
  return {
    config: { decks, showCount: true },
    hand: { cards: cards(...ranks), dealer: [{ r: up }, null] },
    canSplit,
  };
}
const move = (p, adjust = false) => conseils(p, adjust)(situation(p)).move;

test("Totaux durs, souples et as multiples", () => {
  for (const [ranks, type, total] of [
    [[10, 6], "hard", 16],
    [[1, 7], "soft", 18],
    [[1, 1, 6], "soft", 18],
    [[1, 1, 6, 10], "hard", 18],
    [[1, 1], "pair", 12],
  ]) {
    const h = situation(state(ranks, 6));
    assert.deepEqual([h.type, h.total], [type, total]);
  }
});

test("Replis du doublement et variante à un paquet", () => {
  assert.equal(move(state([5, 6], 6)), "hit");
  assert.equal(move(state([1, 7], 6)), "stand");
  assert.equal(move(state([1, 7], 1)), "hit");
  assert.equal(move(state([1, 7], 1, false, 1)), "stand");
  assert.equal(move(state([6, 6], 7, true, 2)), "split");
  assert.equal(move(state([6, 6], 7, true, 6)), "hit");
});

test("Même rang et autorisation du serveur indispensables", () => {
  assert.equal(move(state([8, 8], 10, true)), "split");
  assert.equal(move(state([8, 8], 10)), "hit");
  assert.equal(move(state([1, 1], 6)), "hit");
  for (const ranks of [
    [10, 11],
    [11, 12],
    [12, 13],
  ]) {
    const p = state(ranks, 6);
    p.count = { tc: 8 };
    assert.equal(situation(p).type, "hard");
    assert.equal(move(p, true), "stand");
  }
  const p = state([12, 12], 6, true);
  p.count = { tc: 4 };
  assert.equal(move(p, true), "split");
  p.canSplit = false;
  assert.equal(move(p, true), "stand");
});

test("Seuils Hi-Lo, compte manquant, masqué ou désactivé", () => {
  const p = state([10, 6], 13);
  assert.equal(move(p, true), "hit");
  p.count = { tc: 0 };
  assert.equal(move(p, true), "hit");
  p.count.tc = 0.1;
  assert.equal(move(p), "hit");
  assert.equal(move(p, true), "stand");
  p.config.showCount = false;
  assert.equal(move(p, true), "hit");
  const q = state([10, 2], 5);
  q.count = { tc: -2.1 };
  assert.equal(move(q), "stand");
  assert.equal(move(q, true), "hit");
});

test("Sous-main active, carte cachée inaccessible et fin du tour", () => {
  const p = state([8, 8], 10);
  Object.defineProperty(p.hand.dealer, 1, {
    get() {
      throw Error("Carte cachée");
    },
  });
  p.hand.parts = [{ cards: cards(8, 2) }, { cards: cards(8, 12) }];
  assert.equal(move(p), "hit");
  p.hand.active = 1;
  assert.equal(move(p), "stand");
  p.hand.done = true;
  assert.equal(situation(p), null);
});
