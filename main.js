/**
 * SENSI Controller · main.js
 * Sensitive Lab — Lomas del Mirador
 */
const { app, BrowserWindow, ipcMain } = require('electron');
const path   = require('path');
const os     = require('os');
const http   = require('http');
const fs     = require('fs');
const { WebSocketServer } = require('ws');

let mainWindow;
let remoteClients = new Set();

function getLocalIP() {
  for (const ifaces of Object.values(os.networkInterfaces())) {
    for (const i of ifaces) {
      if (i.family === 'IPv4' && !i.internal) return i.address;
    }
  }
  return '127.0.0.1';
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1100, height: 420,
    minWidth: 900, minHeight: 380,
    resizable: true,
    title: 'SENSI Controller',
    backgroundColor: '#0a0a0f',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
      preload: path.join(__dirname, 'preload.js')
    },
    show: false
  });

  mainWindow.loadFile('index.html');
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
    const ip = getLocalIP();
    mainWindow.webContents.send('local-ip', ip);
  });
  mainWindow.on('closed', () => app.quit());
}

function startRemoteServer() {
  const port = 9001;
  const ip   = getLocalIP();
  const httpServer = http.createServer((req, res) => {
    if (req.url === '/' || req.url === '/remote') {
      fs.readFile(path.join(__dirname, 'remote.html'), (err, data) => {
        if (err) { res.writeHead(404); res.end('Not found'); return; }
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(data);
      });
    } else { res.writeHead(404); res.end(); }
  });

  const wss = new WebSocketServer({ server: httpServer });
  wss.on('connection', (ws) => {
    remoteClients.add(ws);
    mainWindow?.webContents.send('remote-count', remoteClients.size);
    ws.send(JSON.stringify({ type: 'welcome' }));

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString());
        mainWindow?.webContents.send('remote-cmd', msg);
      } catch {}
    });
    ws.on('close', () => {
      remoteClients.delete(ws);
      mainWindow?.webContents.send('remote-count', remoteClients.size);
    });
  });

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`[SENSI] Remote: http://${ip}:${port}/remote`);
  });
}

// Reenviar estado al celu
ipcMain.on('controller-state', (_, state) => {
  const msg = JSON.stringify({ type: 'state', ...state });
  remoteClients.forEach(ws => { if (ws.readyState === 1) ws.send(msg); });
});

ipcMain.handle('get-ip', () => getLocalIP());

app.whenReady().then(() => {
  createWindow();
  startRemoteServer();
});
app.on('window-all-closed', () => app.quit());
