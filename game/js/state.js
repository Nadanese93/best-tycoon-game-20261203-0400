// state.js — IRONWORKS Foundry Tycoon: game data, constants and new-game state.
// One job: describe WHAT the game is (buildings, chains, research, events, prices).
// It knows nothing about the DOM; economy.js moves this state, render.js draws it.

(function (global) {
  'use strict';

  var GOAL_MONEY = 50000;
  var MAX_DAYS = 30;
  var START_MONEY = 5000;
  var PLOT_COUNT = 12;
  var WAGE_PER_WORKER = 45;
  var REPAIR_COST = 150;
  var HEAT_PER_DAY = 18;
  var HEAT_BREAKDOWN = 100;

  // Six building types, three tiers each. Tier multiplies output (x1 / x1.6 / x2.4).
  var BUILDINGS = {
    mine: {
      name: 'Ore Mine', short: 'MINE', cost: 400, color: '#8d6e63', dark: '#5d4037',
      glyph: '▲', shape: 'peak', blurb: 'Digs Iron Ore, Copper Ore and Coal.',
      role: 'miners', heat: false
    },
    smelter: {
      name: 'Smelter', short: 'SMELTER', cost: 600, color: '#e65100', dark: '#bf360c',
      glyph: '◆', shape: 'furnace', blurb: 'Melts ore into Ingots and Wire. Runs hot.',
      role: 'smelters', heat: true
    },
    forge: {
      name: 'Forge', short: 'FORGE', cost: 900, color: '#c62828', dark: '#7f0000',
      glyph: '✚', shape: 'anvil', blurb: 'Hammers Ingots and Wire into Tools, Parts, Alloy.',
      role: 'smiths', heat: true
    },
    workshop: {
      name: 'Workshop', short: 'WORKSHOP', cost: 1200, color: '#1565c0', dark: '#0d47a1',
      glyph: '⬢', shape: 'factory', blurb: 'Assembles Parts + Alloy into Machines.',
      role: 'smiths', heat: false
    },
    warehouse: {
      name: 'Warehouse', short: 'WAREHOUSE', cost: 500, color: '#6a1b9a', dark: '#4a148c',
      glyph: '■', shape: 'shed', blurb: '+150 storage, +5% sale price each.',
      role: 'haulers', heat: false
    },
    market: {
      name: 'Market Stall', short: 'MARKET', cost: 700, color: '#2e7d32', dark: '#1b5e20',
      glyph: '●', shape: 'stall', blurb: 'Sells +8 finished goods a day, +15% price.',
      role: 'haulers', heat: false
    }
  };
  var BUILD_ORDER = ['mine', 'smelter', 'forge', 'workshop', 'warehouse', 'market'];
  var TIER_MULT = [1, 1.6, 2.4];
  var TIER_COST_MULT = [1, 2.2, 4.5];

  // Goods and base prices. Three supply chains:
  //   Iron Ore -> Ingot -> Tools | Steel: Ingot + Coal -> Alloy -> Machines
  //   Copper Ore -> Wire -> Parts | Workshop: Parts + Alloy -> Machines
  var GOODS = {
    ironOre: { name: 'Iron Ore', price: 8, chain: 'iron' },
    copperOre: { name: 'Copper Ore', price: 10, chain: 'copper' },
    coal: { name: 'Coal', price: 6, chain: 'steel' },
    ingot: { name: 'Ingot', price: 24, chain: 'iron' },
    wire: { name: 'Wire', price: 20, chain: 'copper' },
    tools: { name: 'Tools', price: 95, chain: 'iron' },
    parts: { name: 'Parts', price: 85, chain: 'copper' },
    alloy: { name: 'Alloy', price: 120, chain: 'steel' },
    machines: { name: 'Machines', price: 280, chain: 'steel' }
  };
  var GOOD_ORDER = ['ironOre', 'copperOre', 'coal', 'ingot', 'wire', 'tools', 'parts', 'alloy', 'machines'];
  var FINISHED_GOODS = ['machines', 'tools', 'alloy', 'parts'];

  // Four worker roles. Each building needs one worker of its role to run at full speed.
  var WORKERS = {
    miners: { name: 'Miners', glyph: '⛏', blurb: 'Work the Ore Mines.' },
    smelters: { name: 'Smelters', glyph: '♨', blurb: 'Run the Smelters.' },
    smiths: { name: 'Smiths', glyph: '⚒', blurb: 'Work Forges and Workshops.' },
    haulers: { name: 'Haulers', glyph: '▣', blurb: 'Stock Warehouses and Markets.' }
  };
  var WORKER_ORDER = ['miners', 'smelters', 'smiths', 'haulers'];

  // Eighteen research upgrades. Each is bought once; effects are applied in economy.js.
  var RESEARCH = [
    { id: 'cooling', name: 'Cooling Vents', cost: 800, desc: 'Furnace heat rises +8/day instead of +18.' },
    { id: 'shafts', name: 'Deep Shafts', cost: 900, desc: 'Mines dig 50% more ore and coal.' },
    { id: 'blast', name: 'Blast Furnace', cost: 1200, desc: 'Smelters melt 50% more per day.' },
    { id: 'masters', name: 'Master Smiths', cost: 1200, desc: 'Forges hammer 50% more per day.' },
    { id: 'assembly', name: 'Assembly Line', cost: 1500, desc: 'Workshops assemble 50% more Machines.' },
    { id: 'bigstore', name: 'Big Warehouse', cost: 600, desc: '+300 storage capacity.' },
    { id: 'carts', name: 'Express Carts', cost: 700, desc: 'Markets sell +8 more goods a day.' },
    { id: 'haggle', name: 'Price Haggling', cost: 800, desc: 'All sale prices +10%.' },
    { id: 'bulk', name: 'Bulk Buying', cost: 700, desc: 'All building and upgrade costs -15%.' },
    { id: 'safety', name: 'Safety Gear', cost: 900, desc: 'Fatigue rises half as fast.' },
    { id: 'autovent', name: 'Auto Vents', cost: 1400, desc: 'Furnaces vent themselves at heat 85.' },
    { id: 'quality', name: 'Quality Tools', cost: 1000, desc: 'Tools sell for +20%.' },
    { id: 'coppervein', name: 'Copper Vein', cost: 800, desc: 'Mines dig +3 Copper Ore a day each.' },
    { id: 'coalseam', name: 'Coal Seam', cost: 700, desc: 'Mines dig +3 Coal a day each.' },
    { id: 'overtime', name: 'Overtime Pay', cost: 600, desc: '+15% output while crew fatigue is under 50.' },
    { id: 'ledger', name: 'Ledger Software', cost: 500, desc: 'Deadline orders pay +15% bonus.' },
    { id: 'alloyexp', name: 'Alloy Expertise', cost: 1100, desc: 'Forges make +1 Alloy per batch.' },
    { id: 'precision', name: 'Machine Precision', cost: 1300, desc: 'Machines sell for +25%.' }
  ];

  // Daily events: a market swing that lasts two days.
  var EVENTS = [
    { id: 'toolboom', name: 'Tool Boom!', good: 'tools', mult: 1.35, desc: 'Builders everywhere want Tools: Tools +35%.' },
    { id: 'copperrush', name: 'Copper Rush!', good: 'wire', mult: 1.35, desc: 'Wire demand spikes: Wire +35%, Parts +15%.' },
    { id: 'steelorders', name: 'Steel Orders!', good: 'machines', mult: 1.3, desc: 'A railway orders Machines: Machines +30%.' },
    { id: 'coalsqueeze', name: 'Coal Squeeze', good: 'coal', mult: 1.5, desc: 'Coal is scarce: Coal +50%, Alloy -10%.' },
    { id: 'ingotglut', name: 'Ingot Glut', good: 'ingot', mult: 0.7, desc: 'Too many Ingots: Ingot -30%. Sell finished goods!' },
    { id: 'festival', name: 'Foundry Festival', good: 'parts', mult: 1.25, desc: 'Festival crowds buy Parts +25% and Tools +10%.' }
  ];

  // Deterministic RNG (mulberry32) so a seeded run replays exactly.
  function makeRng(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function emptyStock() {
    var s = {};
    for (var i = 0; i < GOOD_ORDER.length; i++) s[GOOD_ORDER[i]] = 0;
    return s;
  }

  function newGame(seed) {
    var plots = [];
    for (var i = 0; i < PLOT_COUNT; i++) plots.push(null);
    var workers = {};
    for (var w = 0; w < WORKER_ORDER.length; w++) {
      workers[WORKER_ORDER[w]] = { n: 1, fatigue: 10 };
    }
    var prices = {};
    for (var g = 0; g < GOOD_ORDER.length; g++) prices[GOOD_ORDER[g]] = GOODS[GOOD_ORDER[g]].price;
    return {
      seed: seed || 20261203,
      money: START_MONEY,
      day: 1,
      maxDays: MAX_DAYS,
      goal: GOAL_MONEY,
      plots: plots,
      workers: workers,
      stock: emptyStock(),
      research: {},
      prices: prices,
      event: null,
      eventDaysLeft: 0,
      orders: [],
      ledger: [],
      log: ['Day 1 — The foundry yard is yours. Build, hire, and reach $50,000 in 30 days.'],
      stats: {
        revenue: 0, wagesPaid: 0, buildSpent: 0, researchSpent: 0,
        repairsPaid: 0, breakdowns: 0, lateOrders: 0, lateOrderLoss: 0,
        ordersDone: 0, orderBonus: 0, goodsSold: 0
      },
      // Avoidable losses: money lost to mistakes the player could have prevented.
      avoidable: { breakdowns: 0, lateOrders: 0, fatigue: 0 },
      over: false,
      won: false,
      selectedPlot: -1,
      selectedBuild: null,
      view: 'play'
    };
  }

  // A mid-run yard (day 14, all 12 plots built) for the title / play / staff views.
  // Built by the game's own build/upgrade calls, never by hand-editing plots.
  function demoState(economy) {
    var s = newGame(424242);
    economy.autoBotDay(s, 14);
    return s;
  }

  global.Ironworks = global.Ironworks || {};
  global.Ironworks.state = {
    GOAL_MONEY: GOAL_MONEY, MAX_DAYS: MAX_DAYS, START_MONEY: START_MONEY,
    PLOT_COUNT: PLOT_COUNT, WAGE_PER_WORKER: WAGE_PER_WORKER, REPAIR_COST: REPAIR_COST,
    HEAT_PER_DAY: HEAT_PER_DAY, HEAT_BREAKDOWN: HEAT_BREAKDOWN,
    BUILDINGS: BUILDINGS, BUILD_ORDER: BUILD_ORDER, TIER_MULT: TIER_MULT,
    TIER_COST_MULT: TIER_COST_MULT, GOODS: GOODS, GOOD_ORDER: GOOD_ORDER,
    FINISHED_GOODS: FINISHED_GOODS, WORKERS: WORKERS, WORKER_ORDER: WORKER_ORDER,
    RESEARCH: RESEARCH, EVENTS: EVENTS,
    makeRng: makeRng, emptyStock: emptyStock, newGame: newGame, demoState: demoState
  };
})(typeof window !== 'undefined' ? window : globalThis);
