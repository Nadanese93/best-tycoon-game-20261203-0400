// data.js — static definitions for IRONWORKS: Foundry Tycoon.
// Building types, tiers, supply chains, market goods, research tracks, events.
// No logic here; economy.js consumes these tables.
export const BUILDINGS = {
  mine: {
    name: 'Ore Mine', icon: '⛏️', color: '#8a6d3b', desc: 'Digs iron ore, copper ore and coal.',
    tiers: [
      { cost: 400, out: { oreIron: 6, oreCopper: 3, coal: 3 }, upkeep: 9 },
      { cost: 900, out: { oreIron: 12, oreCopper: 6, coal: 6 }, upkeep: 18 },
      { cost: 2000, out: { oreIron: 22, oreCopper: 11, coal: 11 }, upkeep: 33 },
    ],
  },
  smelter: {
    name: 'Smelter', icon: '🔥', color: '#c0392b', desc: 'Melts ore into ingots, wire and alloy. Runs hot.',
    heat: true,
    tiers: [
      { cost: 600, out: { ingot: 4, wire: 2, alloy: 1 }, need: { oreIron: 4, oreCopper: 2, coal: 2 }, upkeep: 14 },
      { cost: 1400, out: { ingot: 8, wire: 4, alloy: 2 }, need: { oreIron: 8, oreCopper: 4, coal: 4 }, upkeep: 26 },
      { cost: 3000, out: { ingot: 15, wire: 8, alloy: 4 }, need: { oreIron: 15, oreCopper: 8, coal: 8 }, upkeep: 47 },
    ],
  },
  forge: {
    name: 'Forge', icon: '⚒️', color: '#e67e22', desc: 'Hammers ingots into tools. Runs hot.',
    heat: true,
    tiers: [
      { cost: 900, out: { tools: 3 }, need: { ingot: 3 }, upkeep: 17 },
      { cost: 2000, out: { tools: 6 }, need: { ingot: 6 }, upkeep: 32 },
      { cost: 4200, out: { tools: 12 }, need: { ingot: 12 }, upkeep: 59 },
    ],
  },
  workshop: {
    name: 'Workshop', icon: '⚙️', color: '#2980b9', desc: 'Assembles wire into parts, alloy into machines.',
    tiers: [
      { cost: 1200, out: { parts: 3, machines: 1 }, need: { wire: 3, alloy: 2 }, upkeep: 20 },
      { cost: 2600, out: { parts: 6, machines: 2 }, need: { wire: 6, alloy: 3 }, upkeep: 38 },
      { cost: 5400, out: { parts: 12, machines: 4 }, need: { wire: 12, alloy: 6 }, upkeep: 69 },
    ],
  },
  warehouse: {
    name: 'Warehouse', icon: '📦', color: '#7f8c8d', desc: '+600 storage. Stock never spoils here.',
    tiers: [
      { cost: 500, storage: 600, upkeep: 6 },
      { cost: 1100, storage: 1400, upkeep: 11 },
      { cost: 2400, storage: 2600, upkeep: 21 },
    ],
  },
  stall: {
    name: 'Market Stall', icon: '🏪', color: '#27ae60', desc: 'Sells finished goods each day. More stalls, faster sales.',
    tiers: [
      { cost: 700, sellRate: 0.5, upkeep: 10 },
      { cost: 1500, sellRate: 0.9, upkeep: 19 },
      { cost: 3200, sellRate: 1.4, upkeep: 36 },
    ],
  },
};

export const BUILD_ORDER = ['mine', 'smelter', 'forge', 'workshop', 'warehouse', 'stall'];

export const GOODS = {
  oreIron: { name: 'Iron Ore', icon: '🪨', base: 6, chain: 'Iron' },
  oreCopper: { name: 'Copper Ore', icon: '🧱', base: 8, chain: 'Copper' },
  coal: { name: 'Coal', icon: '⬛', base: 5, chain: 'Steel' },
  ingot: { name: 'Iron Ingot', icon: '🔩', base: 22, chain: 'Iron' },
  wire: { name: 'Copper Wire', icon: '〰️', base: 26, chain: 'Copper' },
  alloy: { name: 'Steel Alloy', icon: '🛡️', base: 58, chain: 'Steel' },
  tools: { name: 'Tools', icon: '🔧', base: 58, chain: 'Iron' },
  parts: { name: 'Parts', icon: '⚙️', base: 66, chain: 'Copper' },
  machines: { name: 'Machines', icon: '🏭', base: 160, chain: 'Steel' },
};

export const CHAINS = [
  { name: 'Iron', icon: '⛓️', steps: 'Ore → Ingot → Tools', goods: ['oreIron', 'ingot', 'tools'] },
  { name: 'Copper', icon: '🔌', steps: 'Ore → Wire → Parts', goods: ['oreCopper', 'wire', 'parts'] },
  { name: 'Steel', icon: '🛠️', steps: 'Iron + Coal → Alloy → Machines', goods: ['coal', 'alloy', 'machines'] },
];

