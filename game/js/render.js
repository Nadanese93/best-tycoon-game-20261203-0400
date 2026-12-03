// render.js — IRONWORKS Foundry Tycoon: everything the player sees.
// One job: turn the state into HTML (HUD strip, yard, build bar, panels, staff
// view, title screen, profit report). It never changes the state; ui.js does that.

(function (global) {
  'use strict';

  var S = global.Ironworks.state;
  var E = null; // economy, bound at boot (render runs in the browser only)
  var EV = null;

  function money(n) { return '$' + Math.round(n).toLocaleString('en-US'); }
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function stockChips(s) {
    var chips = [];
    for (var i = 0; i < S.GOOD_ORDER.length; i++) {
      var g = S.GOOD_ORDER[i];
      chips.push('<span class="chip"><b>' + s.stock[g] + '</b> ' + S.GOODS[g].name + '</span>');
    }
    return chips.join('');
  }

  function renderHUD(s) {
    var goalPct = Math.min(100, Math.round(s.money / s.goal * 100));
    var banner = EV.eventBanner(s);
    return '' +
      '<div class="hud">' +
        '<div class="hud-money"><span class="coin"></span><span class="hud-big">' + money(s.money) + '</span>' +
        '<span class="hud-sub">Goal ' + money(s.goal) + ' · ' + goalPct + '%</span></div>' +
        '<div class="hud-day"><span class="hud-big">Day ' + Math.min(s.day, s.maxDays) + ' / ' + s.maxDays + '</span>' +
        '<span class="hud-sub">30-day run — reach $50,000</span></div>' +
        '<div class="hud-event' + (banner.hot ? ' hot' : '') + '"><b>' + esc(banner.title) + '</b><span>' + esc(banner.desc) + '</span></div>' +
        '<div class="hud-goalbar"><i style="width:' + goalPct + '%"></i></div>' +
      '</div>' +
      '<div class="stockstrip"><span class="stock-label">STOCK</span>' + stockChips(s) +
      '<span class="stock-cap">Storage ' + E.totalStock(s) + '/' + E.capacity(s) + '</span></div>';
  }

  function plotHTML(s, i) {
    var p = s.plots[i];
    if (!p) {
      return '<button class="plot empty" data-plot="' + i + '">' +
        '<span class="plot-plus">+</span><span class="plot-label">Empty Plot ' + (i + 1) + '</span>' +
        '<span class="plot-sub">Click to build</span></button>';
    }
    var b = S.BUILDINGS[p.type];
    var tierStars = '★'.repeat(p.tier + 1) + '☆'.repeat(2 - p.tier);
    var heat = '';
    if (b.heat) {
      var hcls = p.heat >= 70 ? 'heat-hot' : (p.heat >= 40 ? 'heat-warm' : 'heat-cool');
      heat = '<span class="heat ' + hcls + '"><i style="width:' + Math.min(100, p.heat) + '%"></i></span>' +
        '<span class="heat-label">HEAT ' + Math.round(p.heat) + '</span>';
    }
    var broken = p.broken > 0 ? '<span class="broken-tag">⚠ BROKEN — repairing</span>' : '';
    return '<button class="plot built' + (s.selectedPlot === i ? ' selected' : '') + '" data-plot="' + i + '" style="--bc:' + b.color + ';--bd:' + b.dark + '">' +
      '<span class="bld shape-' + b.shape + '"><span class="glyph">' + b.glyph + '</span></span>' +
      '<span class="plot-name">' + b.name + '</span>' +
      '<span class="plot-tier">' + tierStars + ' Tier ' + (p.tier + 1) + '</span>' +
      heat + broken + '</button>';
  }

  function renderYard(s) {
    var plots = '';
    for (var i = 0; i < s.plots.length; i++) plots += plotHTML(s, i);
    return '<div class="yard">' + plots + '</div>';
  }

  function renderBuildBar(s) {
    var items = '';
    for (var i = 0; i < S.BUILD_ORDER.length; i++) {
      var t = S.BUILD_ORDER[i];
      var b = S.BUILDINGS[t];
      var afford = s.money >= E.buildCost(s, t);
      items += '<button class="build-item' + (s.selectedBuild === t ? ' selected' : '') + (afford ? '' : ' poor') + '" data-build="' + t + '">' +
        '<span class="bld-mini shape-' + b.shape + '" style="--bc:' + b.color + '"><span>' + b.glyph + '</span></span>' +
        '<span class="build-name">' + b.name + '</span>' +
        '<span class="build-cost">' + money(E.buildCost(s, t)) + '</span>' +
        '<span class="build-blurb">' + b.blurb + '</span></button>';
    }
    return '<div class="buildbar">' + items + '</div>';
  }

  function renderSelectedPanel(s) {
    if (s.selectedPlot < 0 || !s.plots[s.selectedPlot]) {
      return '<div class="panel"><h3>Select a plot</h3><p>Click an empty plot, then pick a building below. Click a built plot to upgrade, vent or sell it.</p>' +
        '<p class="hint">Chains: Iron Ore → Ingot → Tools · Copper Ore → Wire → Parts · Ingot + Coal → Alloy → Machines.</p></div>';
    }
    var i = s.selectedPlot;
    var p = s.plots[i];
    var b = S.BUILDINGS[p.type];
    var cost = E.upgradeCost(s, p);
    var upBtn = cost === null
      ? '<button class="btn" disabled>Max Tier reached</button>'
      : '<button class="btn" data-upgrade="' + i + '">⬆ Upgrade to Tier ' + (p.tier + 2) + ' — ' + money(cost) + '</button>';
    var ventBtn = b.heat
      ? '<button class="btn warn" data-vent="' + i + '">♨ Vent furnace (heat ' + Math.round(p.heat) + ')</button>'
      : '';
    return '<div class="panel"><h3>' + b.name + ' — Plot ' + (i + 1) + ' · Tier ' + (p.tier + 1) + '</h3>' +
      '<p>' + b.blurb + ' Needs: ' + S.WORKERS[b.role].name + '. Output x' + S.TIER_MULT[p.tier] + '.</p>' +
      '<div class="panel-btns">' + upBtn + ventBtn +
      '<button class="btn danger" data-sell="' + i + '">Sell (+' + money(Math.round(E.buildCost(s, p.type) * 0.4)) + ')</button></div></div>';
  }

  function renderStaff(s) {
    var cards = '';
    for (var i = 0; i < S.WORKER_ORDER.length; i++) {
      var role = S.WORKER_ORDER[i];
      var w = s.workers[role];
      var info = S.WORKERS[role];
      var fcls = w.fatigue >= 80 ? 'fat-bad' : (w.fatigue >= 50 ? 'fat-mid' : 'fat-ok');
      var need = E.roleNeed(s, role);
      cards += '<div class="worker-card">' +
        '<div class="worker-glyph">' + info.glyph + '</div>' +
        '<div class="worker-name">' + info.name + '</div>' +
        '<div class="worker-count">' + w.n + ' hired · ' + need + ' needed</div>' +
        '<div class="fatbar ' + fcls + '"><i style="width:' + w.fatigue + '%"></i></div>' +
        '<div class="worker-fat">Fatigue ' + w.fatigue + '% · $' + S.WAGE_PER_WORKER + '/day each</div>' +
        '<div class="worker-blurb">' + info.blurb + '</div>' +
        '<div class="worker-btns"><button class="btn small" data-hire="' + role + '">+ Hire ($120)</button>' +
        '<button class="btn small" data-fire="' + role + '">− Let go</button></div></div>';
    }
    return '<div class="staff-view"><h2>👷 Crew — your staff</h2>' +
      '<p class="staff-sub">Four roles keep the foundry running. Tired crews work slower — rest them before fatigue hits 80%.</p>' +
      '<div class="worker-row">' + cards + '</div>' +
      '<div class="staff-actions"><button class="btn big" data-rest="1">☕ Rest shift — fatigue −50 for everyone</button>' +
      '<button class="btn big" data-ventall="1">♨ Vent all furnaces</button></div></div>';
  }

  function renderResearch(s) {
    var items = '';
    for (var i = 0; i < S.RESEARCH.length; i++) {
      var r = S.RESEARCH[i];
      var owned = !!s.research[r.id];
      var afford = s.money >= E.discount(s, r.cost);
      items += '<div class="res-item' + (owned ? ' owned' : '') + '">' +
        '<b>' + esc(r.name) + '</b><span>' + esc(r.desc) + '</span>' +
        (owned ? '<em>RESEARCHED ✓</em>'
          : '<button class="btn small" data-research="' + r.id + '"' + (afford ? '' : ' disabled') + '>Research — ' + money(E.discount(s, r.cost)) + '</button>') +
        '</div>';
    }
    return '<div class="research-view"><h2>🔬 Research — 18 upgrades</h2><div class="res-grid">' + items + '</div></div>';
  }

  function renderOrders(s) {
    var orders = EV.openOrders(s);
    if (orders.length === 0) return '<div class="orders"><h3>📋 Deadline orders</h3><p>No open orders. New ones arrive every few days.</p></div>';
    var html = '<div class="orders"><h3>📋 Deadline orders</h3>';
    for (var i = 0; i < orders.length; i++) {
      var o = EV.orderLine(s, orders[i]);
      html += '<div class="order' + (o.ready ? ' ready' : '') + '"><b>' + esc(o.text) + '</b>' +
        '<span>' + esc(o.urgency) + ' — ' + esc(o.note) + '</span></div>';
    }
    return html + '</div>';
  }

  function renderLog(s) {
    var lines = EV.dayDigest(s);
    var html = '<div class="log"><h3>📰 Foundry log</h3>';
    for (var i = lines.length - 1; i >= 0; i--) html += '<p>' + esc(lines[i]) + '</p>';
    return html + '</div>';
  }

  function renderTitle(s) {
    return '<div class="title-overlay">' +
      '<div class="title-card">' +
      '<div class="title-kicker">A FOUNDRY TYCOON GAME</div>' +
      '<h1>IRONWORKS</h1>' +
      '<div class="title-sub">Foundry Tycoon — build the yard, feed the furnaces,<br>fill the orders, and bank $50,000 in 30 days.</div>' +
      '<div class="title-feats"><span>🏭 6 buildings × 3 tiers</span><span>⛓ 3 supply chains</span><span>👷 4 crew roles</span><span>🔬 18 upgrades</span></div>' +
      '<button class="btn big title-btn" data-start="1">▶ START YOUR FOUNDRY</button>' +
      '<div class="title-foot">Mouse + keyboard · plays offline · no sign-up</div>' +
      '</div></div>';
  }

  function renderProfit(s) {
    var totalAvoid = s.avoidable.breakdowns + s.avoidable.lateOrders + s.avoidable.fatigue;
    var rows = '';
    for (var i = 0; i < s.ledger.length; i++) {
      var l = s.ledger[i];
      rows += '<tr><td>Day ' + l.day + '</td><td>' + money(l.sales) + '</td><td>−' + money(l.wages) + '</td><td>' + money(l.money) + '</td></tr>';
    }
    var verdict = s.won
      ? '<div class="verdict win">🏆 GOAL REACHED — ' + money(s.money) + ' banked in 30 days!</div>'
      : '<div class="verdict lose">Goal missed — ' + money(s.money) + ' of ' + money(s.goal) + '. The furnaces go quiet… this time.</div>';
    return '<div class="profit-overlay"><div class="profit-card">' +
      '<h1>📈 End of Month — Profit Report</h1>' + verdict +
      '<div class="profit-stats">' +
      '<div><b>' + money(s.stats.revenue) + '</b><span>Total revenue</span></div>' +
      '<div><b>−' + money(s.stats.wagesPaid) + '</b><span>Wages paid</span></div>' +
      '<div><b>−' + money(s.stats.buildSpent + s.stats.researchSpent) + '</b><span>Built + researched</span></div>' +
      '<div><b>−' + money(s.stats.repairsPaid) + '</b><span>Breakdown repairs</span></div>' +
      '<div><b>' + s.stats.ordersDone + '</b><span>Orders delivered</span></div>' +
      '<div><b>' + s.stats.goodsSold + '</b><span>Goods sold</span></div></div>' +
      '<h2>⚠ The bad month you could have avoided — ' + money(totalAvoid) + ' lost</h2>' +
      '<ul class="avoid">' +
      '<li><b>Furnace breakdowns: ' + money(s.avoidable.breakdowns) + '</b> — ' + s.stats.breakdowns + ' overheats at $150 a repair. Vent a furnace before its heat hits 100.</li>' +
      '<li><b>Late deadline orders: ' + money(s.avoidable.lateOrders) + '</b> — ' + s.stats.lateOrders + ' orders missed. Stock the goods a few days before the deadline.</li>' +
      '<li><b>Tired crew: ~' + money(s.avoidable.fatigue) + '</b> — estimated lost output while fatigue sat above 80%. A rest shift costs nothing and gives back 50 fatigue.</li>' +
      '</ul>' +
      '<h2>Daily ledger</h2><div class="ledger-wrap"><table class="ledger">' +
      '<tr><th>Day</th><th>Sales</th><th>Wages</th><th>Cash</th></tr>' + rows + '</table></div>' +
      '<button class="btn big" data-restart="1">↻ Play again</button>' +
      '</div></div>';
  }

  function renderAll(s, tab) {
    E = global.Ironworks.economy;
    EV = global.Ironworks.events;
    var root = document.getElementById('app');
    var html = '';
    if (s.view === 'title') {
      html += renderHUD(s) + '<div class="main">' + renderYard(s) + renderTitle(s) + '</div>';
    } else if (s.view === 'profit') {
      html += renderHUD(s) + renderProfit(s);
    } else if (s.view === 'staff') {
      html += renderHUD(s) + '<div class="main">' + renderYard(s) +
        '<div class="side">' + renderStaff(s) + '</div></div>';
    } else if (s.view === 'research') {
      html += renderHUD(s) + '<div class="main">' + renderYard(s) +
        '<div class="side">' + renderResearch(s) + '</div></div>';
    } else {
      html += renderHUD(s) + '<div class="main">' + renderYard(s) +
        '<div class="side">' + renderBuildBar(s) + renderSelectedPanel(s) + renderOrders(s) + renderLog(s) + '</div></div>' +
        '<div class="tabbar">' +
        '<button class="tab active">🏗 Build</button>' +
        '<button class="tab" data-goto="staff">👷 Staff</button>' +
        '<button class="tab" data-goto="research">🔬 Research</button>' +
        '<button class="tab nextday" data-nextday="1">▶ End Day ' + s.day + ' →</button>' +
        '</div>';
    }
    root.innerHTML = html;
  }

  global.Ironworks = global.Ironworks || {};
  global.Ironworks.render = {
    renderAll: renderAll, renderHUD: renderHUD, renderYard: renderYard,
    renderBuildBar: renderBuildBar, renderStaff: renderStaff,
    renderResearch: renderResearch, renderProfit: renderProfit,
    renderTitle: renderTitle, money: money
  };
})(typeof window !== 'undefined' ? window : globalThis);
