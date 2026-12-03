// economy.js — production, market prices, orders, wages, ledger, day rollover.
import { BUILDINGS, GOODS, RESEARCH, ROLES, EVENT_DEFS, GOAL_DAY } from './data.js';
import { storageCap, researchById, fmt, totalStock } from './state.js';

export function bonuses(state) {
  const b = { mineOut: 0, smeltOut: 0, makeOut: 0, allOut: 0, heat: 0, sell: 0, price: 0, orderPay: 0, extraOrder: 0, heatSafe: 0, demandFloor: false, storage: 0 };
  for (const id of state.research) {
    const r = researchById(id);
    if (!r) continue;
    for (const [k, v] of Object.entries(r.bonus)) {
      if (k === 'demandFloor') b.demandFloor = true;
      else if (k === 'heatSafe') b.heatSafe = Math.max(b.heatSafe, v);
      else b[k] = (b[k] || 0) + v;
    }
  }
  return b;
}

export function priceOf(state, good) {
  const base = GOODS[good].base;
  let m = state.prices[good] ?? 1;
  if (state.event && state.event.id === 'coalspike' && good === 'coal') m *= 1.4;
  if (state.event && state.event.id === 'boom' && good === 'tools') m *= 1.35;
  if (state.event && state.event.id === 'rain') m *= 0.9;
  const b = bonuses(state);
  return Math.max(1, Math.round(base * m * (1 + b.price)));
}

export function driftPrices(state, rng) {
  for (const k of Object.keys(GOODS)) {
    const cur = state.prices[k] ?? 1;
    let next = cur + (rng() - 0.5) * 0.24;
    next = Math.max(0.6, Math.min(1.7, next));
    state.prices[k] = Math.round(next * 100) / 100;
  }
}

export function workerCount(state, role) {
  return state.workers.filter((w) => w.role === role).length;
}

export function staffBoost(state, kind) {
  // kind: 'mine' | 'smelter' | 'forge' | 'sell'
  const role = kind === 'mine' ? 'miner' : kind === 'smelter' ? 'smelter' : kind === 'forge' ? 'smith' : 'hauler';
  const n = workerCount(state, role);
  const tired = state.workers.filter((w) => w.role === role && w.fatigue >= 80).length;
  return 1 + 0.12 * n - 0.08 * tired;
}

// One in-game hour of production. Returns a summary of what happened.
export function tickHour(state) {
  const b = bonuses(state);
  const cap = storageCap(state);
  const strike = state.event && state.event.id === 'strike';
  let produced = 0, consumed = 0;

  for (const s of state.slots) {
    if (!s || s.broken) continue;
    const def = BUILDINGS[s.type];
    const tier = def.tiers[s.tier - 1];
    if (s.type === 'mine' && strike) continue;
    if (s.type === 'smelter' || s.type === 'forge') {
      // heat rises while working; venting cools instead of producing
      if (s.venting) { s.heat = Math.max(0, s.heat - 18); if (s.heat <= 5) s.venting = false; continue; }
      const heatGain = (s.type === 'smelter' ? 5 : 4) * (1 + b.heat);
      s.heat = Math.min(100, s.heat + heatGain);
      if (b.heatSafe && s.heat > b.heatSafe) s.heat = b.heatSafe; // Auto Venting caps heat
      if (s.heat >= 100) {
        s.broken = true; s.heat = 100;
        state.totals.breakdowns++;
        state.totals.repairs += 120;
        state.money -= 120;
        state.log.unshift(`🔥 ${def.name} overheated and broke down! -$120 repair.`);
        continue;
      }
    }
    // consume inputs
    if (tier.need) {
      let ok = true;
      for (const [g, q] of Object.entries(tier.need)) if ((state.stock[g] || 0) < q) { ok = false; break; }
      if (!ok) continue;
      for (const [g, q] of Object.entries(tier.need)) { state.stock[g] -= q; consumed += q; }
    }
    // produce outputs
    if (tier.out) {
      let mult = 1 + b.allOut;
      if (s.type === 'mine') mult *= (1 + b.mineOut) * staffBoost(state, 'mine');
      if (s.type === 'smelter') mult *= (1 + b.smeltOut) * staffBoost(state, 'smelter');
      if (s.type === 'forge' || s.type === 'workshop') mult *= (1 + b.makeOut) * (s.type === 'forge' ? staffBoost(state, 'forge') : 1);
      for (const [g, q] of Object.entries(tier.out)) {
        const add = Math.max(1, Math.round(q * mult));
        const room = Math.max(0, cap - totalStock(state)); // storage cap is shared across all goods
        state.stock[g] = (state.stock[g] || 0) + Math.min(add, room);
        produced += Math.min(add, room);
      }
    }
  }
  return { produced, consumed };
}

