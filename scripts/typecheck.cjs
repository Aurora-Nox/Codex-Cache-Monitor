// The dashboard scripts are concatenated into one page script at serve time
// (data -> chart -> main). Type-check them as one virtual file so symbols
// shared across files are visible to tsc without changing the runtime layout.
'use strict';
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const outDir = path.join(root, '.typecheck');
const files = ['dashboard.data.js', 'dashboard.chart.js', 'dashboard.js'];
const source = '// @ts-check\n' + files.map(name => fs.readFileSync(path.join(root, name), 'utf8')).join('\n');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'dashboard.js'), source);
const tsc = path.join(root, 'node_modules', 'typescript', 'bin', 'tsc');
const result = spawnSync(process.execPath, [tsc, '-p', 'tsconfig.json'], { cwd: root, stdio: 'inherit' });
process.exit(result.status ?? 1);
