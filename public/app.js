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
  if (j.error) throw Error(j.error);
  return j;
}
function error(e) {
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
  let h = p.hand;
  app.innerHTML = `<section><h2>${esc(p.config.title)}</h2><div class="stats"><div>Solde virtuel<strong>${num(p.balance)}</strong></div><div>Mains jouées<strong>${p.played}</strong></div><div>Mise de référence<strong>${p.config.bet}</strong></div></div>${p.count ? `<p>Compte courant : ${p.count.rc} · Compte réel : <b>${num(p.count.tc)}</b> · Jeux restants : ${num(p.count.decks)}</p>` : ""}</section><section class="felt"><h3>Croupier</h3><div class="cards">${cards(h?.dealer || [])}</div>${(h?.parts || [{ cards: h?.cards || [] }]).map((x, i) => `<div class="subhand ${h?.parts?.length > 1 && !h.done && i === (h.active || 0) ? "active" : ""}"><h3>${h?.parts?.length > 1 ? "Main " + (i + 1) : "Votre main"}</h3><div class="cards">${cards(x.cards)}</div>${x.gain !== undefined ? `<p>Résultat : ${num(x.gain)}</p>` : x.done ? "Terminée" : ""}</div>`).join("")}<p>${h?.done ? (h.gain > 0 ? "Gain : +" : h.gain < 0 ? "Perte : " : "Égalité : ") + num(h.gain) : h ? "À vous de jouer" : "Prêt à jouer"}</p></section><div class="actions">${!h || h.done ? `<label class="bet-input">Mise virtuelle<input id="bet" type="number" min="1" max="${Math.floor(p.balance)}" step="1" value="${Math.min(Math.floor(p.balance), h?.bet || p.config.bet)}"></label><button data-action="deal" ${p.balance < 1 ? "disabled" : ""}>Distribuer</button>` : `<button data-action="hit">Tirer</button><button data-action="stand">Rester</button>${p.canSplit ? '<button data-action="split">Séparer</button>' : ""}`}</div><p id="error" class="error"></p><button id="leave">Changer de session</button>`;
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
                : {},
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
  app.innerHTML = `<section><h2>Créer une activité</h2><form id="create"><label>Nom<input name="title" required></label><label>Capital virtuel<input type="number" name="capital" value="1000" min="1" required></label><label>Mise initiale proposée<input type="number" name="bet" value="10" min="1" required></label><label>Nombre de jeux<select name="decks">${[1, 2, 4, 6, 8].map((n) => `<option ${n === 6 ? "selected" : ""}>${n}</option>`)}</select></label><label><input type="checkbox" name="showCount"> Afficher les comptes aux étudiants</label><button>Créer</button></form><p id="error" class="error"></p></section><section><h2>Activités et résultats</h2><button id="refresh">Actualiser</button><div id="rooms"></div></section>`;
  form("create", async (b) => {
    await api("create", b);
    await refresh();
  });
  document.querySelector("#refresh").onclick = () => refresh().catch(error);
  refresh().catch(error);
}
function csv(r) {
  let rows = [
    [
      "Étudiant",
      "Main",
      "Sous-main",
      "Cartes",
      "Croupier",
      "RC initial",
      "TC initial",
      "Jeux restants",
      "Mise",
      "Gain",
      "Solde",
      "Décisions",
    ],
  ];
  for (let p of r.players)
    p.history.forEach((h, i) =>
      rows.push([
        p.name,
        h.round ?? i + 1,
        h.part ?? 1,
        h.cards.map(rank).join(" "),
        h.dealer.map(rank).join(" "),
        h.start.rc,
        num(h.start.tc),
        num(h.start.decks),
        h.bet,
        h.gain,
        h.balance,
        h.actions.join(" "),
      ]),
    );
  let text = rows
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            String(v)
              .replace(/^[=+@-](?=\D)/, "'$&")
              .replaceAll('"', '""') +
            '"',
        )
        .join(";"),
    )
    .join("\r\n");
  let u = URL.createObjectURL(
    new Blob(["\ufeff" + text], { type: "text/csv" }),
  );
  let a = document.createElement("a");
  a.href = u;
  a.download = r.code + ".csv";
  a.click();
  URL.revokeObjectURL(u);
}
async function refresh() {
  rooms = await api("rooms");
  let el = document.querySelector("#rooms");
  if (!el) return;
  el.innerHTML = rooms
    .map(
      (r, i) =>
        `<section><h3>${esc(r.title)} — ${r.code}</h3><p>${r.decks} jeux · Capital ${r.capital} · ${r.players.length} étudiants</p><label><input type="checkbox" data-toggle="${i}" ${r.showCount ? "checked" : ""}> Afficher les comptes</label><button data-csv="${i}">Exporter CSV</button>${r.players.map((p) => `<details><summary>${esc(p.name)} · ${p.history.length} mains · Solde ${num(p.balance)} · TC actuel ${num(p.count.tc)}</summary><div class="scroll"><table><thead><tr><th>Main</th><th>Cartes</th><th>Croupier</th><th>RC initial</th><th>TC initial</th><th>Mise</th><th>Gain</th><th>Solde</th></tr></thead><tbody>${p.history.map((h, j) => `<tr><td>${h.round ?? j + 1}${h.split ? " / " + h.part : ""}</td><td>${h.cards.map(rank).join(" ")}</td><td>${h.dealer.map(rank).join(" ")}</td><td>${h.start.rc}</td><td>${num(h.start.tc)}</td><td>${h.bet}</td><td>${h.gain}</td><td>${h.balance}</td></tr>`).join("")}</tbody></table></div></details>`).join("")}</section>`,
    )
    .join("");
  el.querySelectorAll("[data-csv]").forEach(
    (b) => (b.onclick = () => csv(rooms[b.dataset.csv])),
  );
  el.querySelectorAll("[data-toggle]").forEach(
    (b) =>
      (b.onchange = () =>
        api("toggle", {
          code: rooms[b.dataset.toggle].code,
          showCount: b.checked,
        }).catch(error)),
  );
}
async function render() {
  try {
    if (mode === "student") {
      if (st) {
        student(await api("state"));
        return;
      }
      app.innerHTML =
        '<section><h1>Rejoindre une activité</h1><form id="join"><label>Code de classe<input name="code" required></label><label>Identifiant étudiant<input name="name" required></label><button>Rejoindre</button></form><p id="error" class="error"></p></section>';
      form("join", async (b) => {
        let p = await api("join", b);
        st = p.token;
        localStorage.setItem("bj-st", st);
        student(p);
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
    st = "";
    localStorage.removeItem("bj-st");
    error(e);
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
