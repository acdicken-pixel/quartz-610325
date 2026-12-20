// The progress panel (Adam, 5 Dec 2026, P3 and C13): pinned to the bottom-right corner while anything runs, on the party
// and Compare pages; gone when nothing does. Two ways to feed it:
//   DPR_DOCK.watchPool(label, onStop): follows SIM_POOL's tasks (the party page's Run fights: the heatmap's cells and the day),
//   from three tasks up, so one fight's detail doesn't flash it;
//   DPR_DOCK.set({ title, value, max, text, waiting, onStop }) / DPR_DOCK.set(null): a page's own progress (a sweep's
//   levels, the queue behind it), which wins over the pool's while set.
window.DPR_DOCK = (() => {
  let el = null, own = null, pool = null, poolLabel = "Fights played", poolStop = null, hideTimer = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function make() {
    if (el) return el;
    const css = document.createElement("style");
    css.textContent = `#dpDock { position: fixed; right: 16px; bottom: 16px; z-index: 50; width: min(340px, calc(100vw - 32px)); background: var(--surface, #fff);
      color: var(--ink, #111); border: 1px solid var(--ring, #ccc); border-radius: 12px; padding: 10px 12px; box-shadow: 0 6px 24px rgba(0,0,0,0.18); font-size: 13px; line-height: 1.4; }
      #dpDock[hidden] { display: none; } #dpDock .t { font-weight: 600; margin-bottom: 4px; display: flex; gap: 8px; align-items: baseline; }
      #dpDock .t span { flex: 1; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      #dpDock .bar { height: 8px; border-radius: 999px; background: var(--grid, rgba(128,128,128,0.25)); overflow: hidden; margin: 4px 0; }
      #dpDock .bar i { display: block; height: 100%; border-radius: 999px; background: var(--s1, #2a6fdb); transition: width 0.3s; }
      #dpDock .m { color: var(--muted, #666); font-size: 12px; } #dpDock button { font: inherit; font-size: 12px; padding: 2px 10px; border-radius: 8px;
      border: 1px solid var(--ring, #ccc); background: var(--surface, #fff); color: var(--ink, #111); cursor: pointer; }`;
    document.head.appendChild(css);
    el = document.createElement("div");
    el.id = "dpDock"; el.hidden = true; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    document.body.appendChild(el);
    el.addEventListener("click", e => {
      if (!e.target.closest("[data-stop]")) return;
      const f = own ? own.onStop : poolStop;
      if (f) f();
    });
    return el;
  }
  function draw() {
    const d = make();
    const v = own || (pool && pool.planned >= 3 ? { title: poolLabel, value: pool.done, max: pool.planned, text: `${pool.done} of ${pool.planned} fights and passes played`, onStop: poolStop } : null);
    clearTimeout(hideTimer);
    if (!v) { hideTimer = setTimeout(() => { d.hidden = true; }, 600); return; }
    const w = v.max > 0 ? Math.max(2, Math.min(100, (100 * v.value) / v.max)) : 2;
    d.innerHTML = `<div class="t"><span title="${esc(v.title)}">${esc(v.title)}</span>${v.onStop ? `<button type="button" data-stop>Stop</button>` : ""}</div>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="${v.max}" aria-valuenow="${v.value}"><i style="width:${w}%"></i></div>
      <div class="m">${esc(v.text || "")}</div>${v.waiting && v.waiting.length ? `<div class="m">Waiting: ${esc(v.waiting.join(", "))}</div>` : ""}`;
    d.hidden = false;
  }
  return {
    watchPool(label, onStop) {
      poolLabel = label || poolLabel; poolStop = onStop || null;
      if (window.SIM_POOL && SIM_POOL.progress && !pool) { pool = { planned: 0, done: 0 }; SIM_POOL.progress(p => { pool = p; draw(); }); }
    },
    set(v) { own = v; draw(); },
  };
})();
