// SPDX-License-Identifier: Apache-2.0
import globals from 'globals';

export default [
  // src/vendor holds SFX Workbench's DSP, copied in unchanged (see src/vendor/README.md).
  { ignores: ['dist/**', '_site/**', 'node_modules/**', 'src/vendor/**'] },
  { files: ['**/*.js', '**/*.mjs'], languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals.browser } }, rules: { 'no-undef': 'error', 'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none' }] } },
  // The engine stays pure: no page, no drawing, so it runs in Node and can move into SFX Workbench as a module.
  { files: ['src/engine/**/*.js'], languageOptions: { globals: Object.fromEntries(Object.keys(globals.browser).map(k => [k, 'off'])) }, rules: { 'no-restricted-imports': ['error', { patterns: [{ group: ['**/video/**', '**/main.js'], message: 'The engine must stay free of the page and the videos.' }] }] } },
  { files: ['scripts/**', 'tests/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
