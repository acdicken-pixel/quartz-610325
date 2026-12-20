// Small SVG chart helpers for dpr/party.html, in the same style as the DPR page's chart:
// recessive grid, thin marks with 4 px rounded data ends, 2 px surface gaps between stacked
// segments, and a hover tooltip on every mark. Colours come from CSS variables (--s1..--s8).
(function () {
  "use strict";
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt0 = v => (Math.abs(v) >= 100 ? v.toFixed(0) : v.toFixed(1));

  function niceMax(v) {
    if (v <= 0) return 1;
    const p = 10 ** Math.floor(Math.log10(v)), n = v / p;
    return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 3 ? 3 : n <= 4 ? 4 : n <= 5 ? 5 : n <= 6 ? 6 : n <= 8 ? 8 : 10) * p;
  }

  // Bar with rounded corners on one end only (the data end), anchored at the baseline.
  function barPath(x, y, w, h, end, r = 4) {
    if (w <= 0 || h <= 0) return "";
    r = Math.min(r, end === "top" ? w / 2 : h / 2, end === "top" ? h : w);
    if (end === "top") return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
    if (end === "right") return `M${x},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h - r}Q${x + w},${y + h} ${x + w - r},${y + h}H${x}Z`;
    return `M${x},${y}h${w}v${h}h${-w}Z`;
  }

  // Tooltip shared by a chart container.
  function tip(el) {
    let t = el.querySelector(".tip");
    if (!t) { t = document.createElement("div"); t.className = "tip"; el.appendChild(t); }
    return {
      show(html, evt) {
        t.innerHTML = html; t.style.opacity = 1;
        const box = el.getBoundingClientRect();
        let x = evt.clientX - box.left + 14, y = evt.clientY - box.top + 14;
        if (x + t.offsetWidth > box.width) x = Math.max(0, evt.clientX - box.left - t.offsetWidth - 14);
        t.style.left = x + "px"; t.style.top = y + "px";
      },
      hide() { t.style.opacity = 0; },
    };
  }
  function wire(el, svgHtml, tips) {
    el.innerHTML = svgHtml;
    const tt = tip(el);
    el.querySelectorAll("[data-tip]").forEach(node => {
      const html = tips[Number(node.dataset.tip)];
      node.addEventListener("mousemove", e => tt.show(html, e));
      node.addEventListener("mouseleave", () => tt.hide());
    });
  }
  const row = (sw, name, val) => `<div class="row"><span>${sw ? `<span class="sw" style="background:${sw}"></span>` : ""}${esc(name)}</span><b>${val}</b></div>`;

  // Vertical stacked columns: categories along x, series stacked.
  //   data: { categories, series: [{ name, color, values, notes?, details? }] }, opts: { format }
  //   notes[i]: a short line under that series in the column's tooltip (e.g. why it's zero);
  //   details[i]: HTML for the tooltip of that series' own segment.
  function stackedColumns(el, data, opts = {}) {
    const f = opts.format || fmt0;
    const W = 640, H = 240, L = 44, B = 26, T = 10, Rm = 8;
    const totals = data.categories.map((_, i) => data.series.reduce((s, x) => s + Math.max(0, x.values[i] || 0), 0));
    const max = niceMax(Math.max(...totals) * 1.05);
    const y = v => T + (H - T - B) * (1 - v / max);
    const band = (W - L - Rm) / data.categories.length, bw = Math.min(64, band * 0.5);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || "")}">`;
    for (let k = 0; k <= 4; k++) {
      const v = (max * k) / 4;
      svg += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${f(v)}</text>`;
    }
    const tips = [];
    data.categories.forEach((cat, i) => {
      const x = L + band * i + (band - bw) / 2;
      let base = 0;
      const live = data.series.filter(s => (s.values[i] || 0) > 0);
      const html = `<b>${esc(cat)}</b>` + data.series.map(s => row(s.color, s.name, f(s.values[i] || 0)) +
        (s.notes && s.notes[i] ? `<div class="note">${esc(s.notes[i])}</div>` : "")).join("") + row("", "Total", f(totals[i]));
      tips.push(html);
      const colTip = tips.length - 1;
      // The whole column is the hit target behind the segments (it explains the zeros too)...
      svg += `<rect x="${L + band * i}" y="${T}" width="${band}" height="${H - T - B}" fill="transparent" data-tip="${colTip}"/>`;
      live.forEach((s, j) => {
        const v = s.values[i], top = y(base + v), bottom = y(base);
        const h = Math.max(0, bottom - top - (j > 0 ? 2 : 0));
        // ...and each segment, on top, has its own tooltip: where that character's damage came from.
        let tip = colTip;
        if (s.details && s.details[i]) { tips.push(`<b>${esc(s.name)} · ${esc(cat)}</b>` + row(s.color, "Damage", f(v)) + s.details[i]); tip = tips.length - 1; }
        svg += `<path d="${barPath(x, top, bw, h, j === live.length - 1 ? "top" : "none")}" fill="${s.color}" data-tip="${tip}"/>`;
        base += v;
      });
      svg += `<text x="${x + bw / 2}" y="${y(totals[i]) - 6}" text-anchor="middle" font-size="11" fill="var(--ink-2)">${f(totals[i])}</text>`;
      svg += `<text x="${x + bw / 2}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--ink-2)">${esc(cat)}</text>`;
    });
    svg += `<line x1="${L}" x2="${W - Rm}" y1="${y(0)}" y2="${y(0)}" stroke="var(--axis)"/></svg>`;
    wire(el, svg, tips);
  }

  // Horizontal stacked bars, one per row, with an optional reference line (e.g. 100% of HP).
  //   data: { rows: [{ label, segs: [{ name, color, value }], note }] }, opts: { max, ref, format }
  function hbars(el, data, opts = {}) {
    const f = opts.format || fmt0;
    const rowH = 30, L = 132, Rm = 56, T = 6, W = 640;
    const H = T + data.rows.length * rowH + 22;
    const totals = data.rows.map(r => r.segs.reduce((s, x) => s + Math.max(0, x.value), 0));
    const max = opts.max || niceMax(Math.max(...totals, opts.ref ? opts.ref.value : 0) * 1.05);
    const x = v => L + (W - L - Rm) * (v / max);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || "")}">`;
    for (let k = 0; k <= 4; k++) {
      const v = (max * k) / 4;
      svg += `<line x1="${x(v)}" x2="${x(v)}" y1="${T}" y2="${H - 20}" stroke="var(--grid)"/><text x="${x(v)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--muted)">${f(v)}</text>`;
    }
    const tips = [];
    data.rows.forEach((r, i) => {
      const y0 = T + i * rowH + 6, bh = rowH - 12;
      // opts.groupSize: a separator line between groups of rows (e.g. each character's pair of bars).
      if (opts.groupSize && i > 0 && i % opts.groupSize === 0) {
        svg += `<line x1="8" x2="${W - 8}" y1="${T + i * rowH}" y2="${T + i * rowH}" stroke="var(--axis)"/>`;
      }
      const live = r.segs.filter(s => s.value > 0);
      tips.push(`<b>${esc(r.tipLabel || r.label)}</b>` + r.segs.filter(s => s.value).map(s => row(s.color, s.name, f(s.value))).join("") + (r.segs.length > 1 ? row("", "Total", f(totals[i])) : "") + (r.note ? `<div class="row"><span>${esc(r.note)}</span></div>` : ""));
      svg += `<text x="${L - 8}" y="${y0 + bh / 2 + 4}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(r.label)}</text>`;
      let base = 0;
      live.forEach((s, j) => {
        const x0 = x(base) + (j > 0 ? 2 : 0), w = Math.max(0, x(base + s.value) - x0);
        svg += `<path d="${barPath(x0, y0, w, bh, j === live.length - 1 ? "right" : "none")}" fill="${s.color}" data-tip="${i}"/>`;
        base += s.value;
      });
      svg += `<text x="${x(base) + 6}" y="${y0 + bh / 2 + 4}" font-size="11" fill="var(--ink-2)">${f(totals[i])}</text>`;
      svg += `<rect x="0" y="${T + i * rowH}" width="${W}" height="${rowH}" fill="transparent" data-tip="${i}"/>`;
    });
    if (opts.ref) {
      svg += `<line x1="${x(opts.ref.value)}" x2="${x(opts.ref.value)}" y1="${T}" y2="${H - 20}" stroke="var(--ink-2)" stroke-dasharray="4 3"/>`;
      svg += `<text x="${x(opts.ref.value) + 4}" y="${T + 10}" font-size="11" fill="var(--ink-2)">${esc(opts.ref.label)}</text>`;
    }
    svg += `<line x1="${L}" x2="${L}" y1="${T}" y2="${H - 20}" stroke="var(--axis)"/></svg>`;
    wire(el, svg, tips);
  }

  // Lines over rounds with markers; hover a round for all values.
  //   data: { xs: labels, series: [{ name, color, values, dash }] }, opts: { max, format }
  function lines(el, data, opts = {}) {
    const f = opts.format || fmt0;
    const W = 640, H = 220, L = 48, B = 26, T = 12, Rm = 36;
    const max = opts.max || niceMax(Math.max(...data.series.flatMap(s => s.values.filter(v => v !== null && v !== undefined))) * 1.05);
    const has = v => v !== null && v !== undefined;   // a null value: not there (a fight not played yet), the line breaks
    const n = data.xs.length;
    const x = i => L + (W - L - Rm) * (n > 1 ? i / (n - 1) : 0.5);
    const y = v => T + (H - T - B) * (1 - v / max);
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || "")}">`;
    for (let k = 0; k <= 4; k++) {
      const v = (max * k) / 4;
      svg += `<line x1="${L}" x2="${W - Rm}" y1="${y(v)}" y2="${y(v)}" stroke="var(--grid)"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${f(v)}</text>`;
    }
    data.xs.forEach((lab, i) => { svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="12" fill="var(--ink-2)">${esc(lab)}</text>`; });
    for (const s of data.series) {
      const runs = [[]];
      s.values.forEach((v, i) => { if (has(v)) runs[runs.length - 1].push(`${x(i)},${y(v)}`); else if (runs[runs.length - 1].length) runs.push([]); });
      for (const r of runs) if (r.length > 1) svg += `<polyline points="${r.join(" ")}" fill="none" stroke="${s.color}" stroke-width="2" ${s.dash ? 'stroke-dasharray="5 4"' : ""}/>`;
      s.values.forEach((v, i) => { if (has(v)) svg += `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${s.color}" stroke="var(--surface)" stroke-width="2"/>`; });
    }
    // A series shorter than the axis (a fight that ended early) shows "–" there.
    const tips = data.xs.map((lab, i) => `<b>${esc(lab)}</b>` + data.series.map(s => row(s.color, s.name, has(s.values[i]) ? f(s.values[i]) : "–")).join(""));
    data.xs.forEach((_, i) => {
      const half = (W - L - Rm) / Math.max(1, n - 1) / 2;
      svg += `<rect x="${x(i) - half}" y="${T}" width="${2 * half}" height="${H - T - B}" fill="transparent" data-tip="${i}"/>`;
    });
    svg += `<line x1="${L}" x2="${W - Rm}" y1="${y(0)}" y2="${y(0)}" stroke="var(--axis)"/></svg>`;
    wire(el, svg, tips);
  }

  // Tornado: each input's low and high result against the base value, widest first.
  //   items: [{ label, low, high, lowLabel, highLabel }], opts: { base, format }
  function tornado(el, items, opts = {}) {
    const f = opts.format || fmt0;
    const base = opts.base;
    const sorted = items.slice().sort((a, b) => Math.max(Math.abs(b.low - base), Math.abs(b.high - base)) - Math.max(Math.abs(a.low - base), Math.abs(a.high - base)));
    const rowH = 30, L = 190, Rm = 20, T = 18, W = 640;
    const H = T + sorted.length * rowH + 24;
    const span = Math.max(1e-9, ...sorted.flatMap(i => [Math.abs(i.low - base), Math.abs(i.high - base)])) * 1.15;
    const x = v => L + (W - L - Rm) * ((v - base + span) / (2 * span));
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || "")}">`;
    for (const k of [-1, -0.5, 0, 0.5, 1]) {
      const v = base + k * span / 1.15;
      svg += `<line x1="${x(v)}" x2="${x(v)}" y1="${T - 4}" y2="${H - 20}" stroke="${k === 0 ? "var(--ink-2)" : "var(--grid)"}"/><text x="${x(v)}" y="${H - 6}" text-anchor="middle" font-size="11" fill="var(--muted)">${f(v)}</text>`;
    }
    svg += `<text x="${x(base)}" y="${T - 6}" text-anchor="middle" font-size="11" fill="var(--ink-2)">base ${f(base)}</text>`;
    const tips = [];
    sorted.forEach((it, i) => {
      const y0 = T + i * rowH + 6, bh = rowH - 12;
      tips.push(`<b>${esc(it.label)}</b>` + row("", it.lowLabel, f(it.low)) + (it.highLabel ? row("", it.highLabel, f(it.high)) : "") + row("", "Base", f(base)));
      svg += `<text x="${L - 8}" y="${y0 + bh / 2 + 4}" text-anchor="end" font-size="12" fill="var(--ink)">${esc(it.label)}</text>`;
      for (const [v, lab] of [[it.low, it.lowLabel], [it.high, it.highLabel]]) {
        if (!lab || Math.abs(v - base) < 1e-9) continue;
        const up = v > base, x0 = up ? x(base) + 1 : x(v), w = Math.abs(x(v) - x(base)) - 1;
        svg += `<path d="${barPath(x0, y0, Math.max(0, w), bh, up ? "right" : "none")}" fill="${up ? "var(--s1)" : "var(--s2)"}" data-tip="${i}"/>`;
        svg += `<text x="${up ? x(v) + 5 : x(v) - 5}" y="${y0 + bh / 2 + 4}" text-anchor="${up ? "start" : "end"}" font-size="10.5" fill="var(--ink-2)">${esc(lab)}</text>`;
      }
      svg += `<rect x="0" y="${T + i * rowH}" width="${W}" height="${rowH}" fill="transparent" data-tip="${i}"/>`;
    });
    svg += `</svg>`;
    wire(el, svg, tips);
  }

  window.SIM = window.SIM || {};
  window.SIM.charts = { stackedColumns, hbars, lines, tornado, esc, niceMax };
})();
