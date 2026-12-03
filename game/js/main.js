// main.js — bootstrap, game loop, and deterministic ?shot= demo states for screenshots.
import { newState, mulberry32, fmt } from './state.js';
import { GOODS, GOAL_DAY } from './data.js';
import { tickHour, sellTick, endDay, spawnOrders, rollEvent, driftPrices } from './economy.js';
import { renderStrip, renderFloor, renderSlots, renderLane, renderPanel, renderMarket, renderLog, renderTitle, renderProfit } from './render.js';
import { bindUI } from './ui.js';
import { animate, maybeTruck } from './events.js';
import { sfx } from './audio.js';

const state = newState(); // single object, mutated in place so bindUI keeps the reference
let rng = mulberry32(state.seed);
let lastHour = 0;
let boardDirty = true; // slots + panel hold the clickable buttons: rebuild them only when
// their data actually changed (an action or a game hour), never every frame, so a
// button is never detached from the DOM under the player's cursor.

function setState(s) {
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, s);
  boardDirty = true;
}

function rerender() {
  renderStrip(state);
  renderSlots(state);
  renderPanel(state);
  renderMarket(state);
  renderLog(state);
  renderTitle(state);
  renderProfit(state);
  boardDirty = false;
}

// ---- deterministic demo states for ?shot= ----
function demoState(kind) {
  const s = newState();
  const r = mulberry32(20261203);
  s.screen = 'play';
  s.seed = 20261203;
  s.day = 12;
  s.hour = 14;
  s.money = 18420;
  s.prices = {};
  for (const k of Object.keys(GOODS)) s.prices[k] = 0.85 + r() * 0.5;
  const put = (i, type, tier, heat = 0) => { s.slots[i] = { type, tier, heat, broken: false, venting: false }; };
  put(0, 'mine', 2); put(1, 'mine', 1); put(2, 'smelter', 2, 62); put(3, 'smelter', 1, 34);
  put(4, 'forge', 2, 78); put(5, 'workshop', 1); put(6, 'warehouse', 2); put(7, 'stall', 2);
  put(8, 'stall', 1); put(9, 'forge', 1, 45); put(10, 'warehouse', 1); put(11, 'stall', 3);
  s.stock = { oreIron: 84, oreCopper: 41, coal: 57, ingot: 26, wire: 18, alloy: 9, tools: 14, parts: 11, machines: 4 };
  s.workers = [
    { role: 'miner', name: 'Budi', fatigue: 42 },
    { role: 'miner', name: 'Sari', fatigue: 61 },
    { role: 'smelter', name: 'Agus', fatigue: 73 },
    { role: 'smith', name: 'Dewi', fatigue: 28 },
  ];
  s.research = ['eff1', 'eff2', 'log1', 'log3', 'sal1'];
  s.orders = [
    { id: 'd1', good: 'tools', qty: 12, pay: 980, deadlineDay: 13, done: false, late: false },
    { id: 'd2', good: 'machines', qty: 3, pay: 760, deadlineDay: 14, done: false, late: false },
    { id: 'd3', good: 'parts', qty: 8, pay: 640, deadlineDay: 15, done: false, late: false },
  ];
  s.ledger = [
    { day: 9, income: 1420, expense: 860, note: '☀️ A quiet day at the foundry.' },
    { day: 10, income: 1980, expense: 940, note: '📈 Tool Boom' },
    { day: 11, income: 1240, expense: 1710, note: '🔥 Furnace Crack' },
    { day: 12, income: 2210, expense: 990, note: '🚚 Rush Order' },
  ];
  s.totals = { income: 18420, expense: 12980, sales: 15200, wages: 3420, upkeep: 5110, repairs: 480, research: 2450, fines: 150, breakdowns: 4, lateOrders: 2, ordersDone: 17, coins: 312 };
  s.totals._incomeAtDayStart = 16210;
  s.log = ['🚚 Order delivered: 10× Tools for $812.', '🔥 Smelter overheated and broke down! -$120 repair.', '📈 Tool Boom — Tools are in demand!'];
  s.event = { id: 'boom', name: '📈 Tool Boom', text: 'Tools are in demand! Tool prices +35% today.' };
  s.trucks = [
    { x: 420, kind: 'sale', label: '+$812' },
    { x: 180, kind: 'order', label: '+$640' },
    { x: 640, kind: 'sale', label: '+$486' },
  ];
  s.coins = [
    { x: 700, y: 610, vy: -9, txt: '🪙 +$812' },
    { x: 600, y: 500, vy: -9, txt: '🪙' },
    { x: 510, y: 400, vy: -9, txt: '🪙 +$486' },
    { x: 430, y: 290, vy: -9, txt: '🪙' },
    { x: 370, y: 190, vy: -9, txt: '🪙 +$640' },
  ];
  s.tab = 'build';
  s.selectedSlot = 2; // smelter selected: upgrade / vent / sell buttons visible
  if (kind === 'staff') s.tab = 'staff';
  if (kind === 'cover') {
    s.screen = 'title';
    s.selectedSlot = -1;
    // title card covers the middle: keep the coin trail on the visible edges
    s.coins = [
      { x: 120, y: 600, vy: -9, txt: '🪙 +$812' },
      { x: 190, y: 500, vy: -9, txt: '🪙' },
      { x: 250, y: 400, vy: -9, txt: '🪙 +$486' },
      { x: 1050, y: 580, vy: -9, txt: '🪙 +$640' },
      { x: 1120, y: 470, vy: -9, txt: '🪙' },
      { x: 1180, y: 360, vy: -9, txt: '🪙' },
    ];
  }
  if (kind === 'profit') {
    s.screen = 'profit';
    s.day = 31;
    s.money = 54820;
    s.won = true; s.over = true;
    s.ledger = [
      { day: 28, income: 4200, expense: 1500, note: '🚚 Rush Order' },
      { day: 29, income: 3900, expense: 1600, note: '📈 Tool Boom' },
      { day: 30, income: 5100, expense: 1700, note: '🚚 Rush Order' },
    ];
    s.totals = { income: 92400, expense: 41200, sales: 86100, wages: 12400, upkeep: 18900, repairs: 480, research: 8900, fines: 0, breakdowns: 2, lateOrders: 1, ordersDone: 58, coins: 2410 };
  }
  return s;
}

