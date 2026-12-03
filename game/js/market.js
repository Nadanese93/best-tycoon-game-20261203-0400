// market.js — the commodity market: drifting prices, trends and sparklines.
// Prices move each day by a small random walk plus a persistent trend so
// holding stock for a rising market (or selling into a boom) is a real
// decision. Every price move is recorded for the sparkline.
(function () {
  'use strict';
  var IW = window.IW;

  // One day of price movement. rng is an injectable random source so the
  // headless sim can use a seeded generator and the game Math.random.
  function driftPrices(s, rng) {
    rng = rng || Math.random;
    IW.COMMODITY_ORDER.forEach(function (k) {
      var base = IW.COMMODITIES[k].base;
      // The trend persists: 25% chance it flips, otherwise it keeps pulling.
      if (rng() < 0.25) s.trend[k] = Math.floor(rng() * 3) - 1;
      var move = (rng() - 0.5) * 0.10 + s.trend[k] * 0.045;
      var next = s.prices[k] * (1 + move);
      // Clamp to 55%..220% of base so no commodity ever dies or explodes.
      next = Math.max(base * 0.55, Math.min(base * 2.2, next));
      s.prices[k] = Math.round(next * 100) / 100;
      s.history[k].push(s.prices[k]);
      if (s.history[k].length > 14) s.history[k].shift();
    });
  }

  function priceOf(s, k) { return s.prices[k]; }

  function trendArrow(s, k) {
    if (s.trend[k] > 0) return '▲';
    if (s.trend[k] < 0) return '▼';
    return '◆';
  }

  function trendWord(s, k) {
    if (s.trend[k] > 0) return 'rising';
    if (s.trend[k] < 0) return 'falling';
    return 'flat';
  }

  // How much one unit sells for today, after market-stall and research
  // bonuses. Warehouses do not change price, they speed the sale (see
  // economy.js sellRate).
  function sellPrice(s, k) {
    var p = s.prices[k];
    var stalls = IW.countBuildings(s, 'market');
    p *= 1 + stalls * 0.15;
    if (s.research.hawker) p *= 1.15;
    return Math.round(p * 100) / 100;
  }

  // Sparkline as a row of vertical bars (heights 2..18 px) for the market
  // panel. Pure string building, no canvas needed.
  function sparklineHtml(s, k) {
    var h = s.history[k];
    var lo = Math.min.apply(null, h);
    var hi = Math.max.apply(null, h);
    var span = Math.max(0.01, hi - lo);
    var bars = h.map(function (v) {
      var ht = 2 + Math.round(((v - lo) / span) * 16);
      var up = v >= h[0];
      return '<span class="spark" style="height:' + ht + 'px;background:' + (up ? '#27ae60' : '#c0392b') + '"></span>';
    }).join('');
    return '<span class="sparks">' + bars + '</span>';
  }

  IW.driftPrices = driftPrices;
  IW.priceOf = priceOf;
  IW.trendArrow = trendArrow;
  IW.trendWord = trendWord;
  IW.sellPrice = sellPrice;
  IW.sparklineHtml = sparklineHtml;
})();
