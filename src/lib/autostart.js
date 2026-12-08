'use strict';

// Autostart (Linux: Eintrag in ~/.config/autostart, startet versteckt im Tray)

const { app, dialog } = require('electron');
const fs = require('fs');
const os = require('os');
const path = require('path');
const ctx = require('./context');
const { t } = require('./i18n');

const file = () =>
  path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'ytmusic-desktop.desktop');

function isEnabled() {
  return fs.existsSync(file());
}

function setEnabled(enabled) {
  try {
    if (enabled) {
      const exec = process.env.APPIMAGE || process.execPath;
      const args = app.isPackaged ? '' : ` "${app.getAppPath()}"`;
      fs.mkdirSync(path.dirname(file()), { recursive: true });
      fs.writeFileSync(file(), [
        '[Desktop Entry]',
        'Type=Application',
        'Name=YT Music Desktop',
        `Exec="${exec}"${args} --hidden`,
        'Icon=ytmusic-desktop',
        'X-GNOME-Autostart-enabled=true',
        `Comment=${t('autostart.comment')}`,
        ''
      ].join('\n'));
    } else if (isEnabled()) {
      fs.unlinkSync(file());
    }
  } catch (err) {
    dialog.showErrorBox(t('autostart.title'), String(err.message || err));
  }
  ctx.refreshMenus();
}

module.exports = { isEnabled, setEnabled };
