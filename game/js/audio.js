// audio.js — tiny WebAudio bleeps, no audio files. All sounds are synthesized.
let ctx = null;
function ac() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
function beep(freq, dur, type = 'sine', vol = 0.08, when = 0) {
  const c = ac();
  if (!c) return;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, c.currentTime + when);
  g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + when + dur);
  o.connect(g); g.connect(c.destination);
  o.start(c.currentTime + when); o.stop(c.currentTime + when + dur);
}
export const sfx = {
  coin(muted) { if (!muted) { beep(1320, 0.09, 'sine', 0.07); beep(1760, 0.14, 'sine', 0.06, 0.07); } },
  build(muted) { if (!muted) { beep(220, 0.1, 'square', 0.05); beep(330, 0.12, 'square', 0.05, 0.08); } },
  error(muted) { if (!muted) beep(160, 0.18, 'sawtooth', 0.05); },
  alarm(muted) { if (!muted) { beep(880, 0.12, 'square', 0.05); beep(660, 0.12, 'square', 0.05, 0.12); } },
  click(muted) { if (!muted) beep(600, 0.05, 'sine', 0.04); },
};
