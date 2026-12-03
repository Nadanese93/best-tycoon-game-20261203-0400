// ui.js — click handling. Every button in the game goes through one delegated listener.
import { BUILDINGS } from './data.js';
import { placeBuilding, upgradeBuilding, repairBuilding, sellBuilding, fulfillOrder, hireWorker, restWorkers, buyResearch } from './economy.js';
import { sfx } from './audio.js';

export function bindUI(state, rerender) {
  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const a = el.dataset.action;
    const ok = (fn) => { const r = fn(); if (r) sfx.build(state.muted); else sfx.error(state.muted); rerender(); return r; };
    switch (a) {
      case 'start': state.screen = 'play'; sfx.click(state.muted); rerender(); break;
      case 'howto': document.getElementById('howto').classList.toggle('open'); break;
      case 'tab': state.tab = el.dataset.tab; sfx.click(state.muted); rerender(); break;
      case 'select-slot': state.selectedSlot = Number(el.dataset.slot); state.tab = 'build'; sfx.click(state.muted); rerender(); break;
      case 'choose-build': state.buildChoice = el.dataset.type; sfx.click(state.muted); rerender(); break;
      case 'place': ok(() => placeBuilding(state, Number(el.dataset.slot), state.buildChoice)); break;
      case 'upgrade': ok(() => upgradeBuilding(state, Number(el.dataset.slot))); break;
      case 'repair': ok(() => repairBuilding(state, Number(el.dataset.slot))); break;
      case 'sell': ok(() => sellBuilding(state, Number(el.dataset.slot))); break;
      case 'vent': {
        const s = state.slots[Number(el.dataset.slot)];
        if (s) { s.venting = true; sfx.click(state.muted); state.log.unshift(`💨 Venting ${BUILDINGS[s.type].name} — production paused while it cools.`); }
        rerender(); break;
      }
      case 'fulfill': ok(() => fulfillOrder(state, el.dataset.order)) && sfx.coin(state.muted); break;
      case 'hire': ok(() => hireWorker(state, el.dataset.role)); break;
      case 'rest': restWorkers(state); sfx.click(state.muted); rerender(); break;
      case 'research': ok(() => buyResearch(state, el.dataset.id)); break;
      case 'speed': state.paused = !state.paused; rerender(); break;
      case 'speed2': state.speed = state.speed === 1 ? 2 : state.speed === 2 ? 3 : 1; state.paused = false; rerender(); break;
      case 'mute': state.muted = !state.muted; rerender(); break;
      case 'restart': window.__ironworksRestart && window.__ironworksRestart(); break;
      case 'back-title': state.screen = 'title'; rerender(); break;
      default: break;
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === ' ' && state.screen === 'play') { e.preventDefault(); state.paused = !state.paused; rerender(); }
    if (e.key >= '1' && e.key <= '5') {
      state.tab = ['build', 'orders', 'staff', 'research', 'ledger'][Number(e.key) - 1];
      rerender();
    }
  });
}
