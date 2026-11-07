'use strict';

// Einfaches Protokoll in ~/.config/YT Music Desktop/logs/main.log
// (max. ~1 MB, ältere Einträge wandern nach main.old.log)

const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const MAX_BYTES = 1024 * 1024;
let file = null;

function logFile() {
  if (!file) {
    const dir = path.join(app.getPath('userData'), 'logs');
    try { fs.mkdirSync(dir, { recursive: true }); } catch { /* egal */ }
    file = path.join(dir, 'main.log');
  }
  return file;
}

function rotate(f) {
  try {
    if (fs.statSync(f).size > MAX_BYTES) fs.renameSync(f, f.replace(/\.log$/, '.old.log'));
  } catch { /* noch keine Datei */ }
}

function format(arg) {
  if (arg instanceof Error) return arg.stack || arg.message;
  if (typeof arg === 'object') { try { return JSON.stringify(arg); } catch { return String(arg); } }
  return String(arg);
}

function write(level, args) {
  const line = `${new Date().toISOString()} [${level}] ${args.map(format).join(' ')}\n`;
  if (level !== 'info') process.stderr.write(line);
  try {
    const f = logFile();
    rotate(f);
    fs.appendFileSync(f, line);
  } catch { /* Protokoll darf nie selbst Fehler auslösen */ }
}

module.exports = {
  info: (...a) => write('info', a),
  warn: (...a) => write('warn', a),
  error: (...a) => write('error', a),
  file: logFile
};
