// combos.js — the systems that reward yard layout and punish neglect:
// chain-link adjacency bonuses, furnace heat + venting, and overdrive
// wear + maintenance. All three are visible on every plot card.
(function () {
  'use strict';
  var IW = window.IW;

  // Plot neighbours on the 4x3 grid (index i: row = i/4, col = i%4).
  function neighbours(i) {
    var out = [];
    var r = Math.floor(i / 4), c = i % 4;
    if (c > 0) out.push(i - 1);
    if (c < 3) out.push(i + 1);
    if (r > 0) out.push(i - 4);
    if (r < 2) out.push(i + 4);
    return out;
  }

  // Chain-link combo: a building next to another building of the SAME
  // supply chain (mine–smelter–forge, or mine–smelter–workshop) earns a
  // bonus. Each qualifying neighbour adds +15% output (cap +45%).
  function comboBonus(s, i) {
    var p = s.plots[i];
    if (!p) return 0;
    var chainMates = { mine: ['smelter'], smelter: ['mine', 'forge', 'workshop'], forge: ['smelter'], workshop: ['smelter'] };
    var mates = chainMates[p.type];
    if (!mates) return 0;
    var n = 0;
    neighbours(i).forEach(function (j) {
      var q = s.plots[j];
      if (q && mates.indexOf(q.type) >= 0) n++;
    });
    return Math.min(3, n) * 0.15;
  }

  function comboLabel(s, i) {
    var b = comboBonus(s, i);
    return b > 0 ? 'CHAIN +' + Math.round(b * 100) + '%' : '';
  }

  // Furnace heat: smelters and forges heat up while they run. Venting
  // (the VENT button) drops heat to 20. At 100 the furnace breaks down:
  // it stops for the day and costs a repair.
  function heatRate(s, p) {
    var rate = 14;
    if (p.overdrive) rate += 10;
    if (s.research.cooling) rate *= 0.6;
    return rate;
  }

  function ventFurnace(s, i) {
    var p = s.plots[i];
    if (!p) return false;
    p.heat = 20;
    s.log.push('Day ' + s.day + ': vented ' + IW.BUILDINGS[p.type].name + ' #' + (i + 1));
    return true;
  }

  // Overdrive: +40% output (+60% with Boiler Tuning) but wear climbs fast.
  // At wear 100 the building breaks down and must be repaired.
  function overdriveMult(s) { return s.research.boiler ? 1.6 : 1.4; }

  function wearRate(s, p) {
    var rate = p.overdrive ? 12 : 3;
    if (s.research.lubricant) rate *= 0.6;
    return rate;
  }

  function repairCost(s, p) {
    var base = Math.round(IW.BUILDINGS[p.type].cost * 0.25 * (p.tier || 1));
    if (s.research.insurance) base = Math.round(base / 2);
    return base;
  }

  function repairBuilding(s, i) {
    var p = s.plots[i];
    if (!p) return false;
    var cost = repairCost(s, p);
    if (s.cash < cost) return false;
    s.cash -= cost;
    s.stats.spent += cost;
    s.stats.repairs += cost;
    p.wear = 0;
    p.heat = 20;
    p.broken = false;
    s.ledger.unshift({ day: s.day, label: 'Repair ' + IW.BUILDINGS[p.type].name, amount: -cost });
    return true;
  }

  function toggleOverdrive(s, i) {
    var p = s.plots[i];
    if (!p || p.broken) return false;
    p.overdrive = !p.overdrive;
    return true;
  }

  IW.neighbours = neighbours;
  IW.comboBonus = comboBonus;
  IW.comboLabel = comboLabel;
  IW.heatRate = heatRate;
  IW.ventFurnace = ventFurnace;
  IW.overdriveMult = overdriveMult;
  IW.wearRate = wearRate;
  IW.repairCost = repairCost;
  IW.repairBuilding = repairBuilding;
  IW.toggleOverdrive = toggleOverdrive;
})();
