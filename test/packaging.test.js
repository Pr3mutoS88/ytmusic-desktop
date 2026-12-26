'use strict';
// Paketierung – ausführen mit: npm test
const path = require('path'), fs = require('fs'), assert = require('assert');
const ROOT = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
const ours = fs.readFileSync(path.join(ROOT, 'build', 'after-install.tpl'), 'utf8');

// 1) Paket-Konfiguration: Installationsskript und Schlüsselbund
assert.strictEqual(pkg.build.deb.afterInstall, 'build/after-install.tpl');
assert(pkg.build.extraResources.some(r => r.from === 'build/apt-keyring.asc' && r.to === 'apt-keyring.asc'),
  'Schlüsselbund wird mit dem Paket ausgeliefert');
console.log('1 Paket liefert Installationsskript und Schlüsselbund: ok');

// 2) Unser Installationsskript = Vorlage von electron-builder + Schlüsselbund-Teil.
//    Passt die Vorlage nach einem Update von electron-builder nicht mehr,
//    schlägt der Test fehl: dann build/after-install.tpl neu erzeugen.
const tpl = path.join(ROOT, 'node_modules', 'app-builder-lib', 'templates', 'linux', 'after-install.tpl');
if (fs.existsSync(tpl)) {
  const upstream = fs.readFileSync(tpl, 'utf8');
  assert(ours.startsWith(upstream),
    'build/after-install.tpl weicht von der Vorlage der installierten electron-builder-Version ab');
  console.log('2 Installationsskript passt zur installierten electron-builder-Vorlage: ok');
} else {
  console.log('2 (electron-builder nicht installiert – Vorlagenvergleich übersprungen)');
}

// 3) Der Schlüsselbund-Teil ersetzt die Datei nur, wenn die Paketquelle eingerichtet ist
const part = ours.slice(ours.indexOf('# --- YT Music Desktop'));
assert(/if \[ -f "\$YTMD_KEYRING" \]/.test(part), 'nur auf eingerichteten Rechnern');
assert(part.includes("'/etc/apt/keyrings/ytmusic-desktop.asc'"));
assert(part.includes("/opt/${sanitizedProductName}/resources/apt-keyring.asc"));
assert(!/\bset -e\b/.test(part), 'darf die Installation nicht abbrechen');
console.log('3 Schlüsselbund wird nur auf eingerichteten Rechnern ersetzt: ok');
