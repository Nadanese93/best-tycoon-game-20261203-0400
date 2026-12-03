// ui.js — IRONWORKS Foundry Tycoon: clicks, keys and view switching.
// One job: listen to the player, call economy.js, and ask render.js to redraw.
// It owns no game rules and no pixels beyond wiring buttons to actions.

(function (global) {
  'use strict';

  var S = global.Ironworks.state;
  var E = null;
  var R = null;

  var state = null;
  var tab = 'play';

  function redraw() { R.renderAll(state, tab); }

  function onClick(ev) {
    var t = ev.target.closest('[data-plot],[data-build],[data-upgrade],[data-vent],[data-sell],[data-hire],[data-fire],[data-rest],[data-ventall],[data-research],[data-nextday],[data-goto],[data-start],[data-restart]');
    if (!t) return;
    if (t.hasAttribute('data-plot')) {
      var idx = parseInt(t.getAttribute('data-plot'), 10);
      if (state.selectedBuild && !state.plots[idx]) {
        if (E.buyBuilding(state, idx, state.selectedBuild)) state.selectedBuild = null;
      } else {
        state.selectedPlot = idx;
      }
    } else if (t.hasAttribute('data-build')) {
      var type = t.getAttribute('data-build');
      state.selectedBuild = state.selectedBuild === type ? null : type;
      state.selectedPlot = -1;
    } else if (t.hasAttribute('data-upgrade')) {
      E.upgradeBuilding(state, parseInt(t.getAttribute('data-upgrade'), 10));
    } else if (t.hasAttribute('data-vent')) {
      E.ventBuilding(state, parseInt(t.getAttribute('data-vent'), 10));
    } else if (t.hasAttribute('data-sell')) {
      E.sellBuilding(state, parseInt(t.getAttribute('data-sell'), 10));
      state.selectedPlot = -1;
    } else if (t.hasAttribute('data-hire')) {
      E.hireWorker(state, t.getAttribute('data-hire'));
    } else if (t.hasAttribute('data-fire')) {
      E.fireWorker(state, t.getAttribute('data-fire'));
    } else if (t.hasAttribute('data-rest')) {
      E.restCrew(state);
    } else if (t.hasAttribute('data-ventall')) {
      var n = E.ventAll(state);
      state.log.push('Vented ' + n + ' furnace' + (n === 1 ? '' : 's') + '.');
    } else if (t.hasAttribute('data-research')) {
      E.buyResearch(state, t.getAttribute('data-research'));
    } else if (t.hasAttribute('data-nextday')) {
      E.tickDay(state);
      if (state.over) state.view = 'profit';
    } else if (t.hasAttribute('data-goto')) {
      state.view = t.getAttribute('data-goto');
      tab = state.view;
    } else if (t.hasAttribute('data-start')) {
      state.view = 'play';
      tab = 'play';
    } else if (t.hasAttribute('data-restart')) {
      state = S.newGame((Math.random() * 1e9) | 0);
      state.view = 'play';
      tab = 'play';
    }
    redraw();
  }

  function onKey(ev) {
    if (ev.key === ' ' || ev.key === 'Enter') {
      if (state.view === 'title') { state.view = 'play'; tab = 'play'; redraw(); }
    }
    if (ev.key === 'n' || ev.key === 'N') {
      if (state.view === 'play') {
        E.tickDay(state);
        if (state.over) state.view = 'profit';
        redraw();
      }
    }
    if (ev.key === 'r' || ev.key === 'R') { E.restCrew(state); redraw(); }
    if (ev.key === 'v' || ev.key === 'V') { E.ventAll(state); redraw(); }
    if (ev.key === 'Escape') { state.selectedPlot = -1; state.selectedBuild = null; redraw(); }
  }

  function bind(s) {
    E = global.Ironworks.economy;
    R = global.Ironworks.render;
    state = s;
    document.getElementById('app').addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
  }

  function getState() { return state; }

  global.Ironworks = global.Ironworks || {};
  global.Ironworks.ui = { bind: bind, getState: getState, redraw: redraw };
})(typeof window !== 'undefined' ? window : globalThis);
