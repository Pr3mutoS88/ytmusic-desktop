'use strict';

// Sprache der Oberfläche (Deutsch / Englisch)
//
// Einstellung "language": 'auto' (Systemsprache), 'de' oder 'en'.
// Bei 'auto' gilt Deutsch für deutschsprachige Systeme, sonst Englisch.
// Die Oberfläche von YouTube Music selbst richtet sich nach dem Google-Konto.
//
// t('schlüssel', { name: 'Wert' }) ersetzt {name} im Text.

const { app, ipcMain } = require('electron');

const SUPPORTED = ['de', 'en'];

const STRINGS = {
  de: {
    // Menüs
    'menu.account': 'Konto',
    'menu.importFirefox': 'Anmeldung aus Firefox übernehmen',
    'menu.googleLogin': 'Bei Google anmelden …',
    'menu.logout': 'Abmelden (Sitzung löschen)',
    'menu.home': 'Startseite',
    'menu.quit': 'Beenden',
    'menu.edit': 'Bearbeiten',
    'menu.undo': 'Rückgängig',
    'menu.redo': 'Wiederholen',
    'menu.cut': 'Ausschneiden',
    'menu.copy': 'Kopieren',
    'menu.paste': 'Einfügen',
    'menu.selectAll': 'Alles auswählen',
    'menu.playback': 'Wiedergabe',
    'menu.playPause': 'Play / Pause',
    'menu.next': 'Nächster Titel',
    'menu.previous': 'Vorheriger Titel',
    'menu.miniPlayer': 'Mini-Player',
    'menu.settings': 'Einstellungen',
    'menu.trackNotifications': 'Benachrichtigung bei Titelwechsel',
    'menu.audioOnly': 'Nur Ton (keine Videos)',
    'menu.pauseOnSuspend': 'Bei Standby pausieren',
    'menu.showInTaskbar': 'Auch in der Taskleiste anzeigen',
    'menu.autostart': 'Beim Anmelden automatisch starten (im Tray)',
    'menu.language': 'Sprache / Language',
    'menu.languageAuto': 'Systemsprache ({lang})',
    'menu.view': 'Ansicht',
    'menu.back': 'Zurück',
    'menu.forward': 'Vorwärts',
    'menu.reload': 'Neu laden',
    'menu.zoomReset': 'Originalgröße',
    'menu.zoomIn': 'Vergrößern',
    'menu.zoomOut': 'Verkleinern',
    'menu.fullscreen': 'Vollbild',
    'menu.devTools': 'Entwicklertools',
    'menu.help': 'Hilfe',
    'menu.openLog': 'Protokoll öffnen',
    'menu.openSettingsFolder': 'Einstellungsordner öffnen',
    'menu.about': 'Über YT Music Desktop (Version {version})',
    'menu.aboutShort': 'Über … (Version {version})',
    'menu.toggleWindow': 'Fenster anzeigen / ausblenden',

    // Über
    'about.title': 'Über YT Music Desktop',
    'about.tagline': 'Desktop-Client für YouTube Music',

    // Sleep-Timer
    'sleep.label': 'Sleep-Timer',
    'sleep.labelEndOfTrack': 'Sleep-Timer: Ende des Titels',
    'sleep.labelRemaining': 'Sleep-Timer: noch {minutes} min',
    'sleep.minutes': '{minutes} Minuten',
    'sleep.endOfTrack': 'Ende des aktuellen Titels',
    'sleep.off': 'Ausschalten',
    'sleep.paused': 'Wiedergabe pausiert. Gute Nacht! 🌙',
    'sleep.startedMinutes': 'Die Musik pausiert in {minutes} Minuten.',
    'sleep.startedEndOfTrack': 'Die Musik pausiert nach dem aktuellen Titel.',
    'sleep.cancelled': 'Sleep-Timer ausgeschaltet.',

    // Last.fm (Menü, Hinweise)
    'lastfm.menuSetup': 'Last.fm-Scrobbling einrichten …',
    'lastfm.menuUser': 'Last.fm: {user}',
    'lastfm.menuUserPaused': 'Last.fm: {user} (pausiert)',
    'lastfm.active': 'Scrobbling aktiv',
    'lastfm.settings': 'Einstellungen …',
    'lastfm.windowTitle': 'Last.fm-Scrobbling',
    'lastfm.disconnectedTitle': 'Last.fm getrennt',
    'lastfm.disconnectedBody': 'Die Last.fm-Verbindung ist nicht mehr gültig. Bitte in den Einstellungen neu verbinden.',
    'lastfm.errNoToken': 'Bitte zuerst „Mit Last.fm verbinden“ klicken.',
    'lastfm.errMissingKeys': 'Bitte API-Key und Shared Secret eintragen.',
    'lastfm.errCode': 'Last.fm-Fehler {code}',
    'lastfm.errHttp': 'Last.fm antwortet mit HTTP {status}',

    // Last.fm-Einstellungsfenster
    'lf.sub': 'Gehörte Titel werden automatisch an dein Last.fm-Profil gemeldet.',
    'lf.step1a': 'Erstelle einmalig ein kostenloses API-Konto bei Last.fm (',
    'lf.step1b': '). Als Anwendungsname z. B. „YT Music Desktop“ eintragen, die anderen Felder können leer bleiben.',
    'lf.step2': 'Trage hier den angezeigten API-Key und das Shared Secret ein:',
    'lf.apiKey': 'API-Key',
    'lf.secret': 'Shared Secret',
    'lf.connect': 'Mit Last.fm verbinden',
    'lf.step3': 'Im Browser öffnet sich Last.fm. Erlaube dort den Zugriff und klicke danach hier:',
    'lf.finish': 'Verbindung abschließen',
    'lf.connectedAs': 'Verbunden als',
    'lf.disconnect': 'Trennen',
    'lf.active': 'Scrobbling aktiv',
    'lf.rules': 'Gezählt wird ein Titel, wenn er länger als 30 Sekunden ist und mindestens zur Hälfte (höchstens 4 Minuten) gehört wurde. Werbung wird ignoriert.',
    'lf.secretSaved': '(gespeichert – nur bei Änderung neu eintragen)',
    'lf.connecting': 'Verbinde …',
    'lf.allowInBrowser': 'Bitte im Browser den Zugriff erlauben und dann „Verbindung abschließen“ klicken.',
    'lf.finishing': 'Schließe Verbindung ab …',
    'lf.connectedNow': 'Verbunden als {user}. Ab jetzt wird gescrobbelt.',
    'lf.notConfirmed': 'Noch nicht bestätigt? Erlaube den Zugriff im Browser und versuche es erneut.',
    'lf.disconnected': 'Verbindung getrennt.',
    'lf.nowActive': 'Scrobbling aktiv.',
    'lf.nowPaused': 'Scrobbling pausiert.',

    // Mini-Player
    'mini.windowTitle': 'YT Music Mini-Player',
    'mini.nothing': 'Nichts wird abgespielt',
    'mini.ad': 'Werbung',
    'mini.openMain': 'Hauptfenster öffnen',
    'mini.close': 'Mini-Player schließen (Esc)',
    'mini.previous': 'Vorheriger Titel',
    'mini.playPause': 'Play / Pause',
    'mini.next': 'Nächster Titel',

    // Anmeldung / Firefox
    'login.windowTitle': 'Bei Google anmelden',
    'ff.notFoundTitle': 'Firefox nicht gefunden',
    'ff.notFoundMessage': 'Es wurde kein Firefox-Profil gefunden.',
    'ff.notFoundDetail': 'Öffne Firefox, melde dich auf music.youtube.com an und versuche es dann erneut.',
    'ff.importFailed': 'Import fehlgeschlagen',
    'ff.noLoginTitle': 'Keine Anmeldung gefunden',
    'ff.noLoginMessage': 'In Firefox ist niemand bei YouTube angemeldet.',
    'ff.noLoginDetail': 'Öffne in Firefox music.youtube.com, melde dich an und wähle danach hier erneut „Anmeldung aus Firefox übernehmen“.',
    'ff.doneTitle': 'Anmeldung übernommen',
    'ff.doneMessage': 'Deine YouTube-Anmeldung wurde aus Firefox übernommen.',
    'ff.doneDetail': '{count} Cookies aus dem Profil „{profile}“ importiert. Du kannst Firefox weiter normal nutzen.',
    'ff.errNoPython': 'Python 3 ist nicht installiert. Bitte im Terminal ausführen:\n\nsudo apt install python3',
    'ff.errTimeout': 'Das Auslesen von Firefox hat zu lange gedauert. Bitte erneut versuchen.',
    'ff.errRead': 'Die Firefox-Cookies konnten nicht gelesen werden. Details stehen im Protokoll (Hilfe → Protokoll öffnen).',
    'ff.errUnexpected': 'Unerwartete Antwort beim Lesen der Firefox-Cookies.',
    'ff.loggedOutTitle': 'Von YouTube abgemeldet',
    'ff.loggedOutMessage': 'Du wurdest in der App von YouTube abgemeldet.',
    'ff.blockedTitle': 'Google blockiert die Anmeldung',
    'ff.blockedMessage': 'Google lässt die Anmeldung in dieser App nicht zu.',
    'ff.howTo': 'So meldest du dich (wieder) an:\n\n1. Öffne Firefox und melde dich auf music.youtube.com an.\n2. Klicke dann hier auf „Aus Firefox übernehmen“.\n\nDie App kopiert deine Sitzung aus Firefox – dein Passwort wird dabei nicht verwendet.',
    'ff.btnImport': 'Aus Firefox übernehmen',
    'ff.btnOpenFirefox': 'Firefox öffnen',
    'common.cancel': 'Abbrechen',
    'common.ok': 'OK',

    // Abmelde-Warnung
    'session.loggedOutTitle': 'Von YouTube abgemeldet',
    'session.loggedOutBody': 'Klicke hier, um die Anmeldung aus Firefox neu zu übernehmen.',

    // Hauptfenster
    'win.offlineTitle': 'YT Music Desktop – offline',
    'win.offlineHeading': 'Keine Verbindung zu YouTube Music',
    'win.offlineText': 'Die App versucht es automatisch erneut, sobald du wieder online bist.',
    'win.offlineRetry': 'Jetzt erneut versuchen',
    'win.crashHeading': 'YouTube Music ist mehrfach abgestürzt',
    'win.crashText': 'Die App hat das automatische Neuladen angehalten. Details stehen im Protokoll (Menü Hilfe → Protokoll öffnen).',
    'win.crashRetry': 'Erneut versuchen',
    'win.unresponsiveTitle': 'YouTube Music reagiert nicht',
    'win.unresponsiveMessage': 'YouTube Music reagiert gerade nicht.',
    'win.reload': 'Neu laden',
    'win.wait': 'Warten',

    // Autostart
    'autostart.title': 'Autostart',
    'autostart.comment': 'YT Music Desktop beim Anmelden starten (im Tray)',

    // Leistung
    'perf.menu': 'Leistung',
    'perf.lightMode': 'Modus für ältere Rechner',
    'perf.auto': 'Automatisch ({state})',
    'perf.detectedOn': 'hier an',
    'perf.detectedOff': 'hier aus',
    'perf.on': 'Immer an',
    'perf.off': 'Aus',
    'perf.gpu': 'Grafikbeschleunigung',
    'perf.gpuAutoOff': 'Grafikbeschleunigung (wegen Abstürzen aus)',
    'perf.restartMessage': 'Die Änderung wirkt nach einem Neustart der App.',
    'perf.restartNow': 'Jetzt neu starten',
    'perf.restartLater': 'Später',
    'perf.gpuOffTitle': 'Grafikbeschleunigung abgeschaltet',
    'perf.gpuOffBody': 'Die Grafik ist mehrmals abgestürzt. Klicke hier, um die App ohne Grafikbeschleunigung neu zu starten.',

    // Sprachnamen
    'lang.de': 'Deutsch',
    'lang.en': 'English'
  },

  en: {
    'menu.account': 'Account',
    'menu.importFirefox': 'Import sign-in from Firefox',
    'menu.googleLogin': 'Sign in with Google …',
    'menu.logout': 'Sign out (clear session)',
    'menu.home': 'Home',
    'menu.quit': 'Quit',
    'menu.edit': 'Edit',
    'menu.undo': 'Undo',
    'menu.redo': 'Redo',
    'menu.cut': 'Cut',
    'menu.copy': 'Copy',
    'menu.paste': 'Paste',
    'menu.selectAll': 'Select all',
    'menu.playback': 'Playback',
    'menu.playPause': 'Play / Pause',
    'menu.next': 'Next track',
    'menu.previous': 'Previous track',
    'menu.miniPlayer': 'Mini player',
    'menu.settings': 'Settings',
    'menu.trackNotifications': 'Notify on track change',
    'menu.audioOnly': 'Audio only (no videos)',
    'menu.pauseOnSuspend': 'Pause on standby',
    'menu.showInTaskbar': 'Also show in taskbar',
    'menu.autostart': 'Start automatically at login (in tray)',
    'menu.language': 'Sprache / Language',
    'menu.languageAuto': 'System language ({lang})',
    'menu.view': 'View',
    'menu.back': 'Back',
    'menu.forward': 'Forward',
    'menu.reload': 'Reload',
    'menu.zoomReset': 'Actual size',
    'menu.zoomIn': 'Zoom in',
    'menu.zoomOut': 'Zoom out',
    'menu.fullscreen': 'Full screen',
    'menu.devTools': 'Developer tools',
    'menu.help': 'Help',
    'menu.openLog': 'Open log',
    'menu.openSettingsFolder': 'Open settings folder',
    'menu.about': 'About YT Music Desktop (version {version})',
    'menu.aboutShort': 'About … (version {version})',
    'menu.toggleWindow': 'Show / hide window',

    'about.title': 'About YT Music Desktop',
    'about.tagline': 'Desktop client for YouTube Music',

    'sleep.label': 'Sleep timer',
    'sleep.labelEndOfTrack': 'Sleep timer: end of track',
    'sleep.labelRemaining': 'Sleep timer: {minutes} min left',
    'sleep.minutes': '{minutes} minutes',
    'sleep.endOfTrack': 'End of current track',
    'sleep.off': 'Turn off',
    'sleep.paused': 'Playback paused. Good night! 🌙',
    'sleep.startedMinutes': 'Music will pause in {minutes} minutes.',
    'sleep.startedEndOfTrack': 'Music will pause after the current track.',
    'sleep.cancelled': 'Sleep timer turned off.',

    'lastfm.menuSetup': 'Set up Last.fm scrobbling …',
    'lastfm.menuUser': 'Last.fm: {user}',
    'lastfm.menuUserPaused': 'Last.fm: {user} (paused)',
    'lastfm.active': 'Scrobbling on',
    'lastfm.settings': 'Settings …',
    'lastfm.windowTitle': 'Last.fm scrobbling',
    'lastfm.disconnectedTitle': 'Last.fm disconnected',
    'lastfm.disconnectedBody': 'The Last.fm connection is no longer valid. Please reconnect in the settings.',
    'lastfm.errNoToken': 'Please click “Connect to Last.fm” first.',
    'lastfm.errMissingKeys': 'Please enter the API key and shared secret.',
    'lastfm.errCode': 'Last.fm error {code}',
    'lastfm.errHttp': 'Last.fm responded with HTTP {status}',

    'lf.sub': 'Tracks you listen to are reported to your Last.fm profile automatically.',
    'lf.step1a': 'Create a free Last.fm API account once (',
    'lf.step1b': '). Enter e.g. “YT Music Desktop” as the application name; the other fields can stay empty.',
    'lf.step2': 'Enter the API key and shared secret shown there:',
    'lf.apiKey': 'API key',
    'lf.secret': 'Shared secret',
    'lf.connect': 'Connect to Last.fm',
    'lf.step3': 'Last.fm opens in your browser. Allow access there, then click here:',
    'lf.finish': 'Finish connecting',
    'lf.connectedAs': 'Connected as',
    'lf.disconnect': 'Disconnect',
    'lf.active': 'Scrobbling on',
    'lf.rules': 'A track counts if it is longer than 30 seconds and at least half of it (at most 4 minutes) was played. Ads are ignored.',
    'lf.secretSaved': '(saved – only re-enter to change it)',
    'lf.connecting': 'Connecting …',
    'lf.allowInBrowser': 'Please allow access in your browser, then click “Finish connecting”.',
    'lf.finishing': 'Finishing connection …',
    'lf.connectedNow': 'Connected as {user}. Scrobbling from now on.',
    'lf.notConfirmed': 'Not confirmed yet? Allow access in your browser and try again.',
    'lf.disconnected': 'Disconnected.',
    'lf.nowActive': 'Scrobbling on.',
    'lf.nowPaused': 'Scrobbling paused.',

    'mini.windowTitle': 'YT Music mini player',
    'mini.nothing': 'Nothing playing',
    'mini.ad': 'Ad',
    'mini.openMain': 'Open main window',
    'mini.close': 'Close mini player (Esc)',
    'mini.previous': 'Previous track',
    'mini.playPause': 'Play / Pause',
    'mini.next': 'Next track',

    'login.windowTitle': 'Sign in with Google',
    'ff.notFoundTitle': 'Firefox not found',
    'ff.notFoundMessage': 'No Firefox profile was found.',
    'ff.notFoundDetail': 'Open Firefox, sign in at music.youtube.com and try again.',
    'ff.importFailed': 'Import failed',
    'ff.noLoginTitle': 'No sign-in found',
    'ff.noLoginMessage': 'Nobody is signed in to YouTube in Firefox.',
    'ff.noLoginDetail': 'Open music.youtube.com in Firefox, sign in, then choose “Import sign-in from Firefox” here again.',
    'ff.doneTitle': 'Sign-in imported',
    'ff.doneMessage': 'Your YouTube sign-in was imported from Firefox.',
    'ff.doneDetail': 'Imported {count} cookies from the profile “{profile}”. You can keep using Firefox as usual.',
    'ff.errNoPython': 'Python 3 is not installed. Please run in a terminal:\n\nsudo apt install python3',
    'ff.errTimeout': 'Reading from Firefox took too long. Please try again.',
    'ff.errRead': 'The Firefox cookies could not be read. Details are in the log (Help → Open log).',
    'ff.errUnexpected': 'Unexpected response while reading the Firefox cookies.',
    'ff.loggedOutTitle': 'Signed out of YouTube',
    'ff.loggedOutMessage': 'The app has been signed out of YouTube.',
    'ff.blockedTitle': 'Google blocks the sign-in',
    'ff.blockedMessage': 'Google does not allow signing in within this app.',
    'ff.howTo': 'How to sign in (again):\n\n1. Open Firefox and sign in at music.youtube.com.\n2. Then click “Import from Firefox” here.\n\nThe app copies your session from Firefox – your password is never used.',
    'ff.btnImport': 'Import from Firefox',
    'ff.btnOpenFirefox': 'Open Firefox',
    'common.cancel': 'Cancel',
    'common.ok': 'OK',

    'session.loggedOutTitle': 'Signed out of YouTube',
    'session.loggedOutBody': 'Click here to import your sign-in from Firefox again.',

    'win.offlineTitle': 'YT Music Desktop – offline',
    'win.offlineHeading': 'No connection to YouTube Music',
    'win.offlineText': 'The app will retry automatically as soon as you are back online.',
    'win.offlineRetry': 'Try again now',
    'win.crashHeading': 'YouTube Music crashed several times',
    'win.crashText': 'The app has stopped reloading automatically. Details are in the log (Help menu → Open log).',
    'win.crashRetry': 'Try again',
    'win.unresponsiveTitle': 'YouTube Music is not responding',
    'win.unresponsiveMessage': 'YouTube Music is not responding right now.',
    'win.reload': 'Reload',
    'win.wait': 'Wait',

    'autostart.title': 'Autostart',
    'autostart.comment': 'Start YT Music Desktop at login (in tray)',

    'perf.menu': 'Performance',
    'perf.lightMode': 'Mode for older computers',
    'perf.auto': 'Automatic ({state})',
    'perf.detectedOn': 'on here',
    'perf.detectedOff': 'off here',
    'perf.on': 'Always on',
    'perf.off': 'Off',
    'perf.gpu': 'Hardware acceleration',
    'perf.gpuAutoOff': 'Hardware acceleration (off after crashes)',
    'perf.restartMessage': 'The change takes effect after restarting the app.',
    'perf.restartNow': 'Restart now',
    'perf.restartLater': 'Later',
    'perf.gpuOffTitle': 'Hardware acceleration turned off',
    'perf.gpuOffBody': 'The graphics process crashed several times. Click here to restart the app without hardware acceleration.',

    'lang.de': 'Deutsch',
    'lang.en': 'English'
  }
};

