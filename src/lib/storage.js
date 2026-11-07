'use strict';

// Sicheres Speichern von JSON-Dateien:
// - atomar: erst in eine temporäre Datei schreiben, dann umbenennen. Ein Absturz
//   oder Stromausfall mitten im Schreiben hinterlässt nie eine halbe Datei.
// - mit Sicherung: die vorige Fassung bleibt als .bak erhalten und wird
//   automatisch verwendet, falls die Hauptdatei beschädigt ist.

const fs = require('fs');
const path = require('path');

function writeJson(file, data, { mode = 0o600 } = {}) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  const json = JSON.stringify(data, null, 2);
  const fd = fs.openSync(tmp, 'w', mode);
  try {
    fs.writeSync(fd, json);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
  try { if (fs.existsSync(file)) fs.copyFileSync(file, `${file}.bak`); } catch { /* Sicherung optional */ }
  fs.renameSync(tmp, file);
  try { fs.chmodSync(file, mode); } catch { /* egal */ }
}

function readJson(file, fallback) {
  for (const candidate of [file, `${file}.bak`]) {
    try {
      const text = fs.readFileSync(candidate, 'utf8');
      if (text.trim()) return JSON.parse(text);
    } catch { /* nächste Möglichkeit */ }
  }
  return fallback;
}

module.exports = { writeJson, readJson };
