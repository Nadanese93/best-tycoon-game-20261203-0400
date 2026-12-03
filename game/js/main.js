// main.js — IRONWORKS Foundry Tycoon: boot.
// One job: pick the starting state for the requested view (?view=title|play|staff|
// research|profit, default title), bind the UI, and draw the first frame.
// Screenshot views reuse the game's own demo/auto-play states, never mock HTML.

(function (global) {
  'use strict';

  var S = global.Ironworks.state;
  var E = global.Ironworks.economy;

  function viewFromUrl() {
    var m = /[?&]view=([a-z]+)/.exec(window.location.search || '');
    if (m) return m[1];
    return 'title';
  }

  function boot() {
    var view = viewFromUrl();
    var state;
    if (view === 'play' || view === 'staff' || view === 'research') {
      // A real mid-run yard: the smart bot plays 13 days from a fixed seed.
      state = S.demoState(E);
      state.view = view;
      if (view === 'play') state.selectedPlot = 1; // a hot Smelter, panel shows Upgrade/Vent/Sell
    } else if (view === 'profit') {
      // A real completed run: the smart bot plays all 30 days from a fixed seed.
      state = S.newGame(777001);
      E.autoBotDay(state);
      state.view = 'profit';
    } else {
      state = S.demoState(E);
      state.view = 'title';
    }
    global.Ironworks.ui.bind(state);
    global.Ironworks.render.renderAll(state, view);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