// Research: 3 tracks x 6 upgrades. cost grows; effect is a multiplier/bonus key.
export const RESEARCH = [
  { id: 'eff1', track: 'Efficiency', name: 'Better Pickaxes', cost: 300, desc: 'Mines dig +15% ore.', bonus: { mineOut: 0.15 } },
  { id: 'eff2', track: 'Efficiency', name: 'Blast Furnace', cost: 700, desc: 'Smelters output +15%.', bonus: { smeltOut: 0.15 } },
  { id: 'eff3', track: 'Efficiency', name: 'Power Hammers', cost: 1200, desc: 'Forges & workshops +15% output.', bonus: { makeOut: 0.15 } },
  { id: 'eff4', track: 'Efficiency', name: 'Double Shifts', cost: 2000, desc: 'All production +12%.', bonus: { allOut: 0.12 } },
  { id: 'eff5', track: 'Efficiency', name: 'Ore Sorting', cost: 3200, desc: 'Mines dig +20% ore.', bonus: { mineOut: 0.20 } },
  { id: 'eff6', track: 'Efficiency', name: 'Master Foundry', cost: 5000, desc: 'All production +20%.', bonus: { allOut: 0.20 } },
  { id: 'log1', track: 'Logistics', name: 'Cooling Vents', cost: 350, desc: 'Furnaces heat up 25% slower.', bonus: { heat: -0.25 } },
  { id: 'log2', track: 'Logistics', name: 'Bigger Racks', cost: 650, desc: '+300 storage capacity.', bonus: { storage: 300 } },
  { id: 'log3', track: 'Logistics', name: 'Conveyor Belts', cost: 1100, desc: 'Stalls sell +20% faster.', bonus: { sell: 0.20 } },
  { id: 'log4', track: 'Logistics', name: 'Insulated Crucibles', cost: 1900, desc: 'Furnaces heat up 30% slower.', bonus: { heat: -0.30 } },
  { id: 'log5', track: 'Logistics', name: 'Forklift Fleet', cost: 3000, desc: '+600 storage, stalls sell +25% faster.', bonus: { storage: 600, sell: 0.25 } },
  { id: 'log6', track: 'Logistics', name: 'Auto Venting', cost: 4800, desc: 'Furnaces never overheat below 90 heat.', bonus: { heatSafe: 90 } },
  { id: 'sal1', track: 'Sales', name: 'Polished Goods', cost: 400, desc: 'Sale prices +8%.', bonus: { price: 0.08 } },
  { id: 'sal2', track: 'Sales', name: 'Bulk Contracts', cost: 800, desc: 'Orders pay +15% more.', bonus: { orderPay: 0.15 } },
  { id: 'sal3', track: 'Sales', name: 'Brand Stamps', cost: 1400, desc: 'Sale prices +10%.', bonus: { price: 0.10 } },
  { id: 'sal4', track: 'Sales', name: 'Trade Fair Booth', cost: 2200, desc: 'One extra order each day.', bonus: { extraOrder: 1 } },
  { id: 'sal5', track: 'Sales', name: 'Export Licences', cost: 3400, desc: 'Sale prices +12%, orders pay +15%.', bonus: { price: 0.12, orderPay: 0.15 } },
  { id: 'sal6', track: 'Sales', name: 'Foundry Fame', cost: 5200, desc: 'Sale prices +15%. Demand never drops.', bonus: { price: 0.15, demandFloor: true } },
];

export const ROLES = [
  { id: 'miner', name: 'Miner', icon: '⛏️', wage: 30, boost: 'mine' },
  { id: 'smelter', name: 'Smelter', icon: '🔥', wage: 36, boost: 'smelter' },
  { id: 'smith', name: 'Smith', icon: '⚒️', wage: 42, boost: 'forge' },
  { id: 'hauler', name: 'Hauler', icon: '🚚', wage: 28, boost: 'sell' },
];

export const EVENT_DEFS = [
  { id: 'strike', name: '⛏️ Mine Strike', text: 'Miners walk out! Mines stop for a day.', weight: 3 },
  { id: 'crack', name: '🔥 Furnace Crack', text: 'A smelter cracked! It breaks down until repaired.', weight: 3 },
  { id: 'rush', name: '🚚 Rush Order', text: 'A big buyer wants goods TODAY. Extra order posted!', weight: 4 },
  { id: 'coalspike', name: '📈 Coal Price Spike', text: 'Coal prices jump +40% today.', weight: 3 },
  { id: 'boom', name: '📈 Tool Boom', text: 'Tools are in demand! Tool prices +35% today.', weight: 3 },
  { id: 'rain', name: '🌧️ Rainy Week', text: 'Wet roads slow deliveries. Sales -20% today.', weight: 2 },
  { id: 'inspector', name: '🧑‍💼 Safety Inspector', text: 'Inspector fines you $150 for dusty floors.', weight: 2 },
  { id: 'gift', name: '🎁 Scrap Windfall', text: 'A trader leaves scrap metal. +20 iron ore, +10 coal.', weight: 2 },
];

export const GOAL_MONEY = 50000;
export const GOAL_DAY = 30;
export const START_MONEY = 5000;
export const DAY_SECONDS = 24; // one in-game day = 24 real seconds at 1x
