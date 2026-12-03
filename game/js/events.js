// events.js — the outside world: market events and deadline orders.
// Events shift prices for a few days; orders pay a premium if filled
// before their deadline, and a missed order is logged as avoidable.
(function () {
  'use strict';
  var IW = window.IW;

  var EVENT_DEFS = [
    { id: 'toolboom', name: 'Tool Boom!', text: 'Every workshop in town wants tools — tool prices +35% for 3 days.', kind: 'good',
      apply: function (s) { s.prices.tools *= 1.35; s.prices.tools = Math.round(s.prices.tools * 100) / 100; } },
    { id: 'railrush', name: 'Rail Rush', text: 'The railway orders steel — alloy & machines +30% for 3 days.', kind: 'good',
      apply: function (s) { s.prices.alloy *= 1.3; s.prices.machines *= 1.3; } },
    { id: 'copper', name: 'Copper Shortage', text: 'Copper mines flooded abroad — copper ore & wire +30%.', kind: 'good',
      apply: function (s) { s.prices.copperOre *= 1.3; s.prices.wire *= 1.3; } },
    { id: 'glut', name: 'Iron Glut', text: 'Cheap iron floods the market — iron ore & ingots −25% for 3 days.', kind: 'bad',
      apply: function (s) { s.prices.ironOre *= 0.75; s.prices.ingot *= 0.75; } },
    { id: 'strike', name: 'Haulers Strike', text: 'Haulers demand rest — fatigue jumps +25 for every role today.', kind: 'bad',
      apply: function (s) { IW.ROLE_ORDER.forEach(function (r) { s.fatigue[r] = Math.min(100, s.fatigue[r] + 25); }); } },
    { id: 'festival', name: 'Foundry Festival', text: 'The town fair buys everything — all prices +15% today.', kind: 'good',
      apply: function (s) { IW.COMMODITY_ORDER.forEach(function (k) { s.prices[k] *= 1.15; }); } }
  ];

  // Maybe fire an event at the start of a day (35% chance from day 3 on).
  function maybeEvent(s, rng) {
    rng = rng || Math.random;
    if (s.day < 3 || rng() > 0.35) return null;
    var def = EVENT_DEFS[Math.floor(rng() * EVENT_DEFS.length)];
    def.apply(s);
    var ev = { day: s.day, text: def.name + ' — ' + def.text, kind: def.kind };
    s.events.unshift(ev);
    s.log.push('Day ' + s.day + ': EVENT ' + def.name);
    return ev;
  }

  // A new deadline order appears most days. pay is ~25% above market value.
  function maybeOrder(s, rng) {
    rng = rng || Math.random;
    if (rng() > 0.7) return null;
    var sellables = ['ingot', 'wire', 'tools', 'parts', 'alloy', 'machines'];
    var k = sellables[Math.floor(rng() * sellables.length)];
    var qty = 4 + Math.floor(rng() * 9);
    var unit = s.prices[k] * 1.25;
    if (s.research.contracts) unit *= 1.2;
    var order = {
      commodity: k, qty: qty, pay: Math.round(unit * qty),
      deadline: s.day + 2 + Math.floor(rng() * 3), done: false
    };
    s.orders.push(order);
    return order;
  }

  // Try to fill open orders from stock at the end of the day. A filled
  // order pays immediately; an order that passes its deadline unfilled is
  // recorded as an avoidable loss (you could have made the goods).
  function settleOrders(s) {
    var gained = 0;
    s.orders = s.orders.filter(function (o) {
      if (o.done) return false;
      if (s.stock[o.commodity] >= o.qty) {
        s.stock[o.commodity] -= o.qty;
        s.cash += o.pay;
        s.stats.earned += o.pay;
        gained += o.pay;
        o.done = true;
        s.ledger.unshift({ day: s.day, label: 'Order filled: ' + o.qty + '× ' + IW.COMMODITIES[o.commodity].name, amount: o.pay });
        s.log.push('Day ' + s.day + ': filled order ' + o.qty + ' ' + o.commodity + ' +$' + o.pay);
        return false;
      }
      if (s.day > o.deadline) {
        s.stats.lateOrders++;
        s.avoidable.push({ day: s.day, text: 'Late order: ' + o.qty + '× ' + IW.COMMODITIES[o.commodity].name + ' missed its deadline', amount: o.pay });
        s.log.push('Day ' + s.day + ': LATE order ' + o.commodity + ' lost $' + o.pay);
        return false;
      }
      return true;
    });
    return gained;
  }

  IW.EVENT_DEFS = EVENT_DEFS;
  IW.maybeEvent = maybeEvent;
  IW.maybeOrder = maybeOrder;
  IW.settleOrders = settleOrders;
})();
