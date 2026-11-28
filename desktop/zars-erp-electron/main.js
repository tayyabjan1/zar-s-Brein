const { app, BrowserWindow } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const http = require('http');

const API_URL = 'http://localhost:5270';
const IS_DEV = process.argv.includes('--dev');
let apiProcess = null;

function waitForBackend(retries = 40) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      const req = http.get(`${API_URL}/api/health`, (res) => {
        if (res.statusCode === 200) return resolve();
        retry(left);
      });
      req.on('error', () => retry(left));
      req.end();
    };
    const retry = (left) => {
      if (left <= 0) return reject(new Error('Zar’s ERP backend did not respond in time.'));
      setTimeout(() => attempt(left - 1), 350);
    };
    attempt(retries);
  });
}

function startBackend() {
  const apiDir = path.resolve(__dirname, '../../backend/ZarsErp.Api');
  const dllPath = path.join(apiDir, 'bin/Debug/net10.0/ZarsErp.Api.dll');
  const fs = require('fs');

  if (fs.existsSync(dllPath)) {
    apiProcess = spawn('dotnet', [dllPath], {
      cwd: apiDir,
      stdio: 'ignore',
      windowsHide: true,
    });
  } else {
    apiProcess = spawn('dotnet', ['run', '--no-launch-profile'], {
      cwd: apiDir,
      stdio: 'ignore',
      windowsHide: true,
    });
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 960,
    minHeight: 640,
    title: "Zar's Brain — ZarsTech",
    icon: path.resolve(__dirname, '../../assets/zarstech-logo.jpg'),
    autoHideMenuBar: true,
    backgroundColor: '#e9e9ee',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  const targetUrl = IS_DEV ? 'http://localhost:5173' : API_URL;
  win.loadURL(targetUrl);
}

app.whenReady().then(async () => {
  // Check if backend is already running; if not, spawn it
  try {
    await waitForBackend(2);
  } catch {
    startBackend();
    await waitForBackend(45);
  }
  createWindow();
});

app.on('window-all-closed', () => {
  if (apiProcess) {
    try {
      apiProcess.kill();
    } catch {}
  }
  if (process.platform !== 'darwin') app.quit();
});

app.on('before-quit', () => {
  if (apiProcess) {
    try {
      apiProcess.kill();
    } catch {}
  }
});
