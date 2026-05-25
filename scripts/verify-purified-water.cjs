const { spawn } = require('node:child_process');
const electronPath = require('electron');

const env = { ...process.env, ORYX_PURIFIED_WATER_VERIFY: '1' };
delete env.ELECTRON_RUN_AS_NODE;
delete env.VITE_DEV_SERVER_URL;
delete env.ORYX_APP_MODE;

const child = spawn(electronPath, ['.'], {
  cwd: process.cwd(),
  env,
  stdio: 'inherit'
});

const timer = setTimeout(() => {
  child.kill();
  console.error('Purified water verification timed out.');
  process.exit(1);
}, 120000);

child.on('exit', (code, signal) => {
  clearTimeout(timer);
  if (signal) process.kill(process.pid, signal);
  process.exit(code ?? 0);
});
