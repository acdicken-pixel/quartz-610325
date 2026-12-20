// The calibration sweep on calibrate.html, condensed to data/calibration_baseline.json's format.
const want = ["yardstick", "real", "templates", "yardstick2", "yardstick6"];
document.querySelectorAll("[data-party]").forEach(x => { x.checked = want.includes(x.dataset.party); });
document.getElementById("run").click();
let last = "";
await new Promise(res => { const c = setInterval(() => { const s = document.getElementById("status").textContent; if (s !== last) { last = s; log(s); } if (window.CAL && window.CAL.minutes) { clearInterval(c); res(); } }, 2000); });
const r1 = v => Math.round(v * 10) / 10, C = window.DPR_CALIBRATION, out = { minutes: Math.round(window.CAL.minutes), parties: {} };
for (const [pk, byL] of Object.entries(window.CAL.results)) {
  const levels = {};
  for (const [L, x] of Object.entries(byL)) levels[L] = {
    day: x.day.map(f => [f.difficulty, r1(f.removed), r1(f.avg), r1(f.worst), f.verdict ? f.verdict.call : null]),
    mixed: ["low", "moderate", "high"].map(d => { const c = x.cells.find(c => c.t === "mixed" && c.d === d); return [r1(c.removed), r1(c.avg), r1(c.worst)]; }),
    anyDown: x.anyDown.map(v => Math.round(v)),
  };
  out.parties[pk] = { seats: C.PARTIES[pk].seats, levels };
}
return out;
