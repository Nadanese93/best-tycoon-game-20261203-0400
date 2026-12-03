// render.js — turns state into DOM. Pure view code; economy.js owns the numbers.
import { BUILDINGS, BUILD_ORDER, GOODS, CHAINS, RESEARCH, ROLES, GOAL_MONEY, GOAL_DAY } from './data.js';
import { fmt, storageCap, totalStock } from './state.js';
import { stockSummary, badMonth } from './events.js';
import { bonuses, priceOf } from './economy.js';

const $ = (id) => document.getElementById(id);
let lastMoney = null; // pulse the money counter when coins land

export function renderStrip(state) {
  const goalPct = Math.min(100, Math.round((state.money / GOAL_MONEY) * 100));
  const cap = storageCap(state);
  const used = totalStock(state);
  const moneyEl = $('strip-money');
  moneyEl.textContent = fmt(state.money);
  if (lastMoney !== null && state.money > lastMoney) {
    moneyEl.classList.remove('bump');
    void moneyEl.offsetWidth; // restart the pulse animation
    moneyEl.classList.add('bump');
  }
  lastMoney = state.money;
  $('strip-day').textContent = `Day ${state.day}/${GOAL_DAY}`;
  $('strip-clock').textContent = `${String(state.hour).padStart(2, '0')}:00`;
  $('strip-goal').textContent = `${goalPct}% to ${fmt(GOAL_MONEY)}`;
  $('strip-goalbar').style.width = `${goalPct}%`;
  $('strip-stock').textContent = `📦 Stock ${used}/${cap} · 🔧 ${fmt(state.totals.sales)} sold · 📋 ${state.orders.filter((o) => !o.done).length} orders`;
  $('btn-speed').textContent = state.paused ? '▶️ Resume' : `⏩ ${state.speed}x`;
  $('btn-mute').textContent = state.muted ? '🔇 Muted' : '🔊 Sound';
}

export function renderSlots(state) {
  const floor = $('floor-grid');
  let html = '';
  state.slots.forEach((s, i) => {
    if (!s) {
      html += `<button class="slot empty" data-action="select-slot" data-slot="${i}" title="Empty plot — click to build">
        <span class="slot-ghost"></span><span class="slot-plus">＋</span><span class="slot-label">Empty Plot</span></button>`;
      return;
    }
    const def = BUILDINGS[s.type];
    const tier = def.tiers[s.tier - 1];
    const heatBar = def.heat ? `<div class="heat"><div class="heat-fill ${s.heat > 75 ? 'hot' : ''}" style="width:${s.heat}%"></div></div>
      <div class="heat-label">🌡️ ${Math.round(s.heat)}° ${s.venting ? '· venting…' : ''}</div>` : '';
    const broken = s.broken ? `<div class="broken">💥 BROKEN — repair $120</div>` : '';
    const prod = tier.out ? Object.entries(tier.out).map(([g, q]) => `${GOODS[g].icon}${q}/h`).join(' ') : (tier.storage ? `+${tier.storage} storage` : `sells ${Math.round(tier.sellRate * 100)}%`);
    const chimney = def.heat ? '<span class="iso-chimney"></span>' : '';
    html += `<button class="slot built ${s.broken ? 'is-broken' : ''}" data-action="select-slot" data-slot="${i}" style="--bc:${def.color}">
      <span class="iso iso-${s.type}">${chimney}<span class="iso-roof"></span><span class="iso-face"><span class="iso-icon">${def.icon}</span></span></span>
      <span class="slot-name">${def.name}</span>
      <span class="slot-tier">${'★'.repeat(s.tier)}${'☆'.repeat(3 - s.tier)}</span>
      <span class="slot-prod">${prod}</span>${heatBar}${broken}</button>`;
  });
  floor.innerHTML = html;
}

