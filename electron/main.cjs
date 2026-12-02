// C-GESCAR — shell desktop (Electron).
// L'application elle-même reste le site publié (mêmes données, mêmes droits d'accès) :
// cette fenêtre affiche le site, conserve la session de connexion et ouvre les
// fenêtres auxiliaires (authentification Google, plans, liens externes) dans l'application.
const { app, BrowserWindow, Menu, shell, session } = require("electron");
const path = require("node:path");

// Adaptation Cgescar : le site de production est cgescar.com (l'ancien c-gescar.lovable.app utilise l'ancienne base).
const APP_URL = process.env.CGESCAR_URL || "https://cgescar.com";
const APP_HOST = new URL(APP_URL).host;

// Session persistante : la connexion est conservée entre deux lancements.
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/126.0.0.0 Safari/537.36";

let win = null;

function applyChromeUA(sess) {
  sess.setUserAgent(UA);
}

function newWindow(width, height) {
  const w = new BrowserWindow({
    width,
    height,
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, "..", "public", "icon-512.png"),
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  w.once("ready-to-show", () => w.show());
  w.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) return { action: "allow", overrideBrowserWindowOptions: {} };
    return { action: "deny" };
  });
  return w;
}

function createWindow() {
  win = newWindow(1360, 860);
  win.loadURL(APP_URL);

  // Les liens vers un autre site (carte, documents…) s'ouvrent dans le navigateur du système.
  win.webContents.on("will-navigate", (e, url) => {
    const host = (() => { try { return new URL(url).host; } catch { return ""; } })();
    if (host && host !== APP_HOST && !/accounts\.google\.com|accounts\.g\.google\.com|\.supabase\.co$/.test(host)) {
      e.preventDefault();
      shell.openExternal(url);
    }
  });

  win.webContents.on("did-finish-load", () => {
    console.log("[C-GESCAR] chargé:", win.webContents.getURL());
  });
  win.webContents.on("did-fail-load", (e, code, desc, url) => {
    console.log("[C-GESCAR] échec de chargement:", code, desc, url);
  });

  win.on("closed", () => { win = null; });
}

// Fenêtre unique : un second lancement ramène la fenêtre existante.
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(() => {
    applyChromeUA(session.defaultSession);

    const template = [
      {
        label: "Fichier",
        submenu: [
          { label: "Ouvrir C-GESCAR", click: () => { if (win) win.loadURL(APP_URL); } },
          { type: "separator" },
          { role: "quit", label: "Quitter" },
        ],
      },
      { role: "editMenu", label: "Édition" },
      {
        label: "Affichage",
        submenu: [
          { role: "reload", label: "Recharger la page" },
          { role: "forceReload", label: "Recharger (forcé)" },
          { type: "separator" },
          { role: "zoomIn", label: "Agrandir" },
          { role: "zoomOut", label: "Réduire" },
          { role: "resetZoom", label: "Taille normale" },
          { type: "separator" },
          { role: "togglefullscreen", label: "Plein écran" },
        ],
      },
      {
        label: "Aide",
        submenu: [
          { label: "Site officiel", click: () => shell.openExternal(APP_URL) },
          { label: "Téléchargements", click: () => shell.openExternal(`${APP_URL}/telecharger`) },
        ],
      },
    ];
    Menu.setApplicationMenu(Menu.buildFromTemplate(template));

    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => { app.quit(); });
}