function applyShot() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (!shot) return false;
  if (shot === 'title') { setState(newState()); state.screen = 'title'; }
  else if (shot === 'cover') setState(demoState('cover'));
  else if (shot === 'play') setState(demoState('play'));
  else if (shot === 'staff') setState(demoState('staff'));
  else if (shot === 'profit') setState(demoState('profit'));
  else return false;
  state.paused = true; // freeze the demo for a clean screenshot
  rng = mulberry32(state.seed);
  rerender();
  document.body.classList.add('shot', 'shot-' + shot);
  return true;
}

// ---- live game loop ----
let acc = 0;
let lastT = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  // Pause freezes the ambient animation too, so a paused frame (and every
  // ?shot= demo) holds its trucks and coins exactly where they were.
  if (!state.paused) animate(state, dt);
  if (state.screen === 'play' && !state.paused) {
    acc += dt * state.speed;
    const hourLen = 1; // 1 real second = 1 game hour; 24h = 1 day
    while (acc >= hourLen) {
      acc -= hourLen;
      state.hour++;
      const prod = tickHour(state);
      const earned = sellTick(state);
      if (earned > 0) { maybeTruck(state, earned); sfx.coin(state.muted); }
      boardDirty = true; // heat, stock and orders moved: slots + panel need one rebuild
      if (state.hour >= 24) endDay(state, rng);
      if (state.screen === 'profit') { rerender(); return requestAnimationFrame(loop); }
    }
  }
  // Light refresh: trucks/coins move every frame; the text strip updates twice a
  // second; the button board only when boardDirty says its data changed.
  if (now - lastHour > 500) {
    lastHour = now;
    renderStrip(state); renderMarket(state); renderLog(state);
    if (boardDirty) { renderSlots(state); renderPanel(state); boardDirty = false; }
  }
  renderLane(state);
  requestAnimationFrame(loop);
}

function restart() {
  setState(newState());
  rng = mulberry32(state.seed);
  state.screen = 'play';
  driftPrices(state, rng);
  spawnOrders(state, rng, 3);
  rerender();
}

window.__ironworksRestart = restart;

document.getElementById('btn-start').addEventListener('click', () => {
  state.screen = 'play';
  if (!state._started) {
    state._started = true;
    driftPrices(state, rng);
    spawnOrders(state, rng, 3);
  }
  sfx.click(state.muted);
  rerender();
});

bindUI(state, rerender);
const isShot = applyShot();
if (!isShot) { state.screen = 'title'; rerender(); }
requestAnimationFrame(loop);
