// economy.js — one day of foundry economics: digging, smelting,
// forging, selling, wages, fatigue and breakdowns. tickDay runs a whole
// day and returns a summary the ledger and the profit screen read.
(function () {
  'use strict';
  var IW = window.IW;

  // Staffing: a role's output scales with workers per building of its
  // kind (0.3 when unstaffed, 1.0 when fully staffed). Fatigue drags it
  // down further: tired crews work slower.
  function staffFactor(s, roleKey, buildingType) {
    var b = IW.countBuildings(s, buildingType);
    if (b === 0) return 0;
    var ratio = Math.min(1, s.workers[roleKey] / b);
    var f = 0.3 + 0.7 * ratio;
    var fatigue = s.fatigue[roleKey];
    if (fatigue > 90) f *= 0.4;
    else if (fatigue > 70) f *= 0.7;
    else if (fatigue > 50) f *= 0.9;
    return f;
  }

  function addStock(s, k, n) {
    var cap = IW.storageCap(s);
    var room = Math.max(0, cap - IW.totalStock(s));
    var added = Math.min(n, room);
    s.stock[k] += added;
    return added;
  }

  function tierMult(p) { return 1 + (p.tier - 1) * 0.6; }

  function outputMult(s, i) {
    var p = s.plots[i];
    var m = 1 + IW.comboBonus(s, i);
    if (p.overdrive) m *= IW.overdriveMult(s);
    if (IW.countBuildings(s, 'market') > 0) m *= 1.0;
    if (s.research.rail) m *= 1.1;
    return m * tierMult(p);
  }

  // One building's daily work. Returns a short text for the day log.
  function runBuilding(s, i) {
    var p = s.plots[i];
    if (!p || p.broken) return '';
    var B = IW.BUILDINGS[p.type];
    var mult = outputMult(s, i);
    var made = '';
    if (p.type === 'mine') {
      var f = staffFactor(s, 'miners', 'mine');
      var iron = Math.floor(8 * mult * f) + (s.research.deepvein ? 3 : 0);
      var copper = Math.floor(5 * mult * f);
      addStock(s, 'ironOre', iron);
      addStock(s, 'copperOre', copper);
      made = iron + ' iron, ' + copper + ' copper';
    } else if (p.type === 'smelter') {
      var fs = staffFactor(s, 'smelters', 'smelter');
      var conv = Math.floor(6 * mult * fs) + (s.research.blast ? 3 : 0);
      var useIron = Math.min(s.stock.ironOre, conv);
      s.stock.ironOre -= useIron; addStock(s, 'ingot', useIron);
      var useCopper = Math.min(s.stock.copperOre, Math.floor(4 * mult * fs));
      s.stock.copperOre -= useCopper; addStock(s, 'wire', useCopper);
      // Steel: smelters also cast alloy when a workshop waits for it.
      var alloy = 0;
      if (IW.countBuildings(s, 'workshop') > 0) {
        alloy = Math.min(s.stock.ironOre, Math.floor(3 * mult * fs));
        s.stock.ironOre -= alloy;
        if (!s.research.magnet) alloy = Math.floor(alloy * 0.9);
        addStock(s, 'alloy', alloy);
      }
      made = useIron + ' ingot, ' + useCopper + ' wire, ' + alloy + ' alloy';
      p.heat = Math.min(100, (p.heat || 0) + IW.heatRate(s, p));
    } else if (p.type === 'forge') {
      var ff = staffFactor(s, 'smiths', 'forge');
      var tools = Math.min(s.stock.ingot, Math.floor(4 * mult * ff) + (s.research.anvil ? 2 : 0));
      s.stock.ingot -= tools; addStock(s, 'tools', tools);
      var parts = Math.min(s.stock.wire, Math.floor(3 * mult * ff));
      s.stock.wire -= parts; addStock(s, 'parts', parts);
      made = tools + ' tools, ' + parts + ' parts';
      p.heat = Math.min(100, (p.heat || 0) + IW.heatRate(s, p));
    } else if (p.type === 'workshop') {
      var wf = staffFactor(s, 'smiths', 'workshop');
      var machines = Math.min(s.stock.alloy, Math.floor(3 * mult * wf) + (s.research.alloysci ? 2 : 0));
      s.stock.alloy -= machines; addStock(s, 'machines', machines);
      made = machines + ' machines';
    }
    // Wear climbs every working day; overdrive wears much faster.
    p.wear = Math.min(100, (p.wear || 0) + IW.wearRate(s, p));
    return made ? B.name + ' #' + (i + 1) + ': ' + made : '';
  }

  // Breakdown check after production: heat 100 or wear 100 stops the
  // building and charges a repair. Both are avoidable — venting and
  // maintenance exist precisely for this.
  function checkBreakdowns(s) {
    var cost = 0;
    s.plots.forEach(function (p, i) {
      if (!p || p.broken) return;
      var why = null;
      if ((p.heat || 0) >= 100) why = 'overheated furnace';
      else if ((p.wear || 0) >= 100) why = 'worn-out machinery';
      if (why) {
        p.broken = true;
        var rc = IW.repairCost(s, p);
        cost += rc;
        s.stats.breakdowns++;
        s.avoidable.push({ day: s.day, text: IW.BUILDINGS[p.type].name + ' #' + (i + 1) + ' broke down (' + why + ') — vent / maintain in time', amount: rc });
        s.log.push('Day ' + s.day + ': BREAKDOWN ' + IW.BUILDINGS[p.type].name + ' #' + (i + 1) + ' (' + why + ') -$' + rc);
      }
    });
    if (cost > 0) {
      s.cash -= cost;
      s.stats.spent += cost;
      s.stats.repairs += cost;
      s.ledger.unshift({ day: s.day, label: 'Breakdown repairs', amount: -cost });
    }
    return cost;
  }

  // Sell finished goods. Buyers are finite: each day the town only
  // wants so many units (more with market stalls and ads), so the
  // foundry sells its highest-value stock first and the rest waits.
  function sellGoods(s) {
    var demand = 10 + IW.countBuildings(s, 'market') * 5 + (s.research.ads ? 5 : 0) + (s.research.cranes ? 3 : 0);
    var revenue = 0;
    var sold = [];
    var priced = IW.COMMODITY_ORDER.slice().sort(function (a, b) {
      return IW.sellPrice(s, b) - IW.sellPrice(s, a);
    });
    priced.forEach(function (k) {
      if (demand <= 0 || s.stock[k] <= 0) return;
      var n = Math.min(s.stock[k], demand);
      s.stock[k] -= n;
      demand -= n;
      var earn = Math.round(n * IW.sellPrice(s, k));
      revenue += earn;
      s.stats.unitsSold += n;
      sold.push(n + '× ' + IW.COMMODITIES[k].name);
    });
    if (revenue > 0) {
      s.cash += revenue;
      s.stats.earned += revenue;
      s.ledger.unshift({ day: s.day, label: 'Sales: ' + sold.join(', '), amount: revenue });
      s.lastSale = revenue;
      s.lastSold = sold.join(', ');
    } else {
      s.lastSale = 0;
      s.lastSold = '';
    }
    return revenue;
  }

  function payWages(s) {
    var total = 0;
    IW.ROLE_ORDER.forEach(function (r) { total += s.workers[r] * IW.ROLES[r].wage; });
    s.cash -= total;
    s.stats.spent += total;
    s.stats.wages += total;
    if (total > 0) s.ledger.unshift({ day: s.day, label: 'Wages (' + IW.ROLE_ORDER.map(function (r) { return s.workers[r] + ' ' + IW.ROLES[r].name; }).join(', ') + ')', amount: -total });
    return total;
  }

  function tireWorkers(s) {
    var rate = s.research.overtime ? 0.7 : 1;
    if (s.research.safety) rate *= 0.85;
    IW.ROLE_ORDER.forEach(function (r) {
      var busy = s.workers[r] > 0;
      s.fatigue[r] = Math.min(100, s.fatigue[r] + (busy ? Math.round(8 * rate) : 2));
    });
  }

  // Rest shift: everyone rests, fatigue −50, but the day still passes
  // (production still runs at the tired rate — rest is for tomorrow).
  function restShift(s) {
    IW.ROLE_ORDER.forEach(function (r) { s.fatigue[r] = Math.max(0, s.fatigue[r] - 50); });
    s.log.push('Day ' + s.day + ': rest shift — fatigue −50 for all crews');
    return true;
  }

  function hireWorker(s, role) {
    if (s.cash < 100) return false;
    s.cash -= 100;
    s.stats.spent += 100;
    s.workers[role]++;
    s.ledger.unshift({ day: s.day, label: 'Hired a ' + IW.ROLES[role].name.slice(0, -1), amount: -100 });
    return true;
  }

  function buildOn(s, i, type) {
    if (s.plots[i]) return false;
    var def = IW.BUILDINGS[type];
    if (s.cash < def.cost) return false;
    s.cash -= def.cost;
    s.stats.spent += def.cost;
    s.stats.built++;
    s.plots[i] = { type: type, tier: 1, heat: 20, wear: 0, overdrive: false, broken: false };
    s.ledger.unshift({ day: s.day, label: 'Built ' + def.name + ' (plot ' + (i + 1) + ')', amount: -def.cost });
    return true;
  }

  function upgradeBuilding(s, i) {
    var p = s.plots[i];
    if (!p || p.tier >= 3) return false;
    var cost = Math.round(IW.BUILDINGS[p.type].cost * (p.tier === 1 ? 1.8 : 3));
    if (s.cash < cost) return false;
    s.cash -= cost;
    s.stats.spent += cost;
    p.tier++;
    s.ledger.unshift({ day: s.day, label: 'Upgraded ' + IW.BUILDINGS[p.type].name + ' to tier ' + p.tier, amount: -cost });
    return true;
  }

  function buyResearch(s, id) {
    var def = null;
    IW.RESEARCH.forEach(function (r) { if (r.id === id) def = r; });
    if (!def || s.research[id] || s.cash < def.cost) return false;
    s.cash -= def.cost;
    s.stats.spent += def.cost;
    s.stats.upgrades++;
    s.research[id] = true;
    s.ledger.unshift({ day: s.day, label: 'Research: ' + def.name, amount: -def.cost });
    return true;
  }

  // Run one full day: event, orders, production, breakdowns, sales,
  // wages, fatigue, prices, then advance the day counter.
  function tickDay(s, rng) {
    rng = rng || Math.random;
    if (s.over) return null;
    var startCash = s.cash;
    IW.maybeEvent(s, rng);
    IW.maybeOrder(s, rng);
    var notes = [];
    s.plots.forEach(function (p, i) {
      var n = runBuilding(s, i);
      if (n) notes.push(n);
    });
    checkBreakdowns(s);
    var sales = sellGoods(s);
    IW.settleOrders(s);
    var wages = payWages(s);
    tireWorkers(s);
    IW.driftPrices(s, rng);
    s.day++;
    if (s.day > IW.RUN_DAYS) {
      s.over = true;
      s.won = s.cash >= IW.GOAL_CASH;
    }
    return { sales: sales, wages: wages, net: Math.round(s.cash - startCash), notes: notes };
  }

  IW.staffFactor = staffFactor;
  IW.addStock = addStock;
  IW.outputMult = outputMult;
  IW.runBuilding = runBuilding;
  IW.checkBreakdowns = checkBreakdowns;
  IW.sellGoods = sellGoods;
  IW.payWages = payWages;
  IW.tireWorkers = tireWorkers;
  IW.restShift = restShift;
  IW.hireWorker = hireWorker;
  IW.buildOn = buildOn;
  IW.upgradeBuilding = upgradeBuilding;
  IW.buyResearch = buyResearch;
  IW.tickDay = tickDay;
})();
