'use strict';

// Führt alle Tests nacheinander aus, jeweils mit eigenem leeren Datenordner.
// Aufruf: npm test

const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const tests = fs.readdirSync(__dirname).filter((f) => f.endsWith('.test.js')).sort();
let failed = 0;

for (const t of tests) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ytm-test-'));
  console.log(`\n▶ ${t}`);
  const r = spawnSync(process.execPath, [path.join(__dirname, t)], {
    // Die älteren Tests prüfen deutsche Texte; i18n.test.js stellt selbst um
    env: { ...process.env, TESTDIR: dir, LANG: 'de_DE.UTF-8', LC_ALL: '', LC_MESSAGES: '' },
    stdio: ['ignore', 'inherit', 'pipe'],
    timeout: 120000
  });
  fs.rmSync(dir, { recursive: true, force: true });
  if (r.status !== 0) {
    failed++;
    process.stderr.write(r.stderr);
    console.log(`✗ ${t} fehlgeschlagen`);
  }
}

console.log(failed ? `\n${failed} Testdatei(en) fehlgeschlagen` : '\nAlle Tests bestanden ✓');
process.exit(failed ? 1 : 0);
