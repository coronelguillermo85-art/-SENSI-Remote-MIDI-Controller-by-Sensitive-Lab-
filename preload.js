const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('sensi', {
  onLocalIP:     (cb) => ipcRenderer.on('local-ip',       (_, v) => cb(v)),
  onRemoteCmd:   (cb) => ipcRenderer.on('remote-cmd',     (_, v) => cb(v)),
  onRemoteCount: (cb) => ipcRenderer.on('remote-count',   (_, v) => cb(v)),
  sendState:     (s)  => ipcRenderer.send('controller-state', s),
  getIP:         ()   => ipcRenderer.invoke('get-ip'),
});
