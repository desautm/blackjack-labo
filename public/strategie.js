import { actions } from "./strategy.js";

const types = { hard: "dure", soft: "souple", pair: "paire" };
const columns = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
const label = (n) => (n === 11 ? "As" : n);
const value = (c) => (c.r === 1 ? 11 : Math.min(c.r, 10));

const ge = (n) => (t) => t >= n,
  lt = (n) => (t) => t < n;
/* Illustrious 18 (sans assurance) : [tableau, ligne, colonne (0 = croupier 2 ... 9 = As), condition sur le score réel, action] */
const DEVS = [
  ["hard", 16, 8, (t) => t > 0, "S"],
  ["hard", 15, 8, ge(4), "S"],
  ["hard", 16, 7, ge(5), "S"],
  ["pair", 10, 3, ge(5), "P"],
  ["pair", 10, 4, ge(4), "P"],
  ["hard", 10, 8, ge(4), "D"],
  ["hard", 10, 9, ge(4), "D"],
  ["hard", 11, 9, ge(1), "D"],
  ["hard", 9, 0, ge(1), "D"],
  ["hard", 9, 5, ge(3), "D"],
  ["hard", 12, 0, ge(3), "S"],
  ["hard", 12, 1, ge(2), "S"],
  ["hard", 12, 2, lt(0), "H"],
  ["hard", 12, 3, lt(-2), "H"],
  ["hard", 12, 4, lt(-1), "H"],
  ["hard", 13, 0, lt(-1), "H"],
  ["hard", 13, 1, lt(-2), "H"],
];

/* Stratégie : une chaîne de 10 caractères par ligne (croupier 2..10, As). s = doubler sinon rester */
function tables(decks) {
  const hard = {
    8: "HHHHHHHHHH",
    9: "HDDDDHHHHH",
    10: "DDDDDDDDHH",
    11: "DDDDDDDDDH",
    12: "HHSSSHHHHH",
    13: "SSSSSHHHHH",
    14: "SSSSSHHHHH",
    15: "SSSSSHHHHH",
    16: "SSSSSHHHHH",
    17: "SSSSSSSSSS",
  };
  const soft = {
    13: "HHHDDHHHHH",
    14: "HHHDDHHHHH",
    15: "HHDDDHHHHH",
    16: "HHDDDHHHHH",
    17: "HDDDDHHHHH",
    18: "SssssSSHHH",
    19: "SSSSSSSSSS",
    20: "SSSSSSSSSS",
  };
  const pair = {
    2: "PPPPPPHHHH",
    3: "PPPPPPHHHH",
    4: "HHHPPHHHHH",
    5: "DDDDDDDDHH",
    6: "PPPPPHHHHH",
    7: "PPPPPPHHHH",
    8: "PPPPPPPPPP",
    9: "PPPPPSPPSS",
    10: "SSSSSSSSSS",
    11: "PPPPPPPPPP",
  };
  if (decks <= 2) {
    hard[9] = "DDDDDHHHHH";
    hard[11] = "DDDDDDDDDD";
    pair[6] = "PPPPPPHHHH";
    pair[7] = "PPPPPPPHHH";
  }
  if (decks == 1) {
    hard[8] = "HHHDDHHHHH";
    Object.assign(soft, {
      13: "HHDDDHHHHH",
      14: "HHDDDHHHHH",
      17: "DDDDDHHHHH",
      18: "SssssSSHHS",
      19: "SSSSsSSSSS",
    });
    Object.assign(pair, { 3: "PPPPPPPHHH", 4: "HHPPPHHHHH", 7: "PPPPPPPHSH" });
  }
  return { hard, soft, pair };
}

export function situation(p) {
  const h = p.hand;
  if (!h || h.done) return null;
  const part = (h.parts || [h])[h.active ?? 0];
  if (!part || part.done) return null;
  const cards = part.cards;
  const low = cards.reduce((sum, c) => sum + Math.min(c.r, 10), 0);
  const soft = low <= 11 && cards.some((c) => c.r === 1);
  const total = low + (soft ? 10 : 0);
  const pair = cards.length === 2 && cards[0].r === cards[1].r;
  return {
    total,
    soft,
    up: value(h.dealer[0]),
    type: pair ? "pair" : soft ? "soft" : "hard",
    row: pair ? value(cards[0]) : total,
  };
}

function action(table, { type, row, up, soft, total }, split, tc) {
  const col = up - 2;
  function lookup(group, key) {
    if (Number.isFinite(tc)) {
      const dev = DEVS.find(
        ([g, k, c, test]) => group === g && key === k && col === c && test(tc),
      );
      if (dev) return dev[4];
    }
    return table[group][key]?.[col];
  }
  let move = type === "pair" && split ? lookup("pair", row) : null;
  if (move === "P") return "split";
  if (!move) move = soft ? lookup("soft", total) : lookup("hard", total);
  // D se replie sur tirer, s sur rester. Les extrêmes sont hors tableau.
  return total >= 21 ||
    move === "S" ||
    move === "s" ||
    (!move && !soft && total >= 17)
    ? "stand"
    : "hit";
}

function reason(move, hand) {
  if (move === "split")
    return "Deux mains de même mise permettent de jouer chaque carte séparément.";
  if (move === "stand")
    return hand.total >= 17
      ? "Votre total est déjà élevé. Tirer risque de dégrader la main."
      : hand.up <= 6
        ? "Le croupier montre une carte faible et doit tirer jusqu’à 17. Rester évite de dépasser 21."
        : "Le compte indique davantage de fortes cartes. Tirer augmente le risque de dépasser 21.";
  if (hand.total <= 11 || hand.soft)
    return "Une carte supplémentaire ne peut pas vous faire dépasser 21.";
  return "Le tableau privilégie une chance d’améliorer ce total malgré le risque de dépasser 21.";
}

