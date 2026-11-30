// Seed a pre-cutover Chromium profile without listening on its former port.
const { app, BrowserWindow } = require('electron');
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await win.loadURL('data:text/html,<meta charset=utf-8>', { baseURLForDataURL: 'http://localhost:8777/' });
  await win.webContents.executeJavaScript("localStorage.setItem('cg-alert-sound', '1')");
  win.webContents.session.flushStorageData();
  app.quit();
}).catch(error => { console.error(error); app.exit(1); });
