// state.js — game state, seeded RNG, save/load, and demo states for screenshots.
import { START_MONEY, GOODS, BUILDINGS, RESEARCH } from './data.js';

const RESEARCH_MAP = Object.fromEntries(RESEARCH.map((r) => [r.id, r]));
export function researchById(id) { return RESEARCH_MAP[id] || null; }

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newState() {
  const stock = {};
  for (const k of Object.keys(GOODS)) stock[k] = 0;
  return {
    screen: 'title', // title | play | profit
    money: START_MONEY,
    day: 1,
    hour: 0, // 0..23 within the day
    speed: 1,
    paused: false,
    muted: false,
    slots: Array.from({ length: 12 }, () => null), // {type, tier, heat, broken, venting}
    stock,
    prices: {}, // per-good multiplier vs base, drifts daily
    workers: [], // {role, name, fatigue}
    research: [], // bought ids
    orders: [], // {id, good, qty, pay, deadlineDay, done, late}
    ledger: [], // {day, income, expense, note}
    totals: { income: 0, expense: 0, sales: 0, wages: 0, upkeep: 0, repairs: 0, research: 0, fines: 0, breakdowns: 0, lateOrders: 0, ordersDone: 0, coins: 0 },
    log: [],
    event: null, // today's event {id,name,text} or null
    eventDays: {},
    selectedSlot: -1,
    buildChoice: 'mine',
    tab: 'build',
    trucks: [], // animated {x, kind}
    coins: [], // flying coin particles {x,y,vy,txt}
    won: false,
    over: false,
    seed: (Math.random() * 1e9) | 0,
    rngState: 0,
  };
}

export function storageCap(state) {
  let cap = 600;
  for (const s of state.slots) {
    if (!s) continue;
    cap += BUILDINGS[s.type].tiers[s.tier - 1].storage || 0;
  }
  for (const id of state.research) {
    const r = researchById(id);
    if (r && r.bonus.storage) cap += r.bonus.storage;
  }
  return cap;
}

export function totalStock(state) {
  return Object.values(state.stock).reduce((a, b) => a + b, 0);
}

export function fmt(n) {
  const neg = n < 0;
  const v = Math.abs(Math.round(n));
  return (neg ? '-$' : '$') + v.toLocaleString('en-US');
}

export function saveGame(state) {
  try { localStorage.setItem('ironworks-save', JSON.stringify(state)); } catch { /* offline ok */ }
}
export function loadGame() {
  try {
    const raw = localStorage.getItem('ironworks-save');
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}
