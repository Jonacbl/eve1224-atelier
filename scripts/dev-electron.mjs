import { spawn } from 'node:child_process';
import http from 'node:http';

const isWin = process.platform === 'win32';
const npmCmd = isWin ? 'npm.cmd' : 'npm';
const npxCmd = isWin ? 'npx.cmd' : 'npx';

const vite = spawn(npmCmd, ['run', 'dev'], {
  stdio: 'inherit',
  shell: isWin,
});

function waitForServer(url, retries = 40) {
  return new Promise((resolve, reject) => {
    const attempt = (left) => {
      http
        .get(url, () => resolve())
        .on('error', () => {
          if (left <= 0) reject(new Error('Vite dev server timeout'));
          else setTimeout(() => attempt(left - 1), 300);
        });
    };
    attempt(retries);
  });
}

waitForServer('http://localhost:5124')
  .then(() => {
    const electron = spawn(npxCmd, ['electron', '.'], {
      stdio: 'inherit',
      shell: isWin,
      env: { ...process.env, ELECTRON_DEV: '1' },
    });
    electron.on('close', () => {
      vite.kill();
      process.exit(0);
    });
  })
  .catch((err) => {
    console.error(err);
    vite.kill();
    process.exit(1);
  });