export function sellTick(state) {
  // Market stalls sell finished goods each hour. Total units sold per hour is capped
  // by the stalls' combined rate, so more stalls (and better tiers) sell faster —
  // but one stall can only move a few units an hour, however full the shelves are.
  let rate = 0;
  for (const s of state.slots) {
    if (!s || s.type !== 'stall' || s.broken) continue;
    rate += BUILDINGS.stall.tiers[s.tier - 1].sellRate;
  }
  if (rate <= 0) return 0;
  const b = bonuses(state);
  rate *= (1 + b.sell) * staffBoost(state, 'sell');
  if (state.event && state.event.id === 'rain') rate *= 0.8;
  let budget = Math.max(1, Math.round(rate * 2));
  const sellables = ['tools', 'parts', 'machines', 'ingot', 'wire', 'alloy'];
  let earned = 0;
  while (budget > 0) {
    let sold = false;
    for (const g of sellables) {
      if (budget <= 0) break;
      if ((state.stock[g] || 0) <= 0) continue;
      state.stock[g] -= 1;
      earned += priceOf(state, g);
      state.totals.coins += 1;
      budget -= 1;
      sold = true;
    }
    if (!sold) break;
  }
  if (earned > 0) {
    state.money += earned;
    state.totals.income += earned;
    state.totals.sales += earned;
  }
  return earned;
}

export function dailyCosts(state) {
  let upkeep = 0;
  for (const s of state.slots) {
    if (!s) continue;
    upkeep += BUILDINGS[s.type].tiers[s.tier - 1].upkeep;
  }
  let wages = 0;
  for (const w of state.workers) {
    const role = ROLES.find((r) => r.id === w.role);
    wages += role.wage;
    w.fatigue = Math.min(100, w.fatigue + 6);
  }
  const total = upkeep + wages;
  state.money -= total;
  state.totals.expense += total;
  state.totals.upkeep += upkeep;
  state.totals.wages += wages;
  return { upkeep, wages, total };
}

export function spawnOrders(state, rng, count) {
  const sellables = ['tools', 'parts', 'machines', 'ingot', 'wire', 'alloy'];
  for (let i = 0; i < count; i++) {
    const g = sellables[Math.floor(rng() * sellables.length)];
    const qty = 4 + Math.floor(rng() * 10);
    const b = bonuses(state);
    const pay = Math.round(qty * priceOf(state, g) * (1.25 + rng() * 0.4) * (1 + b.orderPay));
    state.orders.push({
      id: 'o' + state.day + '-' + Math.floor(rng() * 1e6).toString(36),
      good: g, qty, pay,
      deadlineDay: state.day + 3 + Math.floor(rng() * 3),
      done: false, late: false,
    });
  }
}

export function fulfillOrder(state, orderId) {
  const o = state.orders.find((x) => x.id === orderId);
  if (!o || o.done) return false;
  if ((state.stock[o.good] || 0) < o.qty) return false;
  state.stock[o.good] -= o.qty;
  state.money += o.pay;
  state.totals.income += o.pay;
  state.totals.sales += o.pay;
  state.totals.ordersDone++;
  o.done = true;
  state.trucks.push({ x: -80, kind: 'order', label: `+$${o.pay.toLocaleString('en-US')}` });
  state.coins.push({ x: 640, y: 610, vy: -9, txt: `🪙 +$${o.pay.toLocaleString('en-US')}` });
  state.log.unshift(`🚚 Order delivered: ${o.qty}× ${GOODS[o.good].name} for ${fmt(o.pay)}.`);
  return true;
}

export function rollEvent(state, rng) {
  const totalW = EVENT_DEFS.reduce((a, e) => a + e.weight, 0);
  let roll = rng() * totalW;
  let picked = null;
  for (const e of EVENT_DEFS) { roll -= e.weight; if (roll <= 0) { picked = e; break; } }
  if (!picked) picked = EVENT_DEFS[0];
  state.event = picked;
  state.eventDays[state.day] = picked.id;
  if (picked.id === 'crack') {
    const sm = state.slots.find((s) => s && s.type === 'smelter' && !s.broken);
    if (sm) { sm.broken = true; state.totals.breakdowns++; }
  }
  if (picked.id === 'inspector') { state.money -= 150; state.totals.expense += 150; state.totals.fines += 150; }
  if (picked.id === 'gift') { state.stock.oreIron += 20; state.stock.coal += 10; }
  if (picked.id === 'rush') spawnOrders(state, rng, 1);
  state.log.unshift(`${picked.name} — ${picked.text}`);
  return picked;
}

