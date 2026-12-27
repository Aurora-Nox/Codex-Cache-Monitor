import { readFileSync } from 'node:fs';
import globals from 'globals';

const appFiles = ['dashboard.data.js', 'dashboard.chart.js', 'dashboard.js'];
const helpers = ['num', 'short', 'pct', 'pct2', 'el', 'text'];
const extraDeclared = {
  'dashboard.data.js': ['minInputDrop', 'minRateDrop'],
  'dashboard.chart.js': ['tip'],
  'dashboard.js': ['key', 'data', 'period', 'filtered', 'page', 'view', 'hover', 'seq',
    'customRange', 'paused', 'chartView', 'shownCut', 'rowQuery', 'rateBand'],
};
const declared = {};
const appGlobals = Object.fromEntries(helpers.map(name => [name, 'writable']));

for (const file of appFiles) {
  const src = readFileSync(new URL(`./${file}`, import.meta.url), 'utf8');
  declared[file] = new Set();
  for (const m of src.matchAll(/^(?:async\s+)?(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/gm)) {
    declared[file].add(m[1]);
    appGlobals[m[1]] = 'writable';
  }
  for (const name of extraDeclared[file] || []) {
    declared[file].add(name);
    appGlobals[name] = 'writable';
  }
}
helpers.forEach(name => declared['dashboard.data.js'].add(name));

const sharedRules = {
  'no-undef': 'error',
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
  'no-redeclare': 'error',
  'no-var': 'error',
  'no-dupe-keys': 'error',
  'no-unreachable': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
};

export default [
  { ignores: ['node_modules/**', 'index.html'] },
  // dashboard.data.js, dashboard.chart.js and dashboard.js are concatenated into one
  // page script: symbols declared in one file are globals for the others. The data and
  // chart files export symbols consumed by the main file, so unused-vars is relaxed there.
  ...appFiles.map(file => {
    const fileGlobals = { ...globals.browser };
    for (const [name, kind] of Object.entries(appGlobals)) {
      if (!declared[file].has(name)) fileGlobals[name] = kind;
    }
    return {
      files: [file],
      languageOptions: { ecmaVersion: 2024, sourceType: 'script', globals: fileGlobals },
      rules: file === 'dashboard.js'
        ? { ...sharedRules, 'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^(hover|chartView)$' }] }
        : { ...sharedRules, 'no-unused-vars': 'off' },
    };
  }),
  {
    files: ['test_diagnostics.cjs', 'test_ui.cjs'],
    languageOptions: { ecmaVersion: 2024, sourceType: 'commonjs', globals: { ...globals.node } },
    rules: sharedRules,
  },
];
