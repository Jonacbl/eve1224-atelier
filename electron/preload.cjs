const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('eveDesktop', {
  platform: process.platform,
  isElectron: true,
});