export function endDay(state, rng) {
  // late orders
  for (const o of state.orders) {
    if (!o.done && o.deadlineDay < state.day) {
      o.late = true;
      state.totals.lateOrders++;
      state.money -= Math.round(o.pay * 0.2);
      state.totals.expense += Math.round(o.pay * 0.2);
      state.log.unshift(`⏰ Order late: ${o.qty}× ${GOODS[o.good].name} — penalty ${fmt(Math.round(o.pay * 0.2))}.`);
    }
  }
  state.orders = state.orders.filter((o) => !o.done && !o.late);
  const costs = dailyCosts(state);
  const dayIncome = state.totals.income - (state.totals._incomeAtDayStart || 0);
  state.totals._incomeAtDayStart = state.totals.income;
  state.ledger.push({ day: state.day, income: dayIncome, expense: costs.total, note: state.event ? state.event.name : '—' });
  state.day++;
  state.hour = 0;
  driftPrices(state, rng);
  const b = bonuses(state);
  spawnOrders(state, rng, 1 + b.extraOrder);
  if (rng() < 0.55) rollEvent(state, rng); else state.event = null;
  if (state.day > GOAL_DAY) {
    state.over = true;
    state.won = state.money >= 50000;
    state.screen = 'profit';
  }
}

export function buildCost(state, type, tier) {
  return BUILDINGS[type].tiers[tier - 1].cost;
}

export function canAfford(state, n) { return state.money >= n; }

export function placeBuilding(state, slotIdx, type) {
  const cost = buildCost(state, type, 1);
  if (state.slots[slotIdx] || !canAfford(state, cost)) return false;
  state.money -= cost;
  state.totals.expense += cost;
  state.slots[slotIdx] = { type, tier: 1, heat: 0, broken: false, venting: false };
  state.log.unshift(`🏗️ Built ${BUILDINGS[type].name} for ${fmt(cost)}.`);
  return true;
}

export function upgradeBuilding(state, slotIdx) {
  const s = state.slots[slotIdx];
  if (!s || s.tier >= 3) return false;
  const cost = buildCost(state, s.type, s.tier + 1);
  if (!canAfford(state, cost)) return false;
  state.money -= cost;
  state.totals.expense += cost;
  s.tier++;
  s.heat = Math.max(0, s.heat - 20);
  state.log.unshift(`⬆️ ${BUILDINGS[s.type].name} upgraded to Tier ${s.tier} for ${fmt(cost)}.`);
  return true;
}

export function repairBuilding(state, slotIdx) {
  const s = state.slots[slotIdx];
  if (!s || !s.broken) return false;
  const cost = 120;
  if (!canAfford(state, cost)) return false;
  state.money -= cost;
  state.totals.expense += cost;
  state.totals.repairs += cost;
  s.broken = false; s.heat = 30;
  state.log.unshift(`🔧 Repaired ${BUILDINGS[s.type].name} for ${fmt(cost)}.`);
  return true;
}

export function sellBuilding(state, slotIdx) {
  const s = state.slots[slotIdx];
  if (!s) return false;
  const refund = Math.round(buildCost(state, s.type, s.tier) * 0.5);
  state.money += refund;
  state.slots[slotIdx] = null;
  state.log.unshift(`💰 Sold ${BUILDINGS[s.type].name} for ${fmt(refund)}.`);
  return true;
}

export const WORKER_NAMES = ['Budi', 'Sari', 'Agus', 'Dewi', 'Joko', 'Rina', 'Eko', 'Maya', 'Andi', 'Lina', 'Rudi', 'Tina'];

export function hireWorker(state, role) {
  const def = ROLES.find((r) => r.id === role);
  if (!def || !canAfford(state, 50)) return false;
  state.money -= 50;
  state.totals.expense += 50;
  const name = WORKER_NAMES[(state.workers.length + state.day) % WORKER_NAMES.length];
  state.workers.push({ role, name, fatigue: 10 });
  state.log.unshift(`👷 Hired ${name} the ${def.name} ($50 signing fee).`);
  return true;
}

export function restWorkers(state) {
  for (const w of state.workers) w.fatigue = Math.max(0, w.fatigue - 50);
  state.log.unshift('😴 Workers took a rest shift. Fatigue down.');
}

export function buyResearch(state, id) {
  const r = RESEARCH.find((x) => x.id === id);
  if (!r || state.research.includes(id) || !canAfford(state, r.cost)) return false;
  state.money -= r.cost;
  state.totals.expense += r.cost;
  state.totals.research += r.cost;
  state.research.push(id);
  state.log.unshift(`🔬 Researched: ${r.name} for ${fmt(r.cost)}.`);
  return true;
}