export function conseils(p, adjust = false) {
  const table = tables(p.config.decks);
  const tc = p.config.showCount && adjust ? p.count?.tc : undefined;
  return (hand) => {
    const base = action(table, hand, p.canSplit);
    const move = action(table, hand, p.canSplit, tc);
    return { base, move, reason: reason(move, hand) };
  };
}

export function chartState(details) {
  if (!details?.querySelector("[data-tab]")) return;
  return {
    open: details.open,
    offsets: Object.fromEntries(
      [...details.querySelectorAll("details[open]")].map((node) => [
        node.dataset.tab,
        node.querySelector(".scroll").scrollLeft,
      ]),
    ),
  };
}

export function conseiller(root, p, previous) {
  const r = p.config;
  if (!r.strategy || !r.base) return;
  const hand = r.highlight && situation(p);
  const available = r.showCount && Number.isFinite(p.count?.tc);
  root.innerHTML = `<section><h2>Conseiller stratégique</h2>
    ${hand ? '<button id="reveal" aria-expanded="false">Révéler le conseil</button>' : ""}
    ${available ? '<label><input type="checkbox" id="adjust"> Ajuster selon le compte réel</label>' : ""}
    <div aria-live="polite" id="tip"></div>
    <details><summary>Tableaux de stratégie</summary><div id="charts"></div></details></section>`;
  const reveal = root.querySelector("#reveal");
  const adjust = root.querySelector("#adjust");
  const details = root.querySelector("details");
  let shown = false;
  const charts = root.querySelector("#charts");
  function render(updateTables = false) {
    const calculate = conseils(p, adjust?.checked);
    const tip = root.querySelector("#tip");
    tip.replaceChildren();
    if (shown) {
      const { base, move, reason } = calculate(hand);
      tip.innerHTML = `<p><b class="badge ${move}">${actions[move]}</b>
        · Total ${hand.total} (${types[hand.type]}) · Croupier ${label(hand.up)}</p>
        <p>${reason}</p>${
          adjust?.checked
            ? `<p>Base · ${actions[base]} — Avec le compte · ${actions[move]}
        ${base === move ? "(inchangé)" : "(déviation Hi-Lo)"}</p>`
            : ""
        }`;
    }
    if (adjust?.checked)
      tip.insertAdjacentHTML(
        "beforeend",
        "<p>Les ajustements Hi-Lo sont approximatifs et dépendent des règles du jeu.</p>",
      );
    if (!details.open && updateTables && charts.innerHTML) {
      previous = chartState(details);
      charts.replaceChildren();
    }
    if (!details.open || (!updateTables && charts.innerHTML)) return;
    const names = {
      hard: "Mains dures",
      soft: "Mains souples",
      pair: "Paires",
    };
    const offsets = (charts.innerHTML ? chartState(details) : previous)?.offsets
      ?? { [hand?.type || "hard"]: 0 };
    charts.innerHTML = `<p>T · Tirer &nbsp; R · Rester ${p.canSplit ? " &nbsp; S · Séparer" : " · Séparation indisponible"}</p>
      ${Object.entries(names)
        .map(([tab, name]) => chart(tab, name))
        .join("")}
      <p aria-live="polite"></p>`;
    for (const [tab, offset] of Object.entries(offsets)) {
      if (offset)
        charts.querySelector(`[data-tab="${tab}"] .scroll`).scrollLeft = offset;
    }
    function chart(tab, name) {
      const rows =
        tab === "pair"
          ? columns
          : Array.from(
              { length: tab === "hard" ? 17 : 9 },
              (_, i) => i + (tab === "hard" ? 4 : 12),
            );
      function cell(row, up) {
        const soft = tab === "soft" || (tab === "pair" && row === 11);
        const total = tab === "pair" ? (soft ? 12 : row * 2) : row;
        const { move } = calculate({ type: tab, row, up, soft, total });
        const active = hand?.type === tab && hand.row === row && hand.up === up;
        return `<td class="${move} ${active ? "focus" : ""}"><button
        ${active ? 'aria-current="true"' : ""} data-row="${row}" data-up="${up}"
        aria-label="${tab === "pair" ? label(row) + "×2" : row} contre ${label(up)} · ${actions[move]}">${actions[move][0]}</button></td>`;
      }
      return `<details data-tab="${tab}" ${Object.hasOwn(offsets, tab) ? "open" : ""}>
      <summary>${name}</summary>
      <div class="scroll"><table class="matrix"><thead><tr><th>Main</th>
      ${columns.map((n) => `<th>${label(n)}</th>`).join("")}</tr></thead><tbody>
      ${rows
        .map(
          (row) => `<tr><th>${tab === "pair" ? label(row) + "×2" : row}</th>
      ${columns.map((up) => cell(row, up)).join("")}</tr>`,
        )
        .join("")}</tbody></table></div></details>`;
    }
    charts.onclick = (e) => {
      if (e.target.dataset.row)
        charts.lastElementChild.textContent =
          e.target.getAttribute("aria-label");
    };
  }
  if (reveal)
    reveal.onclick = () => {
      shown = !shown;
      reveal.textContent = shown ? "Masquer le conseil" : "Révéler le conseil";
      reveal.setAttribute("aria-expanded", String(shown));
      render();
    };
  if (adjust) adjust.onchange = () => render(true);
  details.ontoggle = () => render();
  if (previous?.open) {
    details.open = true;
    render();
  }
}
