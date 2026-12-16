import { actions, ev, modes } from "./strategy.js";
export const flags = {
  showCount: "Sabot et comptes Hi-Lo",
  strategy: "Afficher la stratégie",
  base: "Stratégie de base",
  dynamic: "Stratégie dynamique",
  compare: "Comparaison (les deux stratégies requises)",
  expect: "Espérances mathématiques",
  highlight: "Recommandation et mise en évidence",
};
export const checks = (r) =>
  Object.entries(flags)
    .map(
      ([k, v]) =>
        `<label><input type="checkbox" name="${k}" ${r[k] ? "checked" : ""}> ${v}</label>`,
    )
    .join("");
const fmt = (n) => n.toLocaleString("fr-CA", { maximumFractionDigits: 2 });
const date = (t) => (t ? new Date(t).toLocaleString("fr-CA") : "—");
const ratio = (n, d) => (d ? (100 * n) / d : null);
const percent = (n) => (n == null ? "—" : fmt(n) + " %");
const sign = (n) =>
  `<strong class="${n > 0 ? "positive" : n < 0 ? "red" : ""}">${n > 0 ? "+" : ""}${fmt(n)}</strong>`;
const stats = (data) =>
  `<div class="stats">${Object.entries(data)
    .map(([k, v]) => `<div>${k}<strong>${v}</strong></div>`)
    .join("")}</div>`;
function compliance(ds, k) {
  const valid = ds.filter((d) => typeof d[k]?.match === "boolean");
  return ratio(valid.filter((d) => d[k].match).length, valid.length);
}
function metrics(p, r) {
  const h = p.history,
    gain = p.balance - r.capital;
  return {
    ...p,
    gain,
    initial: r.capital,
    yield: (100 * gain) / r.capital,
    played: h.length,
    wins: h.filter((x) => x.gain > 0).length,
    loss: h.filter((x) => x.gain < 0).length,
    ties: h.filter((x) => x.gain === 0).length,
    bet: p.hand && !p.hand.done ? p.hand.bet * (p.hand.parts?.length || 1) : 0,
    ...p.count,
    base: compliance(p.decisions, "base"),
    dynamic: compliance(p.decisions, "dynamic"),
  };
}
const columns = {
  name: "Étudiant",
  online: "Connexion",
  initial: "Initial",
  balance: "Capital",
  gain: "Gain",
  yield: "Rendement",
  played: "Mains",
  wins: "Gagnées",
  loss: "Perdues",
  ties: "Nulles",
  bet: "Mise",
  rc: "Courant",
  tc: "Réel",
  decks: "Paquets",
  seen: "Dernier contact",
  base: "Base",
  dynamic: "Dynamique",
};
const summary = [
  "name",
  "initial",
  "balance",
  "gain",
  "yield",
  "played",
  "wins",
  "loss",
  "ties",
  "base",
  "dynamic",
];
const recommendation = (x) =>
  x?.action ? actions[x.action] + (x.approx ? " ≈" : "") : "—";
