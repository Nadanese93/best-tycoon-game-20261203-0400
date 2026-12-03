// events.js — IRONWORKS Foundry Tycoon: market events and deadline orders, presented.
// One job: turn the raw event/order data that economy.js keeps into the words and
// numbers the screens show (event banner, order cards, deadline warnings).

(function (global) {
  'use strict';

  var S = global.Ironworks.state;

  // The banner line for the running event, or the calm-market line.
  function eventBanner(s) {
    if (!s.event) return { title: 'Calm market', desc: 'No event today. Prices drift with the wind.', hot: false };
    return {
      title: 'EVENT — ' + s.event.name,
      desc: s.event.desc + ' (' + s.eventDaysLeft + ' day' + (s.eventDaysLeft === 1 ? '' : 's') + ' left)',
      hot: true
    };
  }

  // One order as a card line, with its deadline pressure spelled out.
  function orderLine(s, o) {
    var left = o.deadline - s.day;
    var urgency = left <= 0 ? 'DUE TODAY' : left === 1 ? '1 day left' : left + ' days left';
    var ready = s.stock[o.good] >= o.qty;
    return {
      text: o.qty + 'x ' + S.GOODS[o.good].name + ' — pays $' + o.reward + ' by Day ' + o.deadline,
      urgency: urgency,
      ready: ready,
      note: ready ? 'READY — will deliver at day end' : 'Need ' + (o.qty - s.stock[o.good]) + ' more ' + S.GOODS[o.good].name
    };
  }

  // A short "what changed today" digest from the newest log lines.
  function dayDigest(s) {
    var lines = s.log.slice(-4);
    return lines;
  }

  // Deadline orders currently open, soonest deadline first.
  function openOrders(s) {
    return s.orders.slice().sort(function (a, b) { return a.deadline - b.deadline; });
  }

  global.Ironworks = global.Ironworks || {};
  global.Ironworks.events = {
    eventBanner: eventBanner,
    orderLine: orderLine,
    dayDigest: dayDigest,
    openOrders: openOrders
  };
})(typeof window !== 'undefined' ? window : globalThis);
