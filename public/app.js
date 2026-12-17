import { actions, strategy, visibility } from "./strategy.js";
import { conseiller, chartState } from "./strategie.js";
import { dashboard, checks } from "./dashboard.js";
import { watch } from "./live.js";
let controller, current;
function startStudent(p) {
  student(p);
  const signal = controller.signal;
  watch(
    controller,
    st,
    async () => {
      if (busy) return;
      const previous = current;
      const next = await api("state");
      if (
        signal.aborted ||
        busy ||
        previous !== current ||
        JSON.stringify(next) === JSON.stringify(current)
      )
        return;
      const bet = document.querySelector("#bet")?.value;
      student(next);
      if (bet && document.querySelector("#bet"))
        document.querySelector("#bet").value = bet;
    },
    error,
    15000,
  );
}
const app = document.querySelector("#app");
let mode = "student",
  st = localStorage.getItem("bj-st") || "",
  tt = sessionStorage.getItem("bj-tt") || "",
  busy = false,
  rooms = [];
const esc = (x) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const num = (x) => Number(x).toFixed(2);
const rank = (c) =>
  c ? ["", "A", 2, 3, 4, 5, 6, 7, 8, 9, 10, "V", "D", "R"][c.r] + c.s : "▧";
const cards = (a) =>
  a
    .map(
      (c) =>
        `<span class="card ${!c ? "back" : ["♥", "♦"].includes(c.s) ? "red" : ""}">${rank(c)}</span>`,
    )
    .join("");
