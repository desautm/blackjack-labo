export const fresh = (decks) =>
  Array.from({ length: 11 }, (_, i) =>
    i === 0 ? 0 : decks * (i === 10 ? 16 : 4),
  );
export const value = (c) => Math.min(c.r, 10);
export function handInfo(cards) {
  const low = cards.reduce((a, b) => a + b, 0),
    soft = low <= 11 && cards.includes(1);
  return { total: low + (soft ? 10 : 0), soft };
}
export const tolerance = 1e-8;
export function score({ pool, cards, up, split = false, afterSplit = false }) {
  const c = pool.slice();
  for (const v of [...cards, up]) if (--c[v] < 0) return null;
  const size = c.reduce((a, b) => a + b);
  const excluded = up === 1 ? 10 : up === 10 ? 1 : 0;
  if (size <= c[excluded]) return null;
  const memo = new Map();
  let budget = 8000000;
  function dealer(target, n) {
    const key = up + ":" + c.join(",");
    let dist = cache.get(key);
    if (!dist) {
      dist = new Float64Array(23);
      const { nodes, weights } = paths(up, n < 12);
      budget -= nodes.length;
      if (budget < 0) throw RangeError();
      weights[0] = 1;
      for (let j = 1; j < nodes.length; j++) {
        const { parent, rank, used, depth, end, ways } = nodes[j];
        const den = depth ? n - depth : n - c[excluded];
        const prob = (weights[j] =
          den > 0 ? (weights[parent] * (c[rank] - used)) / den : 0);
        if (ways) dist[end] += ways * prob;
      }
      // With a sufficient shoe every other outcome is a bust.
      if (n >= 12)
        dist[22] = 1 - dist[17] - dist[18] - dist[19] - dist[20] - dist[21];
      else if (Math.abs(dist.reduce((a, b) => a + b) - 1) > 1e-9)
        throw RangeError();
      if (cache.size >= 30000) cache.clear();
      cache.set(key, dist);
    }
    let result = dist[22];
    for (let i = 17; i <= 21; i++) result += Math.sign(target - i) * dist[i];
    return result;
  }
  // Marginalize over all eligible hole cards before each player draw.
  function draw(n, fn) {
    let sum = 0,
      eligible = n - c[excluded];
    if (n < 2 || !eligible) throw RangeError();
    for (let i = 1; i <= 10; i++) {
      const weight = c[i] * (eligible - Number(i !== excluded));
      if (!weight) continue;
      c[i]--;
      sum += weight * fn(i);
      c[i]++;
    }
    return sum / (eligible * (n - 1));
  }
  function play(low, ace, n, stop = false) {
    if (low > 21) return { stand: -1, best: -1 };
    const key = c.join(",") + "/" + low + "/" + ace + "/" + stop;
    if (memo.has(key)) return memo.get(key);
    const total = low + (ace && low <= 11 ? 10 : 0);
    const stand = dealer(total, n);
    const result = { stand, best: stand };
    if (!stop && total < 21) {
      result.hit = draw(n, (i) => play(low + i, ace || i === 1, n - 1).best);
      result.best = Math.max(stand, result.hit);
    }
    memo.set(key, result);
    return result;
  }
  try {
    const { total } = handInfo(cards);
    if (total === 21 && !afterSplit && cards.length === 2)
      return { ev: {}, settlement: 1.5 };
    const { best, ...ev } = play(
      cards.reduce((a, b) => a + b),
      cards.includes(1),
      size,
    );
    const v = cards[0];
    // Two symmetric hands, each optimized without observing the other.
    if (
      split &&
      !afterSplit &&
      cards.length === 2 &&
      cards[1] === v &&
      size >= 3
    )
      ev.split =
        2 *
        draw(
          size,
          (i) => play(v + i, v === 1 || i === 1, size - 1, v === 1).best,
        );
    const action = Object.keys(ev).reduce((a, b) => (ev[a] >= ev[b] ? a : b));
    return { action, ev, approx: "split" in ev };
  } catch (e) {
    if (e instanceof RangeError) return null;
    throw e;
  }
}
export const columns = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];
export const rows = {
  hard: Array.from({ length: 18 }, (_, i) => {
    const t = i + 4;
    return t === 21 ? [10, 9, 2] : [Math.floor(t / 2), Math.ceil(t / 2)];
  }),
  soft: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((v) =>
    v === 10 ? [1, 4, 6] : [1, v],
  ),
  pairs: columns.map((v) => [v, v]),
};
// Equal multisets of dealer draws have identical probabilities.
// Count only permutations respecting the peek and the stopping rule.
const scenarios = new Map(),
  cache = new Map();
function offset(a, j) {
  let k = j;
  while (k > 0 && a[k - 1] === a[j]) k--;
  return j - k;
}
function paths(up, includeBust) {
  const scenario = includeBust ? -up : up;
  if (scenarios.has(scenario)) return scenarios.get(scenario);
  const groups = new Map();
  function visit(cards) {
    const { total } = handInfo([up, ...cards]);
    if (total > 21 && !includeBust) return;
    if (total >= 17) {
      const indices = cards.slice().sort((a, b) => a - b),
        key = indices.join(",");
      if (!groups.has(key))
        groups.set(key, { indices, ways: 0, end: Math.min(22, total) });
      groups.get(key).ways++;
      return;
    }
    for (let v = 1; v <= 10; v++) {
      if (!cards.length && up + v === 11 && (v === 1 || up === 1)) continue;
      visit([...cards, v]);
    }
  }
  visit([]);
  const nodes = [{}],
    prefixes = new Map();
  for (const { indices, ways, end } of groups.values()) {
    let parent = 0;
    indices.forEach((rank, depth) => {
      const key = parent * 11 + rank;
      if (!prefixes.has(key)) {
        prefixes.set(key, nodes.length);
        nodes.push({
          parent,
          rank,
          depth,
          used: offset(indices, depth),
          ways: 0,
          end: 0,
        });
      }
      parent = prefixes.get(key);
    });
    nodes[parent].ways = ways;
    nodes[parent].end = end;
  }
  scenarios.set(scenario, { nodes, weights: new Float64Array(nodes.length) });
  return scenarios.get(scenario);
}