export function renderLane(state) {
  // Trucks roll in the road lane; coins fly in the full-app layer, arcing from
  // the road up toward the money counter — never clipped by the lane.
  const lane = $('road-lane');
  lane.innerHTML = state.trucks.map((t) => `<span class="truck" style="left:${t.x}px">🚚<b>${t.label || ''}</b></span>`).join('');
  const layer = $('coin-layer');
  if (layer) layer.innerHTML = state.coins.map((c) => `<span class="coin-fly" style="left:${c.x}px;top:${c.y}px">${c.txt || '🪙'}</span>`).join('');
  $('road-label').textContent = state.trucks.length ? 'Deliveries rolling out…' : '🚚 Delivery road — orders leave here';
}

export function renderFloor(state) {
  renderSlots(state);
  renderLane(state);
}

export function renderPanel(state) {
  const tab = state.tab;
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  const p = $('panel-body');
  if (tab === 'build') p.innerHTML = buildTab(state);
  else if (tab === 'orders') p.innerHTML = ordersTab(state);
  else if (tab === 'staff') p.innerHTML = staffTab(state);
  else if (tab === 'research') p.innerHTML = researchTab(state);
  else if (tab === 'ledger') p.innerHTML = ledgerTab(state);
}

function buildTab(state) {
  const sel = state.selectedSlot;
  let html = '<h3>🏗️ Build Bar — 6 buildings × 3 tiers</h3>';
  html += '<div class="build-grid">' + BUILD_ORDER.map((t) => {
    const def = BUILDINGS[t];
    const c = def.tiers[0].cost;
    const afford = state.money >= c;
    return `<button class="build-card ${state.buildChoice === t ? 'chosen' : ''} ${afford ? '' : 'cant'}" data-action="choose-build" data-type="${t}" style="--bc:${def.color}">
      <span class="bc-icon">${def.icon}</span><b>${def.name}</b>
      <span class="bc-cost">${fmt(c)}</span><span class="bc-desc">${def.desc}</span></button>`;
  }).join('') + '</div>';
  html += '<div class="chains">' + CHAINS.map((c) => `<div class="chain"><b>${c.icon} ${c.name}</b><span>${c.steps}</span></div>`).join('') + '</div>';
  if (sel >= 0) {
    const s = state.slots[sel];
    html += `<div class="slot-detail">`;
    if (!s) {
      html += `<p>Plot ${sel + 1} is empty. Pick a building above, then:</p>
        <button class="btn primary" data-action="place" data-slot="${sel}">Build ${BUILDINGS[state.buildChoice].name} — ${fmt(BUILDINGS[state.buildChoice].tiers[0].cost)}</button>`;
    } else {
      const def = BUILDINGS[s.type];
      html += `<p><b>${def.icon} ${def.name}</b> — Tier ${s.tier}/3 · upkeep ${fmt(def.tiers[s.tier - 1].upkeep)}/day</p><div class="row">`;
      if (s.tier < 3) html += `<button class="btn primary" data-action="upgrade" data-slot="${sel}">⬆️ Upgrade to T${s.tier + 1} — ${fmt(def.tiers[s.tier].cost)}</button>`;
      if (def.heat && !s.broken) html += `<button class="btn" data-action="vent" data-slot="${sel}">💨 Vent furnace</button>`;
      if (s.broken) html += `<button class="btn danger" data-action="repair" data-slot="${sel}">🔧 Repair — $120</button>`;
      html += `<button class="btn" data-action="sell" data-slot="${sel}">💰 Sell (+${fmt(Math.round(def.tiers[s.tier - 1].cost * 0.5))})</button></div>`;
    }
    html += `</div>`;
  } else {
    html += `<p class="hint">👆 Click a plot on the factory floor to build, upgrade, vent or repair.</p>`;
  }
  return html;
}