async function api(a, b = {}) {
  let r = await fetch("/api/" + a, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: mode === "student" ? st : tt,
    },
    body: JSON.stringify(b),
  });
  let j = await r.json();
  if (j?.error) throw Error(j.error);
  return j;
}
function error(e) {
  if (e.message === "Connexion enseignant requise") {
    tt = "";
    sessionStorage.removeItem("bj-tt");
    render();
    return;
  }
  if (e.message === "Session inconnue" && st) {
    st = "";
    localStorage.removeItem("bj-st");
    render();
    return;
  }
  let p = document.querySelector("#error");
  if (p) p.textContent = e.message;
  else alert(e.message);
}
function form(id, fn) {
  document.querySelector("#" + id).onsubmit = async (e) => {
    e.preventDefault();
    try {
      await fn(Object.fromEntries(new FormData(e.target)));
    } catch (e) {
      error(e);
    }
  };
}
function student(p) {
  if (mode !== "student" || !st) return;
  delete p.token;
  current = p;
  const percent = p.count
    ? (100 * p.count.remaining) / (52 * p.config.decks)
    : 0;
  let h = p.hand;
  const previous = app.querySelector(".student-strategy");
  const scroll = previous?.scrollTop ?? 0;
  const charts = chartState(previous?.querySelector("#advisor details"));
  const grid = previous?.querySelector("#grid");
  const analysis = grid && {
    height: grid.offsetHeight,
    offsets: [...grid.querySelectorAll(".scroll")].map(
      (node) => node.scrollLeft,
    ),
  };
  app.innerHTML = `<div class="student-layout">
  <div class="student-game">
  <button id="strategy-toggle" aria-expanded="false" aria-controls="tools">Stratégie</button>
  <section><h2>${esc(p.config.title)}</h2><div class="stats"><div>Solde virtuel<strong>${num(p.balance)}</strong></div><div>Mains jouées<strong>${p.played}</strong></div><div>${h && !h.done ? "Mise engagée" : "Mise de référence"}<strong>${h && !h.done ? h.bet * (h.parts?.length || 1) : p.config.bet}</strong></div></div></section><section class="felt"><h3>Croupier</h3><div class="cards">${cards(h?.dealer || [])}</div>${(h?.parts || [{ cards: h?.cards || [] }]).map((x, i) => `<div class="subhand ${h?.parts?.length > 1 && !h.done && i === (h.active || 0) ? "active" : ""}"><h3>${h?.parts?.length > 1 ? "Main " + (i + 1) : "Votre main"}</h3><div class="cards">${cards(x.cards)}</div>${x.gain !== undefined ? `<p>Résultat : ${num(x.gain)}</p>` : x.done ? "Terminée" : ""}</div>`).join("")}<p>${h?.done ? (h.gain > 0 ? "Gain : +" : h.gain < 0 ? "Perte : " : "Égalité : ") + num(h.gain) : h ? "À vous de jouer" : "Prêt à jouer"}</p></section><div class="actions">${!h || h.done ? `<label class="bet-input">Mise virtuelle<input id="bet" type="number" min="1" max="${Math.floor(p.balance)}" step="1" value="${Math.min(Math.floor(p.balance), h?.bet || p.config.bet)}"></label><button data-action="deal" ${p.balance < 1 ? "disabled" : ""}>Distribuer</button>` : `<button data-action="hit">Tirer</button><button data-action="stand">Rester</button>${p.canSplit ? '<button data-action="split">Séparer</button>' : ""}`}</div><p id="error" class="error"></p>
  <section><details id="past"><summary>Historique des mains (${p.played})</summary><div class="scroll"></div><nav></nav></details></section>
  <button id="leave">Changer de session</button>
  </div>
  <aside class="student-strategy" id="tools" aria-label="Outils stratégiques">
    ${p.count ? `<section><h2>Sabot</h2><p>Compte courant : ${p.count.rc} · Compte réel : <b>${num(p.count.tc)}</b> · Paquets initiaux : ${p.config.decks}</p><p>${p.count.remaining} cartes · ≈ ${num(p.count.decks)} paquets · ${num(percent)} %</p><progress aria-label="Sabot restant" value="${percent}" max="100"></progress></section>` : ""}
    <div id="advisor"></div>
    <div id="strategy"></div>
  </aside></div>`;
  const tools = app.querySelector("#tools");
  conseiller(tools.querySelector("#advisor"), p, charts);
  strategy(p, api, analysis);
  const toggle = app.querySelector("#strategy-toggle");
  if (!tools.querySelector("section")) {
    tools.remove();
    toggle.remove();
  } else {
    function drawer(open) {
      tools.classList.toggle("is-open", open);
      toggle.setAttribute("aria-expanded", String(open));
      toggle.textContent = open ? "Fermer la stratégie" : "Stratégie";
    }
    drawer(!!previous?.classList.contains("is-open"));
    toggle.onclick = () => drawer(!tools.classList.contains("is-open"));
    app.querySelector(".student-layout").onkeydown = (event) => {
      if (event.key === "Escape" && tools.classList.contains("is-open")) {
        drawer(false);
        toggle.focus();
      }
    };
    tools.scrollTop = scroll;
  }
  const past = document.querySelector("#past");
  async function page(offset) {
    const node = past.querySelector(".scroll");
    node.textContent = "Chargement…";
    try {
      const { items, more } = await api("history", { offset });
      node.innerHTML = items.length
        ? `<table><thead><tr><th>Main</th><th>Vos cartes</th><th>Croupier</th><th>Décisions</th><th>Mise</th><th>Gain</th><th>Capital</th></tr></thead><tbody>${items.map((x) => `<tr><td>${x.round} / ${x.part}</td><td>${x.cards.map(rank).join(" ")}</td><td>${x.dealer.map(rank).join(" ")}</td><td>${x.actions.map((a) => `<span class="badge ${a}">${actions[a]}</span>`).join(" ")}</td><td>${num(x.bet)}</td><td class="${x.gain > 0 ? "positive" : "red"}">${x.gain > 0 ? "+" : ""}${num(x.gain)}</td><td>${num(x.balance)}</td></tr>`).join("")}</tbody></table>`
        : "Aucune main terminée.";
      const nav = past.querySelector("nav");
      nav.replaceChildren();
      for (const [label, target] of [
        ["Plus récentes", offset - 25],
        ["Plus anciennes", more ? offset + 25 : -1],
      ]) {
        if (target < 0) continue;
        const button = document.createElement("button");
        button.textContent = label;
        button.onclick = () => page(target);
        nav.append(button);
      }
    } catch (e) {
      node.textContent = e.message;
    }
  }
  past.ontoggle = () => {
    if (past.open) page(0);
  };
  document.querySelectorAll("[data-action]").forEach(
    (b) =>
      (b.onclick = async () => {
        if (busy) return;
        busy = true;
        b.disabled = true;
        try {
          student(
            await api(
              b.dataset.action,
              b.dataset.action === "deal"
                ? { bet: document.querySelector("#bet").value }
                : visibility(),
            ),
          );
        } catch (e) {
          error(e);
          b.disabled = false;
        } finally {
          busy = false;
        }
      }),
  );
  document.querySelector("#leave").onclick = () => {
    st = "";
    localStorage.removeItem("bj-st");
    render();
  };
}
function teacher() {
  app.innerHTML = `<section><h2>Créer une activité</h2><form id="create"><label>Nom<input name="title" required></label><label>Capital virtuel<input type="number" name="capital" value="100" min="1" required></label><label>Mise initiale proposée<input type="number" name="bet" value="10" min="1" required></label><label>Nombre de jeux<select name="decks">${[1, 2, 4, 6, 8].map((n) => `<option ${n === 6 ? "selected" : ""}>${n}</option>`)}</select></label>${checks({ base: true, highlight: true })}<button>Créer</button></form><p id="error" class="error"></p></section><section><h2>Activités et résultats</h2><button id="refresh">Actualiser</button><div id="rooms"></div></section>`;
  const el = document.querySelector("#rooms");
  rooms = [];
  const update = dashboard(el, rooms, api, esc, rank, error);
  const refresh = watch(
    controller,
    tt,
    async (full) => {
      const cursors = full
        ? {}
        : Object.fromEntries(
            rooms.flatMap((r) =>
              r.players.map((p) => [
                p.id,
                [p.history.length, p.decisions.length],
              ]),
            ),
          );
      const data = await api("rooms", { cursors });
      if (el.isConnected) update(data);
    },
    error,
    8000,
  );
  form("create", async (b) => {
    await api("create", b);
    refresh();
  });
  document.querySelector("#refresh").onclick = () => refresh(true);
}
async function render() {
  controller?.abort();
  controller = new AbortController();
  const signal = controller.signal;
  try {
    if (mode === "student") {
      if (st) {
        const p = await api("state");
        if (!signal.aborted) startStudent(p);
        return;
      }
      app.innerHTML =
        '<section><h1>Rejoindre une activité</h1><form id="join"><label>Code de classe<input name="code" required></label><label>Identifiant étudiant<input name="name" required></label><button>Rejoindre</button></form><p id="error" class="error"></p></section>';
      form("join", async (b) => {
        let p = await api("join", b);
        st = p.token;
        localStorage.setItem("bj-st", st);
        if (!signal.aborted) startStudent(p);
      });
    } else {
      if (tt) {
        teacher();
        return;
      }
      app.innerHTML =
        '<section><h1>Portail enseignant</h1><form id="login"><label>Mot de passe<input type="password" name="password" required></label><button>Connexion</button></form><p id="error" class="error"></p></section>';
      form("login", async (b) => {
        tt = (await api("login", b)).token;
        sessionStorage.setItem("bj-tt", tt);
        teacher();
      });
    }
  } catch (e) {
    if (!signal.aborted) error(e);
  }
}
document.querySelector("#student").onclick = () => {
  mode = "student";
  render();
};
document.querySelector("#teacher").onclick = () => {
  mode = "teacher";
  render();
};
render();
