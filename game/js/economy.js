// economy.js — IRONWORKS Foundry Tycoon: the money engine.
// One job: move the state one day at a time (produce, sell, pay, heat, fatigue,
// orders, events) and offer the player actions (build, upgrade, hire, rest, vent,
// research). No DOM here: the Node sim harness drives these same functions.

(function (global) {
  'use strict';

  var S = global.Ironworks.state;
  var BUILDINGS = S.BUILDINGS;
  var GOODS = S.GOODS;
  var GOOD_ORDER = S.GOOD_ORDER;

  function hasResearch(s, id) { return !!s.research[id]; }
  function rngOf(s) {
    if (!s._rng) s._rng = S.makeRng(s.seed);
    return s._rng;
  }
  function round(n) { return Math.max(0, Math.round(n)); }

  function discount(s, cost) {
    return hasResearch(s, 'bulk') ? Math.round(cost * 0.85) : cost;
  }
  function buildCost(s, type) { return discount(s, BUILDINGS[type].cost); }
  function upgradeCost(s, plot) {
    var b = BUILDINGS[plot.type];
    var next = plot.tier + 1;
    if (next > 2) return null;
    return discount(s, Math.round(b.cost * S.TIER_COST_MULT[next]));
  }
  function buildingCount(s, type) {
    var n = 0;
    for (var i = 0; i < s.plots.length; i++) {
      if (s.plots[i] && s.plots[i].type === type) n++;
    }
    return n;
  }
  function roleNeed(s, role) {
    var n = 0;
    for (var i = 0; i < s.plots.length; i++) {
      var p = s.plots[i];
      if (p && BUILDINGS[p.type].role === role) n++;
    }
    return n;
  }
  function capacity(s) {
    var cap = 200 + 150 * buildingCount(s, 'warehouse');
    if (hasResearch(s, 'bigstore')) cap += 300;
    return cap;
  }
  function totalStock(s) {
    var t = 0;
    for (var i = 0; i < GOOD_ORDER.length; i++) t += s.stock[GOOD_ORDER[i]];
    return t;
  }
  function stockSpace(s) { return Math.max(0, capacity(s) - totalStock(s)); }

  function addStock(s, good, n) {
    var room = stockSpace(s);
    var add = Math.min(n, room);
    if (add > 0) s.stock[good] += add;
    return add;
  }
  function takeStock(s, good, n) {
    var take = Math.min(n, s.stock[good]);
    s.stock[good] -= take;
    return take;
  }

  function fatigueFactor(s, role) {
    var f = s.workers[role].fatigue;
    var fac = Math.max(0.4, 1 - f / 150);
    if (hasResearch(s, 'overtime') && f < 50) fac *= 1.15;
    return fac;
  }
  function staffFactor(s, role) {
    var need = roleNeed(s, role);
    if (need === 0) return 1;
    var have = s.workers[role].n;
    return Math.min(1, have / need);
  }
  // Combined output factor for one building: staffing x fatigue x tier.
  function outputFactor(s, plot) {
    var role = BUILDINGS[plot.type].role;
    return S.TIER_MULT[plot.tier] * staffFactor(s, role) * fatigueFactor(s, role);
  }

  function eventMult(s, good) {
    if (!s.event) return 1;
    if (s.event.good === good) return s.event.mult;
    if (s.event.id === 'copperrush' && good === 'parts') return 1.15;
    if (s.event.id === 'festival' && good === 'tools') return 1.10;
    if (s.event.id === 'coalsqueeze' && good === 'alloy') return 0.9;
    return 1;
  }
  function salePrice(s, good) {
    var p = s.prices[good] * eventMult(s, good);
    if (buildingCount(s, 'market') > 0) p *= 1.15;
    p *= 1 + 0.05 * buildingCount(s, 'warehouse');
    if (hasResearch(s, 'haggle')) p *= 1.10;
    if (good === 'tools' && hasResearch(s, 'quality')) p *= 1.20;
    if (good === 'machines' && hasResearch(s, 'precision')) p *= 1.25;
    return p;
  }

  // ---- player actions -------------------------------------------------
  function buyBuilding(s, plotIdx, type) {
    if (s.over || plotIdx < 0 || plotIdx >= s.plots.length || s.plots[plotIdx]) return false;
    var cost = buildCost(s, type);
    if (s.money < cost) return false;
    s.money -= cost;
    s.stats.buildSpent += cost;
    s.plots[plotIdx] = { type: type, tier: 0, heat: 0, broken: 0 };
    s.log.push('Built ' + BUILDINGS[type].name + ' on plot ' + (plotIdx + 1) + ' for $' + cost + '.');
    return true;
  }
  function upgradeBuilding(s, plotIdx) {
    var plot = s.plots[plotIdx];
    if (!plot) return false;
    var cost = upgradeCost(s, plot);
    if (cost === null || s.money < cost) return false;
    s.money -= cost;
    s.stats.buildSpent += cost;
    plot.tier++;
    s.log.push('Upgraded ' + BUILDINGS[plot.type].name + ' to Tier ' + (plot.tier + 1) + ' for $' + cost + '.');
    return true;
  }
  function sellBuilding(s, plotIdx) {
    var plot = s.plots[plotIdx];
    if (!plot) return false;
    var refund = Math.round(buildCost(s, plot.type) * 0.4);
    s.money += refund;
    s.plots[plotIdx] = null;
    s.log.push('Sold ' + BUILDINGS[plot.type].name + ' for $' + refund + '.');
    return true;
  }
  function hireWorker(s, role) {
    if (s.money < 120) return false;
    s.money -= 120;
    s.workers[role].n++;
    s.log.push('Hired a ' + S.WORKERS[role].name.slice(0, -1) + ' ($120 signing fee).');
    return true;
  }
  function fireWorker(s, role) {
    if (s.workers[role].n <= 1) return false;
    s.workers[role].n--;
    return true;
  }
  function restCrew(s) {
    if (s.restedToday) return false;
    s.restedToday = true;
    for (var i = 0; i < S.WORKER_ORDER.length; i++) {
      var w = s.workers[S.WORKER_ORDER[i]];
      w.fatigue = Math.max(0, w.fatigue - 50);
    }
    s.log.push('Rest shift: the whole crew rests, fatigue -50.');
    return true;
  }
  function ventBuilding(s, plotIdx) {
    var plot = s.plots[plotIdx];
    if (!plot || !BUILDINGS[plot.type].heat) return false;
    plot.heat = 0;
    s.log.push('Vented the ' + BUILDINGS[plot.type].name + ' — heat back to 0.');
    return true;
  }
  function ventAll(s) {
    var n = 0;
    for (var i = 0; i < s.plots.length; i++) {
      if (s.plots[i] && BUILDINGS[s.plots[i].type].heat && s.plots[i].heat > 0) {
        s.plots[i].heat = 0; n++;
      }
    }
    return n;
  }
  function buyResearch(s, id) {
    var r = null;
    for (var i = 0; i < S.RESEARCH.length; i++) if (S.RESEARCH[i].id === id) r = S.RESEARCH[i];
    if (!r || s.research[id] || s.money < discount(s, r.cost)) return false;
    s.money -= discount(s, r.cost);
    s.stats.researchSpent += discount(s, r.cost);
    s.research[id] = true;
    s.log.push('Researched ' + r.name + ' for $' + discount(s, r.cost) + '.');
    return true;
  }

  // ---- one day --------------------------------------------------------
  function produce(s, rng) {
    var heatRise = hasResearch(s, 'cooling') ? 8 : S.HEAT_PER_DAY;
    for (var i = 0; i < s.plots.length; i++) {
      var p = s.plots[i];
      if (!p) continue;
      if (p.broken > 0) { p.broken--; continue; }
      var f = outputFactor(s, p);
      if (f <= 0) continue;
      if (p.type === 'mine') {
        var m = hasResearch(s, 'shafts') ? 1.5 : 1;
        addStock(s, 'ironOre', round(10 * f * m));
        addStock(s, 'copperOre', round(5 * f * m) + (hasResearch(s, 'coppervein') ? 3 : 0));
        addStock(s, 'coal', round(5 * f * m) + (hasResearch(s, 'coalseam') ? 3 : 0));
      } else if (p.type === 'smelter') {
        var sm = hasResearch(s, 'blast') ? 1.5 : 1;
        var iron = takeStock(s, 'ironOre', round(8 * f * sm));
        addStock(s, 'ingot', round(iron * 0.875));
        var cop = takeStock(s, 'copperOre', round(4 * f * sm));
        addStock(s, 'wire', cop);
        p.heat += heatRise;
      } else if (p.type === 'forge') {
        var fm = hasResearch(s, 'masters') ? 1.5 : 1;
        var ing1 = takeStock(s, 'ingot', round(6 * f * fm));
        addStock(s, 'tools', round(ing1 * 5 / 6));
        var wir = takeStock(s, 'wire', round(4 * f * fm));
        addStock(s, 'parts', wir);
        var ing2 = takeStock(s, 'ingot', round(4 * f * fm));
        var co = takeStock(s, 'coal', round(4 * f * fm));
        var alloyIn = Math.min(ing2, co);
        addStock(s, 'alloy', alloyIn + (hasResearch(s, 'alloyexp') && alloyIn > 0 ? 1 : 0));
        p.heat += heatRise;
      } else if (p.type === 'workshop') {
        var wm = hasResearch(s, 'assembly') ? 1.5 : 1;
        var pa = takeStock(s, 'parts', round(4 * f * wm));
        var al = takeStock(s, 'alloy', round(4 * f * wm));
        addStock(s, 'machines', Math.min(pa, al));
      }
      // Auto-vents kick in before a breakdown can happen.
      if (BUILDINGS[p.type].heat && hasResearch(s, 'autovent') && p.heat >= 85) p.heat = 0;
    }
  }

  function checkHeat(s) {
    for (var i = 0; i < s.plots.length; i++) {
      var p = s.plots[i];
      if (!p || !BUILDINGS[p.type].heat) continue;
      if (p.heat >= S.HEAT_BREAKDOWN) {
        p.heat = 0;
        p.broken = 1;
        s.money -= S.REPAIR_COST;
        s.stats.repairsPaid += S.REPAIR_COST;
        s.stats.breakdowns++;
        s.avoidable.breakdowns += S.REPAIR_COST;
        s.log.push('BREAKDOWN! The ' + BUILDINGS[p.type].name + ' overheated — $' + S.REPAIR_COST + ' repair, down a day. Vent it sooner next time.');
      }
    }
  }

  function sellGoods(s) {
    var cap = 6 + 8 * buildingCount(s, 'market');
    if (hasResearch(s, 'carts')) cap += 8 * buildingCount(s, 'market');
    var sold = 0, revenue = 0;
    var order = S.FINISHED_GOODS.concat(['ingot', 'wire', 'ironOre', 'copperOre', 'coal']);
    for (var i = 0; i < order.length && sold < cap; i++) {
      var g = order[i];
      if (s.stock[g] <= 0) continue;
      // Raw and intermediate goods only sell as surplus (keep 20 in stock for the chain).
      if (S.FINISHED_GOODS.indexOf(g) < 0 && s.stock[g] <= 20) continue;
      var n = Math.min(s.stock[g], cap - sold);
      if (S.FINISHED_GOODS.indexOf(g) < 0) n = Math.min(n, s.stock[g] - 20);
      if (n <= 0) continue;
      var price = salePrice(s, g);
      s.stock[g] -= n;
      sold += n;
      revenue += Math.round(n * price);
      s.stats.goodsSold += n;
    }
    return revenue;
  }

  function maybeNewOrder(s, rng) {
    if (s.orders.length >= 2) return;
    if (s.day % 3 !== 1 && rng() > 0.4) return;
    var goods = S.FINISHED_GOODS;
    var g = goods[Math.floor(rng() * goods.length)];
    var qty = 3 + Math.floor(rng() * 5);
    var reward = Math.round(qty * s.prices[g] * 1.5);
    s.orders.push({ good: g, qty: qty, reward: reward, deadline: s.day + 3, status: 'open' });
    s.log.push('New order: ' + qty + 'x ' + GOODS[g].name + ' by Day ' + (s.day + 3) + ' — pays $' + reward + '.');
  }

  function fulfillOrders(s) {
    for (var i = 0; i < s.orders.length; i++) {
      var o = s.orders[i];
      if (o.status !== 'open') continue;
      if (s.stock[o.good] >= o.qty) {
        s.stock[o.good] -= o.qty;
        var bonus = hasResearch(s, 'ledger') ? Math.round(o.reward * 0.15) : 0;
        var pay = o.reward + bonus;
        s.money += pay;
        s.stats.ordersDone++;
        s.stats.orderBonus += bonus;
        s.stats.revenue += pay;
        o.status = 'done';
        s.log.push('Order delivered: ' + o.qty + 'x ' + GOODS[o.good].name + ' — earned $' + pay + '.');
      } else if (s.day > o.deadline) {
        o.status = 'late';
        s.stats.lateOrders++;
        s.stats.lateOrderLoss += o.reward;
        s.avoidable.lateOrders += o.reward;
        s.log.push('Order LATE: ' + o.qty + 'x ' + GOODS[o.good].name + ' missed its deadline — lost $' + o.reward + '. Stock up earlier next time.');
      }
    }
    s.orders = s.orders.filter(function (o) { return o.status === 'open'; });
  }

  function tickDay(s) {
    if (s.over) return s;
    var rng = rngOf(s);
    s.restedToday = false;
    // Prices drift a little every day.
    for (var g = 0; g < GOOD_ORDER.length; g++) {
      var base = GOODS[GOOD_ORDER[g]].price;
      s.prices[GOOD_ORDER[g]] = Math.max(
        Math.round(base * 0.5),
        Math.min(Math.round(base * 2), Math.round(s.prices[GOOD_ORDER[g]] * (0.95 + rng() * 0.13)))
      );
    }
    // Events: 35% chance a new two-day event starts when none is running.
    if (s.event) {
      s.eventDaysLeft--;
      if (s.eventDaysLeft <= 0) { s.event = null; }
    } else if (rng() < 0.35) {
      s.event = S.EVENTS[Math.floor(rng() * S.EVENTS.length)];
      s.eventDaysLeft = 2;
      s.log.push('EVENT: ' + s.event.name + ' — ' + s.event.desc);
    }
    maybeNewOrder(s, rng);
    produce(s, rng);
    checkHeat(s);
    fulfillOrders(s);
    var sales = sellGoods(s);
    s.money += sales;
    s.stats.revenue += sales;
    // Wages and fatigue.
    var crew = 0;
    for (var w = 0; w < S.WORKER_ORDER.length; w++) {
      var role = S.WORKER_ORDER[w];
      crew += s.workers[role].n;
      var rise = hasResearch(s, 'safety') ? 5 : 10;
      s.workers[role].fatigue = Math.min(100, s.workers[role].fatigue + rise);
      if (s.workers[role].fatigue >= 80) {
        s.avoidable.fatigue += 25;
      }
    }
    var wages = crew * S.WAGE_PER_WORKER;
    s.money -= wages;
    s.stats.wagesPaid += wages;
    s.ledger.push({
      day: s.day, sales: sales, wages: wages,
      money: s.money, stockValue: stockValue(s)
    });
    s.log.push('Day ' + s.day + ' closed: sales $' + sales + ', wages -$' + wages + ', cash $' + s.money + '.');
    if (s.log.length > 40) s.log = s.log.slice(s.log.length - 40);
    s.day++;
    if (s.day > s.maxDays) {
      s.over = true;
      s.won = s.money >= s.goal;
    }
    return s;
  }

  function stockValue(s) {
    var v = 0;
    for (var i = 0; i < GOOD_ORDER.length; i++) v += Math.round(s.stock[GOOD_ORDER[i]] * s.prices[GOOD_ORDER[i]]);
    return v;
  }

  // ---- the smart bot: a fixed policy that plays the game well -----------
  var BUILD_QUEUE = ['mine', 'smelter', 'forge', 'market', 'mine', 'smelter', 'forge', 'workshop', 'mine', 'warehouse', 'workshop', 'market'];
  var RESEARCH_QUEUE = ['cooling', 'shafts', 'blast', 'masters', 'assembly', 'haggle', 'quality', 'precision', 'bulk', 'carts', 'bigstore', 'safety', 'autovent', 'coppervein', 'coalseam', 'overtime', 'ledger', 'alloyexp'];

  function firstEmptyPlot(s) {
    for (var i = 0; i < s.plots.length; i++) if (!s.plots[i]) return i;
    return -1;
  }
  function builtCount(s) {
    var n = 0;
    for (var i = 0; i < s.plots.length; i++) if (s.plots[i]) n++;
    return n;
  }

  function autoBotDay(s, toDay) {
    // Plays from day 1 until the run ends (or until toDay, for demo states).
    while (!s.over && (toDay === undefined || s.day < toDay)) {
      autoBotAct(s);
      tickDay(s);
    }
    return s;
  }

  function autoBotAct(s) {
    // Vent hot furnaces and rest a tired crew before the day starts.
    ventAllHot(s);
    var avgFatigue = 0;
    for (var w = 0; w < S.WORKER_ORDER.length; w++) avgFatigue += s.workers[S.WORKER_ORDER[w]].fatigue;
    avgFatigue /= S.WORKER_ORDER.length;
    if (avgFatigue > 60) restCrew(s);
    // Build down the queue first, while cash allows a safety buffer.
    var empty = firstEmptyPlot(s);
    var built = builtCount(s);
    if (empty >= 0 && built < BUILD_QUEUE.length) {
      var type = BUILD_QUEUE[built];
      if (s.money > buildCost(s, type) + 800) buyBuilding(s, empty, type);
    }
    // Hire to staff what is built (plus one spare per role).
    for (var r = 0; r < S.WORKER_ORDER.length; r++) {
      var role = S.WORKER_ORDER[r];
      var target = Math.max(1, roleNeed(s, role) + 1);
      while (s.workers[role].n < target && s.money > 2500) hireWorker(s, role);
    }
    // Research only once the yard is mostly built, keeping a wage reserve.
    if (builtCount(s) >= 6) {
      for (var i = 0; i < RESEARCH_QUEUE.length; i++) {
        var id = RESEARCH_QUEUE[i];
        var r = null;
        for (var j = 0; j < S.RESEARCH.length; j++) if (S.RESEARCH[j].id === id) r = S.RESEARCH[j];
        if (!s.research[id] && s.money > discount(s, r.cost) + 2500) buyResearch(s, id);
      }
    }
    // Upgrade the cheapest Tier 1 building once the yard is full and cash is high.
    if (firstEmptyPlot(s) < 0 && s.money > 9000) {
      var best = -1, bestCost = Infinity;
      for (var p = 0; p < s.plots.length; p++) {
        var c = upgradeCost(s, s.plots[p]);
        if (c !== null && c < bestCost) { bestCost = c; best = p; }
      }
      if (best >= 0) upgradeBuilding(s, best);
    }
  }
  function ventAllHot(s) {
    for (var i = 0; i < s.plots.length; i++) {
      var p = s.plots[i];
      if (p && BUILDINGS[p.type].heat && p.heat > 70) ventBuilding(s, i);
    }
  }

  // A passive bot: never builds, hires, rests or vents. It should lose.
  function passiveBotDay(s) {
    while (!s.over) tickDay(s);
    return s;
  }

  global.Ironworks = global.Ironworks || {};
  global.Ironworks.economy = {
    hasResearch: hasResearch, buildCost: buildCost, upgradeCost: upgradeCost,
    buildingCount: buildingCount, roleNeed: roleNeed, capacity: capacity,
    totalStock: totalStock, salePrice: salePrice, eventMult: eventMult,
    stockValue: stockValue, outputFactor: outputFactor,
    buyBuilding: buyBuilding, upgradeBuilding: upgradeBuilding, sellBuilding: sellBuilding,
    hireWorker: hireWorker, fireWorker: fireWorker, restCrew: restCrew,
    ventBuilding: ventBuilding, ventAll: ventAll, buyResearch: buyResearch,
    tickDay: tickDay, autoBotDay: autoBotDay, autoBotAct: autoBotAct,
    passiveBotDay: passiveBotDay
  };
})(typeof window !== 'undefined' ? window : globalThis);