// Texte, die die Fenster (Mini-Player, Last.fm) selbst anzeigen
const WINDOW_KEYS = {
  mini: (k) => k.startsWith('mini.'),
  lastfm: (k) => k.startsWith('lf.') || k === 'lastfm.windowTitle'
};

let choice = 'auto';
let current = null;

// Sprache des Systems: bevorzugte Systemsprachen, sonst Locale, sonst LANG
function systemLanguage() {
  const candidates = [];
  try { if (typeof app.getPreferredSystemLanguages === 'function') candidates.push(...app.getPreferredSystemLanguages()); } catch { /* egal */ }
  try { if (typeof app.getLocale === 'function') candidates.push(app.getLocale()); } catch { /* egal */ }
  candidates.push(process.env.LC_ALL, process.env.LC_MESSAGES, process.env.LANG);
  for (const c of candidates) {
    const code = String(c || '').toLowerCase().slice(0, 2);
    if (SUPPORTED.includes(code)) return code;
    if (code && code !== 'c' && code !== 'po') return 'en'; // andere Sprache → Englisch
  }
  return 'en';
}

function resolve(value) {
  return SUPPORTED.includes(value) ? value : systemLanguage();
}

function init(value) {
  choice = SUPPORTED.includes(value) ? value : 'auto';
  current = resolve(choice);
}