function history(p, rank) {
  const list = (a) => a.map(rank).join(" ");
  const rows = [];
  for (const [i, h] of p.history.entries())
    rows.push([
      p.name,
      h.date,
      h.round ?? i + 1,
      h.part ?? 1,
      "Résultat",
      list(h.cards),
      list(h.dealer),
      h.bet,
      h.gain,
      h.balance,
      h.start.rc,
      h.start.tc,
      h.start.decks,
      h.actions.map((a) => actions[a]).join(", "),
    ]);
  const settled = new Map(p.history.map((h) => [h.round + "/" + h.part, h]));
  for (const d of p.decisions) {
    const h = settled.get(d.round + "/" + d.part);
    const second = d.action === "split" ? settled.get(d.round + "/2") : null;
    rows.push([
      p.name,
      d.date,
      d.round,
      d.part,
      "Décision",
      list(d.cards),
      rank(d.up),
      d.bet ?? h?.bet ?? p.hand?.bet,
      h ? h.gain + (second?.gain ?? 0) : "",
      second?.balance ?? h?.balance,
      d.count?.rc,
      d.count?.tc,
      d.count?.decks,
      actions[d.action],
      recommendation(d.base),
      recommendation(d.dynamic),
      ev(d.base),
      ev(d.dynamic),
      modes[d.shown] || "Masquée",
      d.highlight ? "Oui" : "Non",
      d.expect ? "Oui" : "Non",
    ]);
  }
  return rows.sort(
    (a, b) =>
      a[2] - b[2] || Number(a[4] === "Résultat") - Number(b[4] === "Résultat"),
  );
}
const fields = [
  "Étudiant",
  "Horodatage UTC",
  "Main",
  "Sous-main",
  "Événement",
  "Cartes",
  "Croupier",
  "Mise",
  "Gain",
  "Solde",
  "RC au départ ou à la décision",
  "TC au départ ou à la décision",
  "Jeux restants",
  "Décisions",
  "Base",
  "Dynamique",
  "Espérances base",
  "Espérances dynamiques",
  "Affichage",
  "Recommandation affichée",
  "Espérances affichées",
];
export function csvText(r, detail, rank) {
  const rows = detail
    ? [fields, ...r.players.flatMap((p) => history(p, rank))]
    : [
        summary.map(
          (k) =>
            columns[k] +
            (["yield", "base", "dynamic"].includes(k) ? " (%)" : ""),
        ),
        ...r.players.map((p) => summary.map((k) => p[k])),
      ];
  const content = rows
    .map((row) =>
      Array.from({ length: rows[0].length }, (_, i) => {
        const v = row[i] ?? "";
        const safe =
          typeof v === "string" ? v.replace(/^\s*[=+@-]/, "'$&") : String(v);
        return '"' + safe.replaceAll('"', '""') + '"';
      }).join(";"),
    )
    .join("\r\n");
  return "\ufeff" + content;
}
function csv(r, detail, rank) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csvText(r, detail, rank)], { type: "text/csv" }),
  );
  a.download = r.code + (detail ? "-historique" : "-resume") + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
