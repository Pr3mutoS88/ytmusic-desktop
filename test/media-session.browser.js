'use strict';
// Browser-Test (echtes Chromium via Playwright, nicht Teil von "npm test"):
//   NODE_PATH=$(npm root -g) node test/media-session.browser.js
// Prüft, dass die Vorab-Mitschrift der Media-Session-Funktionen greift und
// Vor/Zurück darüber ausgelöst werden – auch wenn Knöpfe nicht reagieren.
Object.defineProperty(process.versions, 'chrome', { value: '142.0.0.0' });
const path = require('path');
const assert = require('assert');
const Module = require('module');
const orig = Module._resolveFilename;
Module._resolveFilename = function (r, ...a) {
  return r === 'electron' ? path.join(__dirname, 'electron-mock.js') : orig.call(this, r, ...a);
};
const { chromium } = require('playwright');
const { buildActionScript } = require('../src/lib/player');

// Die Funktion aus main-preload.js ohne Electron-Teil herauslösen
const preloadSrc = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'main-preload.js'), 'utf8');
const capture = preloadSrc.match(/function captureMediaActions\(\) \{[\s\S]*?\n\}/)[0];

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.addInitScript(`(${capture.replace('function captureMediaActions()', 'function ()')})()`);
  // Seite wie YouTube Music: Knöpfe, die auf click() NICHT reagieren,
  // und Media-Session-Funktionen, die erst später angemeldet werden
  // Echte Navigation (wie in der App), damit das Vorab-Skript läuft
  await page.goto('data:text/html,' + encodeURIComponent(`
    <ytmusic-player-bar>
      <span class="previous-button"><button></button></span>
      <span class="next-button"><button></button></span>
    </ytmusic-player-bar>
    <script>
      window.calls = [];
      setTimeout(() => {
        navigator.mediaSession.setActionHandler('nexttrack', () => calls.push('next'));
        navigator.mediaSession.setActionHandler('previoustrack', () => calls.push('previous'));
      }, 50);
    </script>`));
  await page.waitForTimeout(100);

  assert.strictEqual(await page.evaluate(buildActionScript('next')), 'mediasession');
  assert.strictEqual(await page.evaluate(buildActionScript('previous')), 'mediasession');
  assert.deepStrictEqual(await page.evaluate(() => window.calls), ['next', 'previous']);
  console.log('1 Vor/Zurück über die Media-Session der Seite: ok');

  // Handler wieder entfernt → Ersatzweg über das innere <button>
  await page.evaluate(() => {
    navigator.mediaSession.setActionHandler('nexttrack', null);
    document.querySelector('.next-button button').addEventListener('click', () => calls.push('inner-click'));
  });
  assert.strictEqual(await page.evaluate(buildActionScript('next')), 'button');
  assert((await page.evaluate(() => window.calls)).includes('inner-click'));
  console.log('2 Ohne Media-Session → inneres <button> wird geklickt: ok');

  // Original-Funktion bleibt intakt (Medientasten/MPRIS funktionieren weiter)
  const ok = await page.evaluate(() => {
    try { navigator.mediaSession.setActionHandler('play', () => {}); return true; } catch { return false; }
  });
  assert(ok);
  console.log('3 Media-Session der Seite funktioniert weiterhin normal: ok');

  // Play/Pause wählt anhand des Videos "play" oder "pause"
  const playerSrc = require('fs').readFileSync(path.join(__dirname, '..', 'src', 'lib', 'player.js'), 'utf8');
  const pauseInPage = playerSrc.match(/const PAUSE_IN_PAGE = `([\s\S]*?)`;/)[1];
  await page.evaluate(() => {
    const v = document.createElement('video');
    document.body.appendChild(v);
    let paused = true;
    Object.defineProperty(v, 'paused', { get: () => paused });
    v.play = () => { paused = false; calls.push('video.play'); return Promise.resolve(); };
    v.pause = () => { paused = true; calls.push('video.pause'); };
    window.__setPaused = (p) => { paused = p; };
    calls.length = 0;
    navigator.mediaSession.setActionHandler('play', () => calls.push('ms.play'));
    navigator.mediaSession.setActionHandler('pause', () => calls.push('ms.pause'));
  });
  assert.strictEqual(await page.evaluate(buildActionScript('playPause')), 'mediasession');
  await page.evaluate(() => window.__setPaused(false));
  assert.strictEqual(await page.evaluate(buildActionScript('playPause')), 'mediasession');
  assert.deepStrictEqual(await page.evaluate(() => calls.slice()), ['ms.play', 'ms.pause']);
  console.log('4 Play/Pause über Media-Session (play bzw. pause passend zum Video): ok');

  // Pausieren (Sleep-Timer/Standby): Media-Session, und falls das Video weiterläuft, direkt
  await page.evaluate(() => { calls.length = 0; window.__setPaused(false); });
  await page.evaluate(`(() => { ${pauseInPage} __pause(); })()`);
  await page.waitForTimeout(400);
  assert.deepStrictEqual(await page.evaluate(() => calls.slice()), ['ms.pause', 'video.pause']);
  console.log('5 Pausieren greift auch, wenn die Seite nicht reagiert: ok');

  await browser.close();
  console.log('\nALL BROWSER TESTS PASSED');
})().catch((e) => { console.error('TEST FAILED:', e); process.exit(1); });
