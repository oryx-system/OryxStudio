const { spawn } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const electronPath = require('electron');

runAll().catch((error) => {
  console.error(error);
  process.exit(1);
});

async function runAll() {
  await runElectron('Studio visual verification', { ORYX_VISUAL_VERIFY: '1', ORYX_APP_MODE: undefined });
  await runElectron('Runtime visual verification', { ORYX_VISUAL_VERIFY: '1', ORYX_APP_MODE: 'runtime' });
}

function runElectron(label, overrides) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, ORYX_VISUAL_VERIFY: '1' };
    delete env.ELECTRON_RUN_AS_NODE;
    delete env.VITE_DEV_SERVER_URL;
    if (overrides.ORYX_APP_MODE === undefined) delete env.ORYX_APP_MODE;
    else env.ORYX_APP_MODE = overrides.ORYX_APP_MODE;
    if (overrides.ORYX_APP_MODE === 'runtime') {
      env.ORYX_USER_DATA_DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'oryx-runtime-visual-'));
    }

    console.log(label);
    const child = spawn(electronPath, ['.'], {
      cwd: process.cwd(),
      env,
      stdio: 'inherit'
    });

    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`${label} timed out.`));
    }, 90000);

    child.on('exit', (code, signal) => {
      clearTimeout(timer);
      if (signal) {
        reject(new Error(`${label} exited with signal ${signal}.`));
        return;
      }
      if (code && code !== 0) {
        reject(new Error(`${label} exited with code ${code}.`));
        return;
      }
      resolve();
    });
  });
}
