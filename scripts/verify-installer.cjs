const fs = require('node:fs');
const path = require('node:path');

const root = process.cwd();
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const build = pkg.build ?? {};
const issues = [];

if (build.productName !== 'Oryx Studio') issues.push('build.productName must be Oryx Studio.');
if (!build.appId || !String(build.appId).includes('oryxstudio')) issues.push('build.appId must be set for signed installer identity.');
if (!Array.isArray(build.win?.target) || !build.win.target.includes('nsis')) issues.push('Windows NSIS target is required.');
if (build.nsis?.oneClick !== false) issues.push('NSIS oneClick must be false for pilot field installation.');
if (build.nsis?.createDesktopShortcut !== true) issues.push('NSIS desktop shortcut must be enabled.');
if (!Array.isArray(build.files) || !build.files.includes('dist/**')) issues.push('Installer files must include dist/**.');

const artifactDir = path.join(root, 'artifacts', 'installer');
fs.mkdirSync(artifactDir, { recursive: true });
const report = {
  generatedAt: new Date().toISOString(),
  status: issues.length === 0 ? 'passed' : 'failed',
  productName: build.productName,
  appId: build.appId,
  winTarget: build.win?.target,
  nsis: build.nsis,
  issues
};
const reportPath = path.join(artifactDir, 'installer-config-check.json');
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');

if (issues.length > 0) {
  console.error('[verify:installer] failed');
  for (const issue of issues) console.error(`- ${issue}`);
  console.error(`Report: ${reportPath}`);
  process.exit(1);
}

console.log(`[verify:installer] passed - ${reportPath}`);
