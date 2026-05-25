const { spawn } = require('node:child_process');
const os = require('node:os');
const path = require('node:path');
const fs = require('node:fs');
const electronPath = require('electron');

const env = {
  ...process.env,
  ORYX_APP_MODE: 'runtime',
  ORYX_PART11_FULL_VERIFY: '1',
  ORYX_USER_DATA_DIR: fs.mkdtempSync(path.join(os.tmpdir(), 'oryx-part11-full-'))
};
delete env.ELECTRON_RUN_AS_NODE;
delete env.VITE_DEV_SERVER_URL;

const child = spawn(electronPath, ['.'], {
  cwd: process.cwd(),
  env,
  stdio: 'inherit'
});

const timer = setTimeout(() => {
  child.kill();
  console.error('Part 11 full verification timed out.');
  process.exit(1);
}, 120000);

child.on('exit', (code, signal) => {
  clearTimeout(timer);
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