function ordersTab(state) {
  let html = '<h3>📋 Customer Orders — deliver before the deadline</h3>';
  const open = state.orders.filter((o) => !o.done);
  if (!open.length) return html + '<p class="hint">No open orders. New ones arrive each morning.</p>';
  html += open.map((o) => {
    const have = state.stock[o.good] || 0;
    const ok = have >= o.qty;
    const due = o.deadlineDay - state.day;
    return `<div class="order ${due <= 0 ? 'urgent' : ''}">
      <span class="o-icon">${GOODS[o.good].icon}</span>
      <span class="o-text"><b>${o.qty}× ${GOODS[o.good].name}</b> — have ${have} · pays <b>${fmt(o.pay)}</b><br>
      <small>Due Day ${o.deadlineDay} (${due <= 0 ? 'TODAY!' : due + ' day' + (due > 1 ? 's' : '') + ' left'}) · market ${fmt(priceOf(state, o.good))}/unit</small></span>
      <button class="btn ${ok ? 'primary' : ''}" data-action="fulfill" data-order="${o.id}" ${ok ? '' : 'disabled'}>${ok ? '🚚 Deliver' : 'Need stock'}</button>
    </div>`;
  }).join('');
  return html;
}

function staffTab(state) {
  let html = '<h3>👷 Worker Shifts — 4 roles, wages paid daily</h3>';
  const wages = state.workers.reduce((a, w) => a + (ROLES.find((r) => r.id === w.role) || { wage: 0 }).wage, 0);
  html += `<p class="hint" style="margin:0 0 6px">🧑‍🤝‍🧑 ${state.workers.length} on shift · 💰 wages ${fmt(wages)}/day · 😴 rest drops fatigue −50</p>`;
  html += '<div class="roles">' + ROLES.map((r) => {
    const n = workerCount(state, r.id);
    const tired = state.workers.filter((w) => w.role === r.id && w.fatigue >= 80).length;
    return `<div class="role"><span class="r-icon">${r.icon}</span><b>${r.name}s</b><span>${n} hired${tired ? ` · ${tired} exhausted` : ''}</span>
      <span>wage ${fmt(r.wage)}/day</span>
      <button class="btn small" data-action="hire" data-role="${r.id}">Hire — $50</button></div>`;
  }).join('') + '</div>';
  if (state.workers.length) {
    html += '<div class="workers">' + state.workers.map((w) => {
      const role = ROLES.find((r) => r.id === w.role);
      return `<div class="worker"><span>${role.icon} <b>${w.name}</b> · ${role.name}</span>
        <span class="fat">Fatigue <div class="fat-bar"><div style="width:${w.fatigue}%" class="${w.fatigue >= 80 ? 'hot' : ''}"></div></div> ${Math.round(w.fatigue)}%</span></div>`;
    }).join('') + '</div>';
    html += `<button class="btn" data-action="rest">😴 Rest shift — fatigue −50 for all</button>`;
  } else {
    html += '<p class="hint">No workers yet. Hire miners to boost mines, smelters for smelters, smiths for forges, haulers for faster sales.</p>';
  }
  return html;
  function workerCount(st, role) { return st.workers.filter((w) => w.role === role).length; }
}

function researchTab(state) {
  const b = bonuses(state);
  let html = `<h3>🔬 Research — 18 upgrades in 3 tracks (${state.research.length}/18 bought)</h3>`;
  const tracks = ['Efficiency', 'Logistics', 'Sales'];
  html += tracks.map((tr) => `<div class="track"><h4>${tr}</h4>` + RESEARCH.filter((r) => r.track === tr).map((r) => {
    const owned = state.research.includes(r.id);
    const afford = state.money >= r.cost;
    return `<button class="res ${owned ? 'owned' : ''} ${afford && !owned ? '' : 'cant'}" data-action="research" data-id="${r.id}" ${owned ? 'disabled' : ''}>
      <b>${owned ? '✅ ' : ''}${r.name}</b><span>${r.desc}</span><span class="res-cost">${owned ? 'OWNED' : fmt(r.cost)}</span></button>`;
  }).join('') + '</div>').join('');
  return html;
}

