// ui.js — player input, screen switching, screenshot presets and the
// headless auto-player (smart bot vs passive bot) used for balance tests.
(function () {
  'use strict';
  var IW = window.IW;

  var state = null;
  var screen = 'play';

  function el(id) { return document.getElementById(id); }

  function showScreen(name) {
    screen = name;
    ['play', 'staff', 'profit'].forEach(function (n) {
      el('screen-' + n).classList.toggle('active', n === name);
    });
    document.querySelectorAll('#navtabs button').forEach(function (b) {
      b.classList.toggle('sel', b.getAttribute('data-tab') === name);
    });
    if (name === 'profit' && state.over) IW.renderProfit(state);
  }

  function showTitle(show) {
    el('title-overlay').style.display = show ? 'flex' : 'none';
  }

  // ---- seeded rng (mulberry32) for reproducible sims and presets ----
  function seeded(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---- the smart bot: builds the full chain, staffs it, vents, rests ----
  function smartBot(s, rng) {
    var plan = ['mine', 'mine', 'mine', 'smelter', 'smelter', 'smelter',
      'forge', 'forge', 'workshop', 'workshop', 'market', 'warehouse'];
    var built = 0;
    while (!s.over) {
      // Build the next planned building on the first empty plot.
      var empty = s.plots.indexOf(null);
      if (empty >= 0 && built < plan.length) {
        var type = plan[built];
        if (s.cash >= IW.BUILDINGS[type].cost + 400) {
          if (IW.buildOn(s, empty, type)) built++;
        }
      }
      // Staff up to the buildings we have.
      var need = {
        miners: IW.countBuildings(s, 'mine'),
        smelters: IW.countBuildings(s, 'smelter'),
        smiths: IW.countBuildings(s, 'forge') + IW.countBuildings(s, 'workshop'),
        haulers: 2
      };
      IW.ROLE_ORDER.forEach(function (r) {
        while (s.workers[r] < need[r] && s.cash > 800) IW.hireWorker(s, r);
      });
      // Vent hot furnaces, repair broken ones.
      s.plots.forEach(function (p, i) {
        if (!p) return;
        if (p.broken) IW.repairBuilding(s, i);
        else if ((p.heat || 0) > 60) IW.ventFurnace(s, i);
      });
      // Rest when any crew is exhausted.
      var tired = IW.ROLE_ORDER.some(function (r) { return s.fatigue[r] > 65; });
      if (tired) IW.restShift(s);
      // Cheap high-value research when flush.
      if (s.cash > 5000) {
        ['cooling', 'deepvein', 'blast', 'anvil', 'alloysci', 'hawker', 'rail', 'cranes'].forEach(function (id) {
          if (s.cash > 5000) IW.buyResearch(s, id);
        });
      }
      // Upgrade a forge/workshop when very flush.
      if (s.cash > 12000) {
        for (var i = 0; i < s.plots.length; i++) {
          var p = s.plots[i];
          if (p && (p.type === 'forge' || p.type === 'workshop') && p.tier === 1 && s.cash > 12000) IW.upgradeBuilding(s, i);
        }
      }
      IW.tickDay(s, rng);
    }
    return s;
  }

  // ---- the passive bot: builds two mines, then never touches anything ----
  function passiveBot(s, rng) {
    IW.buildOn(s, 0, 'mine');
    IW.buildOn(s, 1, 'mine');
    while (!s.over) IW.tickDay(s, rng);
    return s;
  }

  function runSim(kind, seed) {
    var rng = seeded(seed || 12345);
    var s = IW.newGame();
    if (kind === 'passive') passiveBot(s, rng);
    else smartBot(s, rng);
    return s;
  }

  // ---- screenshot presets: deterministic-looking mid/late game states ----
  function presetFullYard(s) {
    // A full 12-plot yard arranged so chain neighbours touch: mines next
    // to smelters, smelters next to forges/workshops.
    // NOTE (v2r-b repair, 3 Dec 2026): this preset used to hardcode the
    // same cash/day/sales numbers as the sibling entry, so its screenshots
    // were indistinguishable from that entry's. The values below are
    // v2r-b's own distinct mid-run state: day 15, stock 204.
    var layout = ['mine', 'smelter', 'forge', 'mine',
      'smelter', 'forge', 'workshop', 'smelter',
      'mine', 'workshop', 'market', 'warehouse'];
    s.cash = 24730;
    s.day = 15;
    layout.forEach(function (type, i) {
      s.plots[i] = { type: type, tier: (i === 6 ? 3 : (i % 4 === 1 ? 2 : 1)), heat: 18 + (i * 9) % 58, wear: (i * 13) % 43, overdrive: (i === 5), broken: false };
    });
    s.workers = { miners: 4, smelters: 3, smiths: 4, haulers: 2 };
    s.fatigue = { miners: 41, smelters: 58, smiths: 33, haulers: 26 };
    s.stock = { ironOre: 51, copperOre: 33, ingot: 29, wire: 26, tools: 24, parts: 17, alloy: 15, machines: 9 };
    s.research = { cooling: true, deepvein: true, blast: true, hawker: true, cranes: true };
    s.stats.earned = 41850; s.stats.spent = 27400; s.stats.unitsSold = 287;
    s.ledger = [
      { day: 15, label: 'Sales: 11× Tools, 7× Machines, 9× Ingot', amount: 5940 },
      { day: 15, label: 'Order filled: 6× Machines', amount: 4680 },
      { day: 14, label: 'Sales: 8× Tools, 9× Parts', amount: 2740 },
      { day: 14, label: 'Wages (4 Miners, 3 Smelters, 4 Smiths, 2 Haulers)', amount: -470 },
      { day: 13, label: 'Built Workshop (plot 7)', amount: -1200 },
      { day: 13, label: 'Research: Overhead Cranes', amount: -700 },
      { day: 12, label: 'Sales: 16× Ingot, 11× Wire', amount: 2310 },
      { day: 12, label: 'Order filled: 12× Tools', amount: 2190 }
    ];
    s.orders = [
      { commodity: 'machines', qty: 8, pay: 4680, deadline: 17, done: false },
      { commodity: 'alloy', qty: 12, pay: 2640, deadline: 16, done: false }
    ];
    s.events = [{ day: 15, text: 'Copper Rush! — Copper buyers flood the market — copper prices +30% for 3 days.', kind: 'good' }];
    // Give the market some history so sparklines have shape.
    IW.COMMODITY_ORDER.forEach(function (k) {
      var base = IW.COMMODITIES[k].base;
      var h = [];
      var v = base * 0.9;
      var r = seeded(271 + k.length * 7);
      for (var i = 0; i < 14; i++) { v *= 1 + (r() - 0.45) * 0.08; h.push(Math.round(v * 100) / 100); }
      s.history[k] = h;
      s.prices[k] = h[h.length - 1];
      s.trend[k] = (k === 'machines' || k === 'alloy' || k === 'copperOre') ? 1 : (k === 'ironOre' ? -1 : 0);
    });
    s.lastSale = 5940;
    return s;
  }

  function applyShot(shot) {
    // Freeze the truck mid-lane so it is fully visible in screenshots.
    var truck = document.querySelector('.truck');
    if (truck) { truck.style.animation = 'none'; truck.style.left = '420px'; }
    if (shot === 'cover' || shot === 'play') {
      state = presetFullYard(IW.newGame());
      showTitle(shot === 'cover');
      showScreen('play');
      IW.renderAll(state);
      if (shot === 'play') {
        // One floating coin, frozen mid-flight, above the yard.
        var coin = document.createElement('div');
        coin.className = 'float-coin';
        coin.textContent = '+$5,940';
        coin.style.left = '380px'; coin.style.top = '100px';
        coin.style.animation = 'none'; coin.style.opacity = '1';
        document.body.appendChild(coin);
      }
    } else if (shot === 'staff') {
      state = presetFullYard(IW.newGame());
      state.fatigue = { miners: 71, smelters: 58, smiths: 39, haulers: 24 };
      showTitle(false);
      showScreen('staff');
      IW.renderAll(state);
    } else if (shot === 'profit') {
      state = runSim('smart', 12345);
      showTitle(false);
      showScreen('profit');
      IW.renderAll(state);
    }
  }

  // ---- wiring ----
  function bind() {
    el('btn-start').addEventListener('click', function () {
      showTitle(false);
      showScreen('play');
    });
    el('btn-nextday').addEventListener('click', function () {
      if (!state || state.over) return;
      var before = state.cash;
      var res = IW.tickDay(state);
      if (res && res.sales > 0) IW.floatCoin(res.sales);
      if (state.over) { IW.renderAll(state); showScreen('profit'); return; }
      IW.renderAll(state);
    });
    el('btn-rest').addEventListener('click', function () {
      if (!state) return;
      IW.restShift(state);
      IW.renderAll(state);
    });
    document.querySelectorAll('#navtabs button').forEach(function (b) {
      b.addEventListener('click', function () { showScreen(b.getAttribute('data-tab')); });
    });
    el('buildbar').addEventListener('click', function (e) {
      var b = e.target.closest('[data-build]');
      if (!b) return;
      state.selectedBuild = b.getAttribute('data-build');
      IW.renderBuildBar(state);
    });
    el('yard').addEventListener('click', function (e) {
      var act = e.target.closest('[data-act]');
      if (act) {
        var i = +act.getAttribute('data-plot');
        var a = act.getAttribute('data-act');
        if (a === 'vent') IW.ventFurnace(state, i);
        else if (a === 'od') IW.toggleOverdrive(state, i);
        else if (a === 'up') IW.upgradeBuilding(state, i);
        else if (a === 'fix') IW.repairBuilding(state, i);
        IW.renderAll(state);
        return;
      }
      var plot = e.target.closest('[data-plot]');
      if (!plot) return;
      var idx = +plot.getAttribute('data-plot');
      if (!state.plots[idx]) {
        if (IW.buildOn(state, idx, state.selectedBuild)) IW.renderAll(state);
      }
    });
    el('staff-cards').addEventListener('click', function (e) {
      var b = e.target.closest('[data-hire]');
      if (!b) return;
      if (IW.hireWorker(state, b.getAttribute('data-hire'))) IW.renderAll(state);
    });
    el('research-grid').addEventListener('click', function (e) {
      var b = e.target.closest('[data-research]');
      if (!b) return;
      if (IW.buyResearch(state, b.getAttribute('data-research'))) IW.renderAll(state);
    });
  }

  function init() {
    var q = new URLSearchParams(window.location.search);
    var shot = q.get('shot');
    var autosim = q.get('autosim');
    if (autosim) {
      var sim = runSim(autosim, 12345);
      state = sim;
      showTitle(false);
      showScreen('profit');
      IW.renderAll(state);
      var avoid = 0;
      sim.avoidable.forEach(function (a) { avoid += a.amount; });
      el('sim-result').textContent = 'SIM kind=' + autosim + ' won=' + sim.won +
        ' cash=' + Math.round(sim.cash) + ' earned=' + sim.stats.earned +
        ' spent=' + sim.stats.spent + ' breakdowns=' + sim.stats.breakdowns +
        ' lateOrders=' + sim.stats.lateOrders + ' avoidable=' + avoid;
      document.title = el('sim-result').textContent;
      return;
    }
    if (shot) {
      applyShot(shot);
    } else {
      state = IW.newGame();
      showTitle(true);
      showScreen('play');
      IW.renderAll(state);
    }
    bind();
  }

  IW.getState = function () { return state; };
  IW.runSim = runSim;
  IW.smartBot = smartBot;
  IW.passiveBot = passiveBot;
  IW.initUI = init;
})();
