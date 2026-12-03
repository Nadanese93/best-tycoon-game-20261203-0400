// render.js — turns game state into DOM. Every panel is rebuilt from
// state on each render so the screenshots always show the true game.
(function () {
  'use strict';
  var IW = window.IW;

  function el(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }

  function renderHUD(s) {
    el('hud-cash').textContent = IW.money(s);
    el('hud-day').textContent = Math.min(s.day, IW.RUN_DAYS) + ' / ' + IW.RUN_DAYS;
    el('hud-stock').textContent = IW.totalStock(s) + ' / ' + IW.storageCap(s);
    el('hud-sales').textContent = '$' + Math.round(s.lastSale || 0).toLocaleString('en-US');
    el('goal-fill').style.width = Math.min(100, Math.round(s.cash / IW.GOAL_CASH * 100)) + '%';
  }

  function plotHtml(s, i) {
    var p = s.plots[i];
    if (!p) {
      return '<div class="plot empty" data-plot="' + i + '">' +
        '<span class="slot-no">PLOT ' + (i + 1) + '</span>' +
        '<span class="empty-lbl">+ BUILD HERE</span></div>';
    }
    var B = IW.BUILDINGS[p.type];
    var combo = IW.comboLabel(s, i);
    var cls = 'plot built' + (p.broken ? ' broken' : '');
    var html = '<div class="' + cls + '" data-plot="' + i + '" style="background:' + B.color + '">' +
      '<span class="slot-no">PLOT ' + (i + 1) + '</span>' +
      (combo ? '<span class="badge">' + combo + '</span>' : '') +
      (p.overdrive ? '<span class="badge od">OVERDRIVE</span>' : '') +
      '<div class="glyph">' + B.glyph + '</div>' +
      '<div class="bname">' + B.name + '</div>' +
      '<div class="tier">TIER ' + p.tier + (p.broken ? ' — <span class="broken-lbl">BROKEN!</span>' : '') + '</div>';
    if (p.type === 'smelter' || p.type === 'forge') {
      html += '<div class="meters"><span>HEAT ' + Math.round(p.heat || 0) + '%</span>' +
        '<div class="meter"><i style="width:' + Math.round(p.heat || 0) + '%;background:' + ((p.heat || 0) > 70 ? '#e74c3c' : '#f5b041') + '"></i></div></div>';
    }
    html += '<div class="meters"><span>WEAR ' + Math.round(p.wear || 0) + '%</span>' +
      '<div class="meter"><i style="width:' + Math.round(p.wear || 0) + '%;background:#9aa5b1"></i></div></div>';
    html += '<div class="mini-btns">';
    if (p.type === 'smelter' || p.type === 'forge') html += '<button data-act="vent" data-plot="' + i + '">VENT</button>';
    html += '<button data-act="od" data-plot="' + i + '">OD</button>';
    if (p.tier < 3) html += '<button data-act="up" data-plot="' + i + '">UP $' + Math.round(B.cost * (p.tier === 1 ? 1.8 : 3)) + '</button>';
    if (p.broken) html += '<button data-act="fix" data-plot="' + i + '">FIX $' + IW.repairCost(s, p) + '</button>';
    html += '</div></div>';
    return html;
  }

  function renderYard(s) {
    var html = '';
    for (var i = 0; i < IW.PLOTS; i++) html += plotHtml(s, i);
    el('yard').innerHTML = html;
  }

  function renderBuildBar(s) {
    var html = '';
    IW.BUILD_ORDER.forEach(function (k) {
      var B = IW.BUILDINGS[k];
      var n = IW.countBuildings(s, k);
      html += '<button class="build-btn' + (s.selectedBuild === k ? ' sel' : '') + '" data-build="' + k + '">' +
        '<span class="glyph" style="color:' + B.color + '">' + B.glyph + '</span>' +
        '<span class="bname">' + B.name + (n ? ' ×' + n : '') + '</span>' +
        '<span class="cost">$' + B.cost + '</span>' +
        '<span class="desc">' + B.desc + '</span></button>';
    });
    el('buildbar').innerHTML = html;
  }

  function renderMarket(s) {
    var html = '';
    IW.COMMODITY_ORDER.forEach(function (k) {
      var C = IW.COMMODITIES[k];
      var arrow = IW.trendArrow(s, k);
      var cls = s.trend[k] > 0 ? 'up' : (s.trend[k] < 0 ? 'down' : '');
      html += '<div class="mkt-row"><span class="cname">' + C.name + '</span>' +
        '<span class="cprice">$' + IW.sellPrice(s, k).toFixed(0) + '</span>' +
        '<span class="ctrend ' + cls + '">' + arrow + ' ' + IW.trendWord(s, k) + '</span>' +
        IW.sparklineHtml(s, k) +
        '<span class="cstock">stock ' + s.stock[k] + '</span></div>';
    });
    el('market').innerHTML = html;
  }

  function renderOrders(s) {
    if (s.orders.length === 0) {
      el('orders').innerHTML = '<div class="muted">No open orders — new ones arrive most days. Orders pay ~25% above market.</div>';
      return;
    }
    var html = '';
    s.orders.forEach(function (o) {
      html += '<div class="order-row"><span>' + o.qty + '× ' + IW.COMMODITIES[o.commodity].name +
        ' — pay <b>$' + o.pay.toLocaleString('en-US') + '</b></span>' +
        '<span class="due">due day ' + o.deadline + (s.stock[o.commodity] >= o.qty ? ' ✓ READY' : ' (have ' + s.stock[o.commodity] + ')') + '</span></div>';
    });
    el('orders').innerHTML = html;
  }

  function renderLedger(s) {
    var rows = s.ledger.slice(0, 8);
    if (rows.length === 0) {
      el('ledger').innerHTML = '<div class="muted">Nothing yet — build something and end the day.</div>';
      return;
    }
    var html = '';
    rows.forEach(function (r) {
      html += '<div class="ledger-row"><span>Day ' + r.day + ' — ' + esc(r.label) + '</span>' +
        '<span class="amt ' + (r.amount >= 0 ? 'pos' : 'neg') + '">' + (r.amount >= 0 ? '+' : '−') + '$' + Math.abs(r.amount).toLocaleString('en-US') + '</span></div>';
    });
    el('ledger').innerHTML = html;
  }

  function renderEventBar(s) {
    var bar = el('eventbar');
    var ev = s.events[0];
    if (ev && ev.day >= s.day - 2) {
      bar.textContent = 'EVENT: ' + ev.text;
      bar.className = ev.kind === 'bad' ? 'bad' : '';
      bar.id = 'eventbar';
    } else {
      bar.textContent = 'Day ' + s.day + ' — ' + (s.over ? 'Run over.' : 'Build, sell, and watch the market trends. Vent furnaces before they hit 100% heat!');
      bar.className = '';
      bar.id = 'eventbar';
    }
  }

  function renderStaff(s) {
    var html = '';
    IW.ROLE_ORDER.forEach(function (r) {
      var R = IW.ROLES[r];
      var f = s.fatigue[r];
      html += '<div class="worker-card"><div class="icon">' + R.icon + '</div>' +
        '<h3>' + R.name + '</h3><div class="count">' + s.workers[r] + ' workers</div>' +
        '<div class="wage">$' + R.wage + ' wage / day each</div>' +
        '<div class="fatigue-track"><div class="fatigue-fill" style="width:' + f + '%"></div></div>' +
        '<div>Fatigue ' + f + '% ' + (f > 70 ? '— EXHAUSTED, rest!' : f > 50 ? '— tired' : '— fresh') + '</div>' +
        '<button data-hire="' + r + '">+ HIRE ($100)</button></div>';
    });
    el('staff-cards').innerHTML = html;

    var owned = Object.keys(s.research).length;
    el('research-count').textContent = owned + ' / ' + IW.RESEARCH.length + ' researched';
    var rh = '';
    IW.RESEARCH.forEach(function (r) {
      var has = !!s.research[r.id];
      rh += '<div class="research-item' + (has ? ' owned' : '') + '">' +
        '<span class="rname">' + r.name + '</span><span class="rcost">' + (has ? '✓ OWNED' : '$' + r.cost) + '</span>' +
        '<span class="rdesc">' + r.desc + '</span>' +
        (has ? '' : '<button data-research="' + r.id + '">RESEARCH</button>') + '</div>';
    });
    el('research-grid').innerHTML = rh;
  }

  function renderProfit(s) {
    var head = el('profit-head');
    if (s.won) {
      head.innerHTML = '<h1>★ GOAL REACHED — $' + Math.round(s.cash).toLocaleString('en-US') + '!</h1>' +
        '<p>You built a foundry empire in ' + IW.RUN_DAYS + ' days. The town sings your name in iron.</p>';
    } else {
      head.innerHTML = '<h1 class="lost">RUN OVER — $' + Math.round(s.cash).toLocaleString('en-US') + ' of $' + IW.GOAL_CASH.toLocaleString('en-US') + '</h1>' +
        '<p>The furnaces cool. The goal slipped away — read the avoidable losses and try again.</p>';
    }
    var net = Math.round(s.cash - IW.START_CASH);
    el('profit-numbers').innerHTML =
      profitLine('Starting cash', IW.START_CASH) +
      profitLine('Total earned (sales + orders)', s.stats.earned) +
      profitLine('Total spent (builds + wages)', -s.stats.spent) +
      profitLine('Wages paid', -s.stats.wages) +
      profitLine('Breakdown repairs', -s.stats.repairs) +
      profitLine('Units sold', s.stats.unitsSold + ' units', true) +
      profitLine('Buildings built', s.stats.built, true) +
      profitLine('Research unlocked', s.stats.upgrades + ' / ' + IW.RESEARCH.length, true) +
      profitLine('Orders filled late / missed', s.stats.lateOrders, true) +
      profitLine('Furnace breakdowns', s.stats.breakdowns, true) +
      '<div class="profit-line total"><span>NET PROFIT</span><span style="color:' + (net >= 0 ? '#2ecc71' : '#e74c3c') + '">' + (net >= 0 ? '+' : '−') + '$' + Math.abs(net).toLocaleString('en-US') + '</span></div>' +
      '<div class="profit-line total"><span>FINAL CASH</span><span>$' + Math.round(s.cash).toLocaleString('en-US') + '</span></div>';
    var avoidTotal = 0;
    s.avoidable.forEach(function (a) { avoidTotal += a.amount; });
    if (s.avoidable.length === 0) {
      el('profit-avoid').innerHTML = '<div class="avoid-row"><b>Nothing to regret!</b><span class="why">No breakdowns, no late orders — a clean month. Had you lost this much, it would have shown here.</span></div>';
    } else {
      var ah = '<div class="avoid-row"><b>Total avoidable loss: $' + avoidTotal.toLocaleString('en-US') + '</b><span class="why">Every item below was preventable — vent furnaces, maintain machines, fill orders on time.</span></div>';
      s.avoidable.slice(0, 10).forEach(function (a) {
        ah += '<div class="avoid-row"><b>Day ' + a.day + ' — −$' + a.amount.toLocaleString('en-US') + '</b><span class="why">' + esc(a.text) + '</span></div>';
      });
      el('profit-avoid').innerHTML = ah;
    }
    var lh = '';
    s.ledger.slice(0, 6).forEach(function (r) {
      lh += '<div class="ledger-row"><span>Day ' + r.day + ' — ' + esc(r.label) + '</span>' +
        '<span class="amt ' + (r.amount >= 0 ? 'pos' : 'neg') + '">' + (r.amount >= 0 ? '+' : '−') + '$' + Math.abs(r.amount).toLocaleString('en-US') + '</span></div>';
    });
    el('profit-ledger').innerHTML = lh || '<div class="muted">No ledger entries.</div>';
  }

  function profitLine(label, value, plain) {
    if (!plain && Math.round(value) === 0) return '<div class="profit-line"><span>' + label + '</span><span>$0</span></div>';
    var v = plain ? String(value) : (value >= 0 ? '+$' + Math.round(value).toLocaleString('en-US') : '−$' + Math.abs(Math.round(value)).toLocaleString('en-US'));
    return '<div class="profit-line"><span>' + label + '</span><span>' + v + '</span></div>';
  }

  // Floating "+$123" coins that drift up to the cash counter.
  function floatCoin(amount) {
    var hud = el('hud-cash');
    if (!hud) return;
    var r = hud.getBoundingClientRect();
    var coin = document.createElement('div');
    coin.className = 'float-coin';
    coin.textContent = '+$' + Math.round(amount).toLocaleString('en-US');
    coin.style.left = (r.left + 20 + Math.random() * 60) + 'px';
    coin.style.top = (r.top + 30) + 'px';
    document.body.appendChild(coin);
    setTimeout(function () { coin.remove(); }, 1500);
  }

  function renderAll(s) {
    renderHUD(s);
    renderYard(s);
    renderBuildBar(s);
    renderMarket(s);
    renderOrders(s);
    renderLedger(s);
    renderEventBar(s);
    renderStaff(s);
    if (s.over) renderProfit(s);
  }

  IW.renderHUD = renderHUD;
  IW.renderYard = renderYard;
  IW.renderBuildBar = renderBuildBar;
  IW.renderMarket = renderMarket;
  IW.renderOrders = renderOrders;
  IW.renderLedger = renderLedger;
  IW.renderEventBar = renderEventBar;
  IW.renderStaff = renderStaff;
  IW.renderProfit = renderProfit;
  IW.floatCoin = floatCoin;
  IW.renderAll = renderAll;
})();
