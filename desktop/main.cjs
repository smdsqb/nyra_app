/**
 * Nyra desktop shell (Windows .exe / Linux / macOS).
 * Serves the exported Expo web build from `resources/web` via a custom
 * `nyra://` protocol (so absolute asset paths keep working from file-less
 * custom scheme), in a phone-shaped window.
 *
 * Build: see desktop/package.json (electron-builder) — wired in CI as
 * .github/workflows/windows-exe.yml.
 */

const { app, BrowserWindow, protocol, net, dialog, shell } = require("electron");
const path = require("path");
const { pathToFileURL } = require("url");

const DEV_DIST = path.join(__dirname, "..", "dist");
const PACKED_DIST = path.join(process.resourcesPath || __dirname, "web");

function distRoot() {
  const fs = require("fs");
  if (app.isPackaged) return PACKED_DIST;
  return fs.existsSync(DEV_DIST) ? DEV_DIST : PACKED_DIST;
}

protocol.registerSchemesAsPrivileged([
  { scheme: "nyra", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
]);

let win = null;

function createWindow() {
  win = new BrowserWindow({
    width: 430,
    height: 900,
    minWidth: 380,
    minHeight: 640,
    title: "Nyra",
    backgroundColor: "#0C1117",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  });

  win.loadURL("nyra://app/index.html");

  // tel:/mailto:/https links open outside (tel shows a dialog with the number)
  win.webContents.setWindowOpenHandler(({ url }) => {
    handleExternal(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("nyra://")) {
      event.preventDefault();
      handleExternal(url);
    }
  });

  win.on("closed", () => {
    win = null;
  });
}

function handleExternal(url) {
  if (url.startsWith("tel:")) {
    const number = decodeURIComponent(url.replace("tel:", ""));
    dialog.showMessageBox(win, {
      type: "info",
      title: "Call from Nyra",
      message: `Nyra wants you to call:\n\n${number}\n\nDesktop builds can't dial — use your phone or a softphone.`,
      buttons: ["OK"],
    });
    return;
  }
  if (url.startsWith("http:") || url.startsWith("https:")) {
    shell.openExternal(url);
    return;
  }
  dialog.showMessageBox(win, {
    type: "info",
    title: "Nyra",
    message: `This link needs a phone: ${url}`,
    buttons: ["OK"],
  });
}

app.whenReady().then(() => {
  const API_ORIGIN = process.env.NYRA_API_ORIGIN || "https://nyra-brain.vercel.app";

  protocol.handle("nyra", async (request) => {
    try {
      const u = new URL(request.url);
      // Same-origin API proxy: the web build calls /api/* on its own origin and
      // we forward to the backend — zero CORS, zero backend changes.
      if (u.pathname === "/api" || u.pathname.startsWith("/api/")) {
        const target = `${API_ORIGIN}${u.pathname}${u.search}`;
        const headers = { "Content-Type": "application/json" };
        const hasBody = !["GET", "HEAD"].includes(request.method);
        const body = hasBody ? await request.text() : undefined;
        const resp = await net.fetch(target, {
          method: request.method,
          headers,
          body,
        });
        return resp;
      }
      let p = decodeURIComponent(u.pathname).replace(/^\/+/, "");
      if (!p) p = "index.html";
      const root = distRoot();
      const file = path.join(root, p);
      if (!file.startsWith(root)) {
        return new Response("forbidden", { status: 403 });
      }
      return net.fetch(pathToFileURL(file).toString());
    } catch (err) {
      return new Response(`Nyra desktop error: ${err && err.message}`, { status: 500 });
    }
  });

  createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
