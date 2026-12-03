// events.js — ambient animation: trucks rolling in, coins flying, heat shimmer state.
import { GOODS } from './data.js';

// Advance truck + coin particles one frame. dt is in seconds. Coins live in the
// full-app layer now (road y≈640 up to the strip y≈30), so they are kept while
// on screen, not while inside the old 24px lane.
export function animate(state, dt) {
  for (const t of state.trucks) t.x += dt * 260;
  state.trucks = state.trucks.filter((t) => t.x < 1400);
  for (const c of state.coins) { c.y += c.vy * dt * 40; c.vy += dt * 3; c.x -= dt * 40; }
  state.coins = state.coins.filter((c) => c.y < 700 && c.y > -40);
}

// Spawn a delivery truck on the road lane when the stall sells a batch, and a
// coin that arcs from the road up toward the money counter.
export function maybeTruck(state, earned) {
  if (earned > 0 && state.trucks.length < 3 && Math.random() < 0.5) {
    state.trucks.push({ x: -80, kind: 'sale', label: `+$${earned.toLocaleString('en-US')}` });
  }
  if (earned > 0 && state.coins.length < 8) {
    state.coins.push({ x: 640 + Math.random() * 120, y: 610, vy: -9, txt: `🪙 +$${earned.toLocaleString('en-US')}` });
  }
}

// The "bad month you could have avoided" analysis for the profit screen.
export function badMonth(state) {
  const t = state.totals;
  const causes = [];
  if (t.breakdowns > 0) {
    causes.push({
      title: `🔥 ${t.breakdowns} furnace breakdown${t.breakdowns > 1 ? 's' : ''} — $${(t.repairs + t.breakdowns * 120).toLocaleString('en-US')} lost`,
      tip: 'Vent smelters and forges before heat hits 100, or research Cooling Vents.',
    });
  }
  if (t.lateOrders > 0) {
    causes.push({
      title: `⏰ ${t.lateOrders} late order${t.lateOrders > 1 ? 's' : ''} — penalties paid`,
      tip: 'Keep stock of tools, parts and machines ready before accepting big orders.',
    });
  }
  if (t.wages > t.sales * 0.5 && t.workers.length > 0) {
    causes.push({
      title: `👷 Wages ate $${t.wages.toLocaleString('en-US')} — over half of sales`,
      tip: 'Hire only the roles your buildings need, and rest tired staff instead of hiring more.',
    });
  }
  if (t.fines > 0) {
    causes.push({
      title: `🧑‍💼 $${t.fines.toLocaleString('en-US')} in safety fines`,
      tip: 'Fines are random, but a bigger warehouse and calmer shifts keep inspectors happy.',
    });
  }
  if (causes.length === 0) {
    causes.push({
      title: '✅ A clean run — no breakdowns, no late orders',
      tip: 'Your only leak was upkeep. Bigger tiers earn more per dollar of upkeep.',
    });
  }
  return causes;
}

export function stockSummary(state) {
  const order = ['oreIron', 'oreCopper', 'coal', 'ingot', 'wire', 'alloy', 'tools', 'parts', 'machines'];
  return order.map((g) => ({ good: g, icon: GOODS[g].icon, name: GOODS[g].name, qty: state.stock[g] || 0 }));
}