function ledgerTab(state) {
  const t = state.totals;
  let html = `<h3>📒 Ledger — profit &amp; loss, live</h3>
  <div class="ledger-sum">
    <div><span>Income</span><b class="good">${fmt(t.income)}</b></div>
    <div><span>Expenses</span><b class="bad">${fmt(t.expense)}</b></div>
    <div><span>Net</span><b class="${t.income - t.expense >= 0 ? 'good' : 'bad'}">${fmt(t.income - t.expense)}</b></div>
    <div><span>Breakdowns</span><b>${t.breakdowns}</b></div>
    <div><span>Late orders</span><b>${t.lateOrders}</b></div>
  </div>
  <div class="ledger-rows">` + state.ledger.slice(-8).reverse().map((l) => {
    const net = l.income - l.expense;
    return `<div class="lrow"><span>Day ${l.day}</span><span>${l.note}</span><span class="good">+${fmt(l.income)}</span><span class="bad">−${fmt(l.expense)}</span><b class="${net >= 0 ? 'good' : 'bad'}">${fmt(net)}</b></div>`;
  }).join('') + '</div>';
  if (!state.ledger.length) html += '<p class="hint">No days closed yet. The ledger fills at the end of each day.</p>';
  return html;
}

export function renderMarket(state) {
  $('market').innerHTML = stockSummary(state).map((s) => {
    const p = priceOf(state, s.good);
    const m = state.prices[s.good] ?? 1;
    const arrow = m > 1.05 ? ' <b class="good">▲</b>' : m < 0.95 ? ' <b class="bad">▼</b>' : '';
    return `<span class="mkt" title="${s.name} — ${fmt(p)} each">${s.icon} ${s.qty} <i>${fmt(p)}</i>${arrow}</span>`;
  }).join('');
}

export function renderLog(state) {
  const ev = state.event ? `<span class="event-banner">${state.event.name} — ${state.event.text}</span>` : '<span class="event-banner calm">☀️ A quiet day at the foundry.</span>';
  $('logbar').innerHTML = ev + `<span class="log-line">${state.log[0] || 'Welcome to Ironworks! Build a mine to start digging ore.'}</span>`;
}

export function renderTitle(state) {
  $('title-screen').style.display = state.screen === 'title' ? 'flex' : 'none';
  $('profit-screen').style.display = state.screen === 'profit' ? 'flex' : 'none';
}

export function renderProfit(state) {
  if (state.screen !== 'profit') return;
  const t = state.totals;
  const net = t.income - t.expense;
  const el = $('profit-screen');
  const verdict = state.won
    ? `🏆 FOUNDRY MAGNATE! You reached ${fmt(state.money)} — goal beaten!`
    : `📉 Run over — ${fmt(state.money)} of the ${fmt(GOAL_MONEY)} goal.`;
  const rows = state.ledger.map((l) => {
    const n = l.income - l.expense;
    return `<tr><td>Day ${l.day}</td><td>${l.note}</td><td class="good">+${fmt(l.income)}</td><td class="bad">−${fmt(l.expense)}</td><td class="${n >= 0 ? 'good' : 'bad'}">${fmt(n)}</td></tr>`;
  }).join('');
  const bad = badMonth(state).map((c) => `<div class="bad-cause"><b>${c.title}</b><span>${c.tip}</span></div>`).join('');
  el.innerHTML = `<div class="profit-card">
    <h2>${state.won ? '🏆 PROFIT!' : '📊 PROFIT REPORT'}</h2>
    <p class="verdict">${verdict}</p>
    <div class="profit-nums">
      <div><span>Total income</span><b class="good">${fmt(t.income)}</b></div>
      <div><span>Total expenses</span><b class="bad">${fmt(t.expense)}</b></div>
      <div><span>Net profit</span><b class="${net >= 0 ? 'good' : 'bad'}">${fmt(net)}</b></div>
      <div><span>Final cash</span><b>${fmt(state.money)}</b></div>
      <div><span>Orders delivered</span><b>${t.ordersDone}</b></div>
      <div><span>Buildings</span><b>${state.slots.filter(Boolean).length}/12</b></div>
    </div>
    <table class="ptable"><thead><tr><th>Day</th><th>Event</th><th>Income</th><th>Expense</th><th>Net</th></tr></thead><tbody>${rows || '<tr><td colspan="5">No days played.</td></tr>'}</tbody></table>
    <h3>💡 The bad month you could have avoided</h3>
    <div class="bad-list">${bad}</div>
    <div class="row center"><button class="btn primary" data-action="restart">🔄 Play again</button>
    <button class="btn" data-action="back-title">🏠 Title screen</button></div>
  </div>`;
}
