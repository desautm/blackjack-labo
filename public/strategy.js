export const actions = { hit: "Tirer", stand: "Rester", split: "Séparer" };
export const modes = {
  base: "Base",
  dynamic: "Dynamique",
  compare: "Comparaison",
};
const tabs = { hard: "Mains dures", soft: "Mains souples", pairs: "Paires" };
const cols = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];
const badge = (x) =>
  x?.action
    ? `<b class="badge ${x.action}">${actions[x.action]}${x.approx ? " ≈" : ""}</b>`
    : "—";
export const ev = (x) =>
  Object.entries(x?.ev || {})
    .map(
      ([a, n]) =>
        actions[a] +
        (a === "split" ? " ≈ " : " ") +
        n.toFixed(5).replace(".", ","),
    )
    .join(" · ");
let choice,
  tab = "hard",
  expanded = false,
  version = 0;
export function visibility() {
  return {
    shown: document.querySelector("#strategyMode")?.value,
    expect: expanded,
    highlight: !!document.querySelector("#recommend .badge"),
  };
}
export function strategy(p, api, previous) {
  const root = document.querySelector("#strategy"),
    r = p.config;
  const options = Object.keys(modes).filter(
    (k) =>
      r.strategy &&
      r[k] &&
      (k === "base" || r.showCount) &&
      (k !== "compare" || (r.base && r.dynamic)),
  );
  if (!options.length) return;
  if (!options.includes(choice)) choice = options[0];
  root.innerHTML = `<section><h2>Analyse par espérance</h2><button id="show">Afficher l’analyse</button><div id="strategyBody"></div></section>`;
  root.querySelector("#show").onclick = () => {
    if (body.childElementCount) return strategy(p, api);
    root.querySelector("#show").textContent = "Masquer l’analyse";
    load(true);
  };
  const body = root.querySelector("#strategyBody");
  async function load(auto, restore) {
    const id = ++version,
      kinds = choice === "compare" ? ["base", "dynamic"] : [choice];
    const stale = () => version !== id || !body.isConnected;
    body.innerHTML = `<label>Mode<select id="strategyMode">${options.map((k) => `<option value="${k}" ${choice === k ? "selected" : ""}>${modes[k]}</option>`).join("")}</select></label>
   <div id="recommend" aria-live="polite">Calcul en cours…</div>
   ${r.expect ? `<label><input type="checkbox" id="ev" ${expanded ? "checked" : ""}> Espérances en unités de mise initiale</label>` : ""}
   <nav id="tabs"></nav><p>Les mains du tableau sont représentatives au début de la distribution. La recommandation utilise vos cartes exactes. À 21, la main se termine automatiquement. Séparation estimée pour deux mains indépendantes. La meilleure décision peut être perdante.</p>
   <div id="grid">Calcul du tableau…</div>
   <p>${Object.keys(actions)
     .map(
       (a) =>
         `<span class="badge ${a}">${actions[a][0]} · ${actions[a]}</span>`,
     )
     .join(" ")} <span class="badge none">— Indisponible</span></p>`;
    // Réserver la place des tableaux pendant le calcul asynchrone.
    const placeholder = body.querySelector("#grid");
    if (restore) placeholder.style.minHeight = restore.height + "px";
    body.querySelector("select").onchange = (e) => {
      choice = e.target.value;
      load(false);
    };
    if (r.expect)
      body.querySelector("#ev").onchange = (e) => {
        expanded = e.target.checked;
        body.classList.toggle("expanded", expanded);
      };
    body.classList.toggle("expanded", expanded);
    const get = (t) =>
      Promise.all(
        kinds.map((kind) =>
          api("advice", { kind, tab: t, compare: kinds.length === 2 }),
        ),
      );
    try {
      const current =
        r.highlight && p.hand && !p.hand.done ? await get("current") : [];
      if (stale()) return;
      const here = current[0];
      if (auto && here) tab = here.tab;
      body.querySelector("#recommend").innerHTML = here
        ? `<p>Votre main <strong>${here.total}</strong> · Croupier <strong>${here.up === 1 ? "A" : here.up}</strong></p>` +
          current
            .map(
              (x, i) =>
                `<p>${modes[kinds[i]]} · Décision recommandée ${badge(x.result)}<span class="values">${ev(x.result)}</span></p>`,
            )
            .join("")
        : "";
      const nav = body.querySelector("#tabs");
      nav.innerHTML = Object.entries(tabs)
        .map(
          ([k, v]) =>
            `<button aria-pressed="${tab === k}" data-tab="${k}">${v}</button>`,
        )
        .join("");
      nav.onclick = (e) => {
        if (e.target.dataset.tab) {
          tab = e.target.dataset.tab;
          load(false);
        }
      };
      const tables = await get(tab);
      if (stale()) return;
      let differences = 0;
      const grids = tables
        .map((rows, k) => {
          const different = (i, j) =>
            tables.length === 2 &&
            tables.every((t) => t[i].cells[j]?.action) &&
            tables[0][i].cells[j].action !== tables[1][i].cells[j].action;
          return `<div class="scroll"><h3>${modes[kinds[k]]}</h3><table class="matrix"><thead><tr><th>Main</th>${cols.map((v) => `<th class="${here?.up === v ? "axis" : ""}">${v === 1 ? "A" : v}</th>`).join("")}</tr></thead><tbody>${rows
            .map(({ label, cells }, i) => {
              const row = here?.tab === tab && here.row === i;
              return `<tr><th class="${row ? "axis" : ""}">${label}</th>${cells
                .map((x, j) => {
                  const diff = different(i, j),
                    col = here?.up === cols[j];
                  if (diff && !k) differences++;
                  return `<td class="${x?.action || "none"} ${diff ? "diff" : ""} ${col || row ? "lit" : ""} ${col && row ? "focus" : ""}"><button data-cell="${k},${i},${j}" aria-label="${label} contre ${cols[j] === 1 ? "A" : cols[j]} · ${actions[x?.action] || "Indisponible"}">${actions[x?.action]?.[0] || "—"}</button></td>`;
                })
                .join("")}</tr>`;
            })
            .join("")}</tbody></table></div>`;
        })
        .join("");
      const grid = body.querySelector("#grid");
      grid.innerHTML =
        (tables.length === 2
          ? `<p>${differences} différence(s) en orange parmi les cases calculées</p>`
          : "") +
        `<div class="grids">${grids}</div><p id="inspect" aria-live="polite">${r.expect ? "Sélectionnez une case pour consulter ses espérances." : ""}</p>`;
      if (restore)
        grid.querySelectorAll(".scroll").forEach((node, i) => {
          node.scrollLeft = restore.offsets[i] ?? 0;
        });
      grid.onclick = (e) => {
        if (!e.target.dataset.cell) return;
        const [, i, j] = e.target.dataset.cell.split(",");
        grid.querySelector("#inspect").innerHTML = tables
          .map(
            (t, k) =>
              `<p>${modes[kinds[k]]} · ${t[i].label} contre ${cols[j] === 1 ? "A" : cols[j]} ${badge(t[i].cells[j])} ${ev(t[i].cells[j])}</p>`,
          )
          .join("");
      };
    } catch (e) {
      if (!stale()) body.querySelector("#grid").textContent = e.message;
    } finally {
      placeholder.style.minHeight = "";
    }
  }
  if (previous) {
    root.querySelector("#show").textContent = "Masquer l’analyse";
    load(false, previous);
  }
}