function chart(ps, capital, selection) {
  let lines = ps
    .filter((p) => !selection || selection === "mean" || p.id === selection)
    .map((p) => [capital, ...p.history.map((h) => h.balance)]);
  const n = lines.reduce((m, a) => Math.max(m, a.length - 1), 1);
  if (selection === "mean" && lines.length)
    lines = [
      Array.from({ length: n + 1 }, (_, i) => {
        const group = lines.filter((a) => i < a.length);
        return group.length
          ? group.reduce((s, a) => s + a[i], 0) / group.length
          : capital;
      }),
    ];
  const max =
    lines.reduce((m, a) => a.reduce((x, y) => Math.max(x, y), m), capital) *
    1.08;
  const y = (v) => 160 - (145 * v) / max;
  return `<svg viewBox="0 0 500 190" role="img" aria-label="Capital selon le nombre de mains"><path d="M70 10V160H480" fill="none" stroke="#789"/><path d="M70 ${y(capital)}H480" stroke="#555" stroke-dasharray="5 4"/><text x="2" y="${y(capital) + 4}">${fmt(capital)}</text><text x="65" y="180">0</text><text x="350" y="180">${n} mains</text>${lines.map((a, i) => `<polyline fill="none" stroke="hsl(${165 + i * 137} 65% 36%)" stroke-width="2" points="${a.map((v, j) => 70 + (410 * j) / n + "," + y(v)).join(" ")}"/>`).join("")}</svg>`;
}
function bars(labels, values, max = 100, suffix = " %") {
  return labels
    .map(
      (l, i) =>
        `<p>${l} · ${values[i] == null ? "—" : fmt(values[i]) + suffix}<progress max="${max}" value="${values[i] || 0}"></progress></p>`,
    )
    .join("");
}
function histogram(ps) {
  if (!ps.length) return "Aucun résultat";
  const gains = ps.map((p) => p.gain),
    min = Math.min(...gains),
    max = Math.max(...gains);
  const width = Math.max(0.5, Math.ceil((max - min + 0.5) / 3) * 0.5);
  const bins = Array(Math.floor((max - min) / width) + 1).fill(0);
  for (const g of gains) bins[Math.floor((g - min) / width)]++;
  return bars(
    bins.map(
      (_, i) =>
        fmt(min + i * width) + " à " + fmt(min + (i + 1) * width - 0.5) + " $",
    ),
    bins,
    Math.max(...bins),
    " étudiant(s)",
  );
}
export function dashboard(el, rooms, api, esc, rank, error) {
  const states = new Map();
  function update(data) {
    rooms.splice(
      0,
      rooms.length,
      ...data.map((r) => {
        const previous = rooms.find((x) => x.code === r.code);
        r.players = r.players.map((p) => {
          const old = previous?.players.find((o) => o.id === p.id);
          if (p.from)
            p.history = old.history.slice(0, p.from).concat(p.history);
          if (p.start)
            p.decisions = old.decisions.slice(0, p.start).concat(p.decisions);
          return metrics(p, r);
        });
        return r;
      }),
    );
    for (const r of rooms) {
      let s = states.get(r.code);
      if (!s) {
        const box = document.createElement("section");
        el.prepend(box);
        s = { box, key: "name", order: 1, query: "", selection: "" };
        states.set(r.code, s);
        box.innerHTML = `<h2>${esc(r.title)} · Code ${r.code}</h2><p>${r.decks} paquets · Mise de référence ${r.bet} $</p><div class="overview"></div>
       <details><summary>Options étudiantes</summary>${checks(r)}</details>
       <nav><button data-export="summary">CSV résumé</button><button data-export="detail">CSV historique</button></nav>
       <p>Actif si le serveur a reçu un contact dans les 60 dernières secondes.</p>
       <input type="search" placeholder="Rechercher un étudiant"><label><input type="checkbox" class="activeOnly"> Actifs seulement</label>
       <div class="scroll roster"></div><div class="detail"></div>
       <h3>Évolution des capitaux ($)</h3><select aria-label="Série de capital"></select><div class="graphs"></div>
       <small>La moyenne à chaque main inclut les étudiants qui l’ont terminée. Conformité à 10⁻⁸ unité près, hors estimations et calculs indisponibles. ≈ indique une estimation de séparation. Usage pédagogique sans notation.</small>`;
        box.querySelector("input[type=search]").oninput = (e) => {
          s.query = e.target.value.toLowerCase();
          draw(s);
        };
        box.onchange = async (e) => {
          const t = e.target;
          if (t.name) {
            try {
              await api("toggle", { code: r.code, [t.name]: t.checked });
            } catch (err) {
              t.checked = !t.checked;
              error(err);
            }
          } else if (t.matches("select")) s.selection = t.value;
          else if (t.matches(".activeOnly")) s.only = t.checked;
          draw(s);
        };
        box.onclick = (e) => {
          const { sort, id, export: kind } = e.target.dataset;
          if (kind) return csv(s.room, kind === "detail", rank);
          if (sort) {
            s.order = sort === s.key ? -s.order : 1;
            s.key = sort;
          } else if (id) s.id = s.id === id ? null : id;
          else return;
          draw(s);
        };
      }
      s.room = r;
      for (const input of s.box.querySelectorAll("[name]"))
        input.checked = !!r[input.name];
      draw(s);
    }
  }
  function draw(s) {
    const { box, room: r, key, order } = s,
      ps = r.players,
      n = ps.length;
    const q = (x) => box.querySelector(x);
    const sum = (k) => ps.reduce((a, p) => a + p[k], 0),
      hands = sum("played");
    const results = ["wins", "loss", "ties"].map((k) => ratio(sum(k), hands));
    const ds = ps.flatMap((p) => p.decisions);
    q(".overview").innerHTML = stats({
      Inscrits: n,
      Actifs: sum("online"),
      Mains: hands,
      "Initial moyen": n ? fmt(r.capital) : "—",
      "Capital moyen": n ? fmt(sum("balance") / n) : "—",
      "Gain moyen": n ? sign(sum("gain") / n) : "—",
      Gagnées: percent(results[0]),
      Perdues: percent(results[1]),
      Nulles: percent(results[2]),
    });
    const filtered = ps
      .filter(
        (p) => (!s.only || p.online) && p.name.toLowerCase().includes(s.query),
      )
      .sort(
        (a, b) =>
          order *
          (key === "name"
            ? a.name.localeCompare(b.name)
            : Number(a[key]) - Number(b[key])),
      );
    function cell(p, k) {
      if (k === "name")
        return `<button data-id="${p.id}">${esc(p.name)}</button>`;
      if (k === "online") return p.online ? "Actif" : "Inactif";
      if (k === "seen") return date(p.seen);
      if (k === "gain" || k === "yield")
        return sign(p[k]) + (k === "yield" ? " %" : "");
      return ["base", "dynamic"].includes(k) ? percent(p[k]) : fmt(p[k]);
    }
    q(".roster").innerHTML = `<table><thead><tr>${Object.entries(columns)
      .map(
        ([k, v]) =>
          `<th><button data-sort="${k}">${v}${key === k ? (order === 1 ? " ↑" : " ↓") : ""}</button></th>`,
      )
      .join("")}</tr></thead><tbody>${filtered
      .map(
        (p) =>
          `<tr>${Object.keys(columns)
            .map((k) => `<td>${cell(p, k)}</td>`)
            .join("")}</tr>`,
      )
      .join("")}</tbody></table>`;
    const p = ps.find((x) => x.id === s.id),
      h = p?.hand;
    const left = q(".detail .scroll")?.scrollLeft || 0;
    q(".detail").innerHTML = p
      ? `<h3>${esc(p.name)} · ${fmt(p.balance)} $ · RC ${p.rc} · TC ${fmt(p.tc)}</h3>
   <p>${h ? (h.parts || [h]).map((a) => a.cards.map(rank).join(" ")).join(" / ") + " · Croupier " + h.dealer.map(rank).join(" ") : "Aucune main"}</p>
   ${chart([p], r.capital)}<div class="scroll"><table><tr>${fields
     .slice(1)
     .map((f) => "<th>" + f + "</th>")
     .join("")}</tr>${history(p, rank)
     .reverse()
     .map(
       (row) =>
         "<tr>" +
         row
           .slice(1)
           .map((v) => "<td>" + esc(v) + "</td>")
           .join("") +
         "</tr>",
     )
     .join("")}</table></div>`
      : "";
    if (p) q(".detail .scroll").scrollLeft = left;
    const select = q("select");
    const opts =
      '<option value="">Tous les étudiants</option><option value="mean">Moyenne du groupe</option>' +
      ps.map((p) => `<option value="${p.id}">${esc(p.name)}</option>`).join("");
    if (s.opts !== opts) {
      select.innerHTML = opts;
      s.opts = opts;
      select.value = s.selection;
    }
    q(".graphs").innerHTML =
      `<div>${chart(ps, r.capital, s.selection)}</div><div><h3>Distribution des gains et pertes</h3>${histogram(ps)}</div><div><h3>Résultats des mains</h3>${bars(["Gagnées", "Perdues", "Nulles"], results)}</div><div><h3>Respect des stratégies</h3>${bars(
        ["Base", "Dynamique"],
        ["base", "dynamic"].map((k) => compliance(ds, k)),
      )}</div>`;
  }
  return update;
}
