const { spawn } = require('node:child_process');
const electronPath = require('electron');

const env = {
  ...process.env,
  ORYX_APP_MODE: 'runtime',
  ORYX_RUNTIME_E2E_VERIFY: '1'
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
  console.error('Runtime verification timed out.');
  process.exit(1);
}, 90000);

child.on('exit', (code, signal) => {
  clearTimeout(timer);
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
