const { EventEmitter } = require('events');
// Nachgebautes Electron für Tests ohne Bildschirm – nur die genutzten Teile
const log = (...a) => (global.__log = global.__log || []).push(a.join(' '));
class WC extends EventEmitter { constructor(){super();this.id=Math.floor(Math.random()*1e6);} executeJavaScript(js){ if (global.__hang) return new Promise(()=>{}); return Promise.resolve(global.__pageState || null);} reload(){log('reload');} send(ch,d){log('send',ch);} setZoomFactor(){} loadURL(u){log('winload', String(u).slice(0,40));} insertCSS(){return Promise.resolve();} setWindowOpenHandler(){} setUserAgent(){} getURL(){return 'https://music.youtube.com/';} navigationHistory={goBack(){},goForward(){}} }
class BrowserWindow extends EventEmitter { loadURL(u){log('winload', String(u).slice(0,40));} constructor(o){super();this.opts=o;this.webContents=new WC();this._v=false;this._d=false; global.__windows=(global.__windows||[]).concat(this);} loadFile(f){this.file=f;} show(){this._v=true;} hide(){this._v=false;} isVisible(){return this._v;} isFocused(){return this._v;} isMinimized(){return false;} isMaximized(){return false;} maximize(){} isDestroyed(){return this._d;} destroy(){this._d=true;this.emit('closed');} close(){this._d=true;this.emit('closed');} focus(){} restore(){} getBounds(){return {x:1,y:2,width:3,height:4};} getNormalBounds(){return this.getBounds();} setAlwaysOnTop(){} setMenu(){} setTitle(t){this.title=t;} setSkipTaskbar(v){this.skip=v;} }
const ipcHandlers={}, ipcListeners={};
const cookiesEE = new EventEmitter(); cookiesEE.get=async()=>[{name:'SAPISID'}]; cookiesEE.set=async()=>{}; cookiesEE.flushStore=async()=>{};
const ses={ setUserAgent(){}, webRequest:{onBeforeSendHeaders(f){ses._h=f;}}, setPermissionRequestHandler(f){ses._req=f;}, setPermissionCheckHandler(f){ses._check=f;}, setDevicePermissionHandler(f){ses._dev=f;}, cookies:cookiesEE, fetch:async()=>({ok:false}), clearStorageData:async()=>{}, clearCache:async()=>{} };
const app = new EventEmitter(); Object.assign(app,{ getPath:()=>process.env.TESTDIR, getVersion:()=>require('../package.json').version, isPackaged:false, getAppPath:()=>'/x', quit(){log('quit')}, requestSingleInstanceLock:()=>true, whenReady:()=>Promise.resolve(), setDesktopName(){}, disableHardwareAcceleration(){log('gpu-off')}, relaunch(){log('relaunch')}, getGPUFeatureStatus:()=>({gpu_compositing:'enabled'}), getGPUInfo:()=>Promise.resolve({gpuDevice:[{vendorString:'Test',deviceString:'GPU'}]}), commandLine:{appendSwitch:(a,b)=>log('switch',a,b)} });
class Notification extends EventEmitter { static isSupported(){return true;} constructor(o){super();this.o=o;} show(){log('notify',this.o.title,'|',this.o.body);} close(){} }
let lastMenu=null;
module.exports = {
  app, BrowserWindow, Notification,
  session:{ fromPartition:()=>ses },
  nativeImage:{ createFromPath:()=>({resize(){return this;}, isEmpty(){return false;}}), createFromBuffer:()=>({isEmpty(){return true;}}) },
  nativeTheme:{},
  dialog:{ showMessageBox:async(w,o)=>{log('dialog',o.title);return {response:2};}, showErrorBox:(t,m)=>log('error',t,m) },
  screen:{ getAllDisplays:()=>[{workArea:{x:0,y:0,width:1920,height:1080}}], getPrimaryDisplay:()=>({workArea:{x:0,y:0,width:1920,height:1080}}) },
  Menu:{ buildFromTemplate:(t)=>{lastMenu=t; return t;}, setApplicationMenu:(m)=>{global.__appMenu=m;} },
  Tray: class extends EventEmitter { setToolTip(t){this.tip=t;} setContextMenu(m){global.__trayMenu=m;} },
  ipcMain:{ handle:(c,f)=>ipcHandlers[c]=f, on:(c,f)=>ipcListeners[c]=f, _h:ipcHandlers, _l:ipcListeners },
  powerMonitor: new EventEmitter(),
  net:{ fetch: async (url, opts) => { log('net', (opts&&opts.body)||url); if (global.__offline) throw new Error('offline'); return { ok:true, json: async () => global.__lfResp || {} }; } },
  contextBridge:{}, webFrame:{}, safeStorage:{ isAsyncEncryptionAvailable:async()=>true, getSelectedStorageBackend:()=>'gnome_libsecret', encryptStringAsync:async(t)=>Buffer.from('ENC:'+t), decryptStringAsync:async(b)=>({ shouldReEncrypt:false, result:b.toString().replace(/^ENC:/,'') }) }, shell:{ openExternal:(u)=>log('open',u), openPath:(p)=>log('openPath',p) }
};
