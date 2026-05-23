const { spawn } = require('node:child_process');
const electronPath = require('electron');

const env = {
  ...process.env,
  ORYX_APP_MODE: 'runtime',
  ORYX_RUNTIME_SOAK_VERIFY: '1',
  ORYX_SOAK_SECONDS: process.env.ORYX_SOAK_SECONDS ?? '60'
};
delete env.ELECTRON_RUN_AS_NODE;
delete env.VITE_DEV_SERVER_URL;

const child = spawn(electronPath, ['.'], {
  cwd: process.cwd(),
  env,
  stdio: 'inherit'
});

const timeoutMs = (Number(env.ORYX_SOAK_SECONDS) + 45) * 1000;
const timer = setTimeout(() => {
  child.kill();
  console.error('Runtime soak verification timed out.');
  process.exit(1);
}, timeoutMs);

child.on('exit', (code, signal) => {
  clearTimeout(timer);
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
