// main.js — entry point: start the UI once the page is ready.
(function () {
  'use strict';
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', window.IW.initUI);
  } else {
    window.IW.initUI();
  }
})();
