'use strict';
// Test: Vor/Zurück treffen den Knopf der Player-Leiste, nicht einen
// gleichnamigen Karussell-Pfeil, der weiter oben auf der Seite steht.
Object.defineProperty(process.versions, 'chrome', { value: '142.0.0.0' });
Object.defineProperty(process.versions, 'electron', { value: '45.0.0' });
const path = require('path');
const assert = require('assert');
const Module = require('module');
const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) {
  return r === 'electron' ? path.join(__dirname, 'electron-mock.js') : orig.call(this, r, ...a);
};
const { buildActionScript } = require(path.join(__dirname, '..', 'src', 'lib', 'player'));

// Minimale Seite: Elemente in Dokumentreihenfolge, querySelector wie im Browser
function makePage(elements) {
  const matches = (el, sel) => sel.split(',').some((part) => {
    const p = part.trim();
    const inBar = p.startsWith('ytmusic-player-bar ');
    const inner = inBar ? p.slice('ytmusic-player-bar '.length) : p;
    if (inBar && !el.inBar) return false;
    if (inner.startsWith('#')) return el.id === inner.slice(1);
    if (inner.startsWith('.')) return el.cls === inner.slice(1);
    const m = inner.match(/^\[aria-label\*="(.+)"\]$/);
    if (m) return (el.label || '').includes(m[1]);
    if (inner === 'video') return el.tag === 'video';
    return false;
  });
  return {
    querySelector: (sel) => {
      const el = elements.find((e) => matches(e, sel));
      if (!el) return null;
      return {
        disabled: !!el.disabled,
        getAttribute: () => null,
        getClientRects: () => (el.hidden ? [] : [1]),
        click: () => { el.clicked = true; }
      };
    }
  };
}

function runIn(page, script, win = {}) {
  return new Function('document', 'window', `return ${script}`)(page, win);
}

// 1) Karussell-Pfeile stehen VOR der Player-Leiste im Dokument
const carouselNext = { cls: 'next-button', inBar: false };
const carouselPrev = { cls: 'previous-button', inBar: false };
const barNext = { cls: 'next-button', inBar: true };
const barPrev = { cls: 'previous-button', inBar: true };
const page = makePage([carouselPrev, carouselNext, { id: 'play-pause-button', inBar: true }, barPrev, barNext]);

assert.strictEqual(runIn(page, buildActionScript('next')), 'button');
assert(barNext.clicked && !carouselNext.clicked, 'next must hit the player bar');
assert.strictEqual(runIn(page, buildActionScript('previous')), 'button');
assert(barPrev.clicked && !carouselPrev.clicked, 'previous must hit the player bar');
console.log('1 Vor/Zurück treffen die Player-Leiste, nicht das Karussell: ok');

// 2) Alte Variante zum Vergleich: Komma-Liste trifft das Karussell (der Fehler)
const old = { cls: 'next-button', inBar: false };
const oldBar = { cls: 'next-button', inBar: true };
makePage([old, oldBar]).querySelector('ytmusic-player-bar .next-button, .next-button').click();
assert(old.clicked && !oldBar.clicked);
console.log('2 Fehler der alten Version nachgestellt (Komma-Liste trifft Karussell): ok');

// 3) Ausgeblendeter Knopf wird übersprungen, Ersatz per aria-label
const hidden = { cls: 'next-button', inBar: true, hidden: true };
const byLabel = { label: 'Nächster Titel', inBar: true };
const page3 = makePage([hidden, byLabel]);
assert.strictEqual(runIn(page3, buildActionScript('next')), 'button');
assert(byLabel.clicked && !hidden.clicked);
console.log('3 Unsichtbare Knöpfe werden übersprungen: ok');

// 4) Kein Knopf → "none" (dann greift die Medientaste)
assert.strictEqual(runIn(makePage([carouselNext]), buildActionScript('next')), 'none');
console.log('4 Ohne Knopf in der Player-Leiste → Medientasten-Ersatz: ok');

// 5) Media-Session-Funktion hat Vorrang vor Knöpfen
const calls = [];
const win = { __ytmdMediaActions: { nexttrack: () => calls.push('next'), previoustrack: () => calls.push('prev') } };
const untouched = { cls: 'next-button', inBar: true };
assert.strictEqual(runIn(makePage([untouched]), buildActionScript('next'), win), 'mediasession');
assert.strictEqual(runIn(makePage([]), buildActionScript('previous'), win), 'mediasession');
assert.deepStrictEqual(calls, ['next', 'prev']);
assert(!untouched.clicked);
console.log('5 Media-Session hat Vorrang vor Knöpfen: ok');

// 6) Play/Pause nutzt weiter Knopf bzw. <video> (Umschalter)
const pp = { id: 'play-pause-button', inBar: true };
assert.strictEqual(runIn(makePage([pp]), buildActionScript('playPause'), win), 'button');
console.log('6 Play/Pause unverändert über Knopf: ok');

console.log('\nALL PLAYER BUTTON TESTS PASSED');
