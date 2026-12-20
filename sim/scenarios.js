// Party seats for dpr/party.html: each seat lists the builds that can sit in it, the first
// being the default: the sheets in builds/party_sheets.js, then the older hand-written builds
// (builds/party.js), kept for before/after. To try a build change, add a variant sheet and list
// its id under the seat; the page then shows it against a baseline.
(function () {
  "use strict";
  window.SIM = window.SIM || {};
  window.SIM.SEATS = [
    { label: "Jarrod", options: ["party-jarrod", "party-jarrod-champion", "party-jarrod-barbarian", "party-jarrod-glaive", "jarrod", "jarrod-champion", "jarrod-barbarian", "jarrod-glaive"] },
    { label: "Adam", options: ["party-adam", "adam"] },
    { label: "Dem", options: ["party-dem", "party-dem-warlock", "dem", "dem-warlock"] },
    { label: "Blu", options: ["party-blu", "blu", "ref-warlock", "ref-wizard", "ref-fighter", "ref-paladin"] },
    { label: "Alex", options: ["party-alex", "alex", "ref-wizard", "ref-warlock", "ref-fighter", "ref-paladin"] },
  ];
  // A sixth seat (Adam, 7 Nov 2026: parties of 2 to 6): the party page shows only as many seats as the party has.
  window.SIM.SEATS.push({ label: "Seat 6", options: ["tpl-fighter-feats"] });   // package T, F2: the feat twin (was tpl-fighter)
  window.SIM.MIN_SEATS = 2;
  // Saved characters (builds/saved_sheets.js) and class template examples (builds/sheets.js) can sit in any seat,
  // and so can every seat's own characters, so a seat can be removed from the middle of the party: each seat keeps
  // its own default first.
  const saved = window.DPR_SAVED ? window.DPR_SAVED.list().map(s => s.id) : [];
  const templates = (window.DPR_SHEETS || []).filter(s => !s.hidden).map(s => s.id);
  // Package T (F3): the retired featless templates stay valid in a seat, so a saved party holding one still loads and runs; the seat
  // menus show one only while it's sitting there (SIM.RETIRED).
  window.SIM.RETIRED = new Set((window.DPR_SHEETS || []).filter(s => s.retired).map(s => s.id));
  templates.push(...window.SIM.RETIRED);
  const own = [...new Set(window.SIM.SEATS.flatMap(s => s.options))];
  for (const seat of window.SIM.SEATS) seat.options = [...new Set(seat.options.concat(own, saved, templates))];
})();
