// state.js — the single source of truth for an IRONWORKS run.
// Holds the starting state, the building/research catalogues and the
// pure helpers that create, reset and snapshot a run. No DOM here.
(function () {
  'use strict';

  // A run lasts 30 days. Win by holding $50,000 or more on day 30.
  var RUN_DAYS = 30;
  var GOAL_CASH = 50000;
  var START_CASH = 3500;
  var PLOTS = 12;

  // Building catalogue: six types, three tiers each (tier raises output).
  // cost is the tier-1 price; tier 2 costs 1.8x, tier 3 costs 3x.
  var BUILDINGS = {
    mine:      { key: 'mine',      name: 'Ore Mine',     cost: 400,  color: '#8a6d3b', glyph: '⛏', desc: 'Digs Iron + Copper ore', output: 'ore' },
    smelter:   { key: 'smelter',   name: 'Smelter',      cost: 600,  color: '#c0392b', glyph: '♨', desc: 'Ore → Ingots & Wire',   output: 'ingot' },
    forge:     { key: 'forge',     name: 'Forge',        cost: 900,  color: '#e67e22', glyph: '⚒', desc: 'Ingots → Tools & Parts', output: 'goods' },
    workshop:  { key: 'workshop',  name: 'Workshop',     cost: 1200, color: '#2980b9', glyph: '⚙', desc: 'Alloy → Machines',      output: 'machines' },
    warehouse: { key: 'warehouse', name: 'Warehouse',    cost: 500,  color: '#7f8c8d', glyph: '▣', desc: '+120 storage, +sell speed', output: 'storage' },
    market:    { key: 'market',    name: 'Market Stall', cost: 700,  color: '#27ae60', glyph: '$', desc: '+25% sell price, more buyers', output: 'sales' }
  };
  var BUILD_ORDER = ['mine', 'smelter', 'forge', 'workshop', 'warehouse', 'market'];

  // Commodities traded on the market. base is the day-1 price.
  var COMMODITIES = {
    ironOre:   { key: 'ironOre',   name: 'Iron Ore',   base: 14,  color: '#b0a090' },
    copperOre: { key: 'copperOre', name: 'Copper Ore', base: 17,  color: '#d08a4a' },
    ingot:     { key: 'ingot',     name: 'Iron Ingot', base: 45,  color: '#9aa5b1' },
    wire:      { key: 'wire',      name: 'Copper Wire',base: 55,  color: '#e0a050' },
    tools:     { key: 'tools',     name: 'Tools',      base: 120, color: '#e67e22' },
    parts:     { key: 'parts',     name: 'Parts',      base: 100, color: '#7fb3d5' },
    alloy:     { key: 'alloy',     name: 'Steel Alloy',base: 160, color: '#aab7c4' },
    machines:  { key: 'machines',  name: 'Machines',   base: 320, color: '#2980b9' }
  };
  var COMMODITY_ORDER = ['ironOre', 'copperOre', 'ingot', 'wire', 'tools', 'parts', 'alloy', 'machines'];

  // The three supply chains the yard is built around.
  var CHAINS = [
    { name: 'Iron Chain', steps: ['ironOre', 'ingot', 'tools'], buildings: ['mine', 'smelter', 'forge'] },
    { name: 'Copper Chain', steps: ['copperOre', 'wire', 'parts'], buildings: ['mine', 'smelter', 'forge'] },
    { name: 'Steel Chain', steps: ['ironOre', 'alloy', 'machines'], buildings: ['mine', 'smelter', 'workshop'] }
  ];

  // 18 research upgrades. effect is applied by economy.js / combos.js.
  var RESEARCH = [
    { id: 'cooling',   name: 'Cooling Vents',     cost: 600,  desc: 'Furnaces heat 40% slower' },
    { id: 'deepvein', name: 'Deep Veins',        cost: 800,  desc: 'Mines dig +3 ore / day' },
    { id: 'blast',    name: 'Blast Furnace',     cost: 900,  desc: 'Smelters convert +3 / day' },
    { id: 'anvil',    name: 'Master Anvils',     cost: 1000, desc: 'Forges craft +2 goods / day' },
    { id: 'cranes',   name: 'Overhead Cranes',   cost: 700,  desc: 'Haulers move +50% stock' },
    { id: 'shelves',  name: 'Tall Shelves',      cost: 500,  desc: '+200 storage capacity' },
    { id: 'hawker',   name: 'Hawker Charm',      cost: 650,  desc: 'Market stalls sell +15% price' },
    { id: 'ledger',   name: 'Double Ledger',     cost: 450,  desc: 'See tomorrow\'s price trend' },
    { id: 'overtime', name: 'Overtime Pay',      cost: 750,  desc: 'Workers tire 30% slower' },
    { id: 'lubricant',name: 'Graphite Lubricant',cost: 550,  desc: 'Wear builds 40% slower' },
    { id: 'alloysci', name: 'Alloy Science',     cost: 1200, desc: 'Workshops make +2 machines / day' },
    { id: 'rail',     name: 'Yard Rail',         cost: 1100, desc: 'All buildings +10% output' },
    { id: 'boiler',   name: 'Boiler Tuning',     cost: 850,  desc: 'Overdrive gives +60% instead of +40%' },
    { id: 'contracts',name: 'Guild Contracts',   cost: 950,  desc: 'Orders pay +20%' },
    { id: 'insurance',name: 'Breakdown Cover',   cost: 800,  desc: 'Repairs cost half' },
    { id: 'ads',      name: 'Town Crier Ads',    cost: 600,  desc: 'Buyers arrive 25% faster' },
    { id: 'safety',   name: 'Safety Helmets',    cost: 400,  desc: 'Fatigue cap raised, fewer accidents' },
    { id: 'magnet',   name: 'Magnet Sorting',    cost: 700,  desc: 'Smelters waste no ore' }
  ];

  // Worker roles. wage is paid per worker per day.
  var ROLES = {
    miners:   { key: 'miners',   name: 'Miners',   wage: 30, icon: '⛏' },
    smelters: { key: 'smelters', name: 'Smelters', wage: 40, icon: '♨' },
    smiths:   { key: 'smiths',   name: 'Smiths',   wage: 45, icon: '⚒' },
    haulers:  { key: 'haulers',  name: 'Haulers',  wage: 25, icon: '▣' }
  };
  var ROLE_ORDER = ['miners', 'smelters', 'smiths', 'haulers'];

  function freshState() {
    return {
      day: 1,
      cash: START_CASH,
      plots: [],            // 12 slots: null or {type, tier, heat, wear, overdrive}
      stock: { ironOre: 0, copperOre: 0, ingot: 0, wire: 0, tools: 0, parts: 0, alloy: 0, machines: 0 },
      workers: { miners: 2, smelters: 1, smiths: 1, haulers: 1 },
      fatigue: { miners: 10, smelters: 10, smiths: 10, haulers: 5 },
      research: {},         // id -> true
      prices: {},           // commodity -> current price
      history: {},          // commodity -> last 12 prices (sparkline)
      trend: {},            // commodity -> -1 | 0 | 1 (tomorrow's drift)
      orders: [],           // {commodity, qty, pay, deadline, done}
      ledger: [],           // {day, label, amount} newest first
      events: [],           // {day, text, kind}
      stats: {
        earned: 0, spent: 0, wages: 0, repairs: 0, lateOrders: 0, breakdowns: 0,
        unitsSold: 0, built: 0, upgrades: 0, avoided: 0
      },
      avoidable: [],        // {day, text, amount} losses the player could have prevented
      over: false, won: false,
      selectedBuild: 'mine',
      log: []
    };
  }

  function newGame() {
    var s = freshState();
    for (var i = 0; i < PLOTS; i++) s.plots.push(null);
    for (var k in COMMODITIES) {
      s.prices[k] = COMMODITIES[k].base;
      s.history[k] = [COMMODITIES[k].base];
      s.trend[k] = 0;
    }
    return s;
  }

  function totalStock(s) {
    var n = 0;
    for (var k in s.stock) n += s.stock[k];
    return n;
  }

  function storageCap(s) {
    var cap = 240;
    var wh = 0;
    s.plots.forEach(function (p) { if (p && p.type === 'warehouse') wh++; });
    cap += wh * 120;
    if (s.research.shelves) cap += 200;
    return cap;
  }

  function countBuildings(s, type) {
    var n = 0;
    s.plots.forEach(function (p) { if (p && p.type === type) n++; });
    return n;
  }

  function money(s) { return '$' + Math.round(s.cash).toLocaleString('en-US'); }

  window.IW = window.IW || {};
  window.IW.RUN_DAYS = RUN_DAYS;
  window.IW.GOAL_CASH = GOAL_CASH;
  window.IW.START_CASH = START_CASH;
  window.IW.PLOTS = PLOTS;
  window.IW.BUILDINGS = BUILDINGS;
  window.IW.BUILD_ORDER = BUILD_ORDER;
  window.IW.COMMODITIES = COMMODITIES;
  window.IW.COMMODITY_ORDER = COMMODITY_ORDER;
  window.IW.CHAINS = CHAINS;
  window.IW.RESEARCH = RESEARCH;
  window.IW.ROLES = ROLES;
  window.IW.ROLE_ORDER = ROLE_ORDER;
  window.IW.newGame = newGame;
  window.IW.totalStock = totalStock;
  window.IW.storageCap = storageCap;
  window.IW.countBuildings = countBuildings;
  window.IW.money = money;
})();