function lang() {
  if (!current) current = resolve(choice);
  return current;
}

function getChoice() { return choice; }

function t(key, vars) {
  const table = STRINGS[lang()] || STRINGS.en;
  let text = table[key] ?? STRINGS.de[key] ?? key;
  if (vars) text = text.replace(/\{(\w+)\}/g, (m, name) => (name in vars ? String(vars[name]) : m));
  return text;
}

function windowStrings(name) {
  const filter = WINDOW_KEYS[name];
  if (!filter) return {};
  const table = STRINGS[lang()];
  return Object.fromEntries(Object.keys(table).filter(filter).map((k) => [k, table[k]]));
}

// Mini-Player und Last.fm-Fenster holen ihre Texte beim Laden (synchron aus
// dem Preload, damit nichts kurz auf Deutsch aufblitzt). Nur lokale Seiten.
let ipcReady = false;
function registerIpc() {
  if (ipcReady) return;
  ipcReady = true;
  ipcMain.on('i18n:strings', (event, name) => {
    const url = event.senderFrame?.url || '';
    event.returnValue = url.startsWith('file://')
      ? { lang: lang(), strings: windowStrings(String(name)) }
      : { lang: lang(), strings: {} };
  });
}

module.exports = { init, registerIpc, t, lang, getChoice, systemLanguage, windowStrings, SUPPORTED, STRINGS };
