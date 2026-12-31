// Lint rules for Roamwright engine modules, examples and tests. Shared factory lives in scripts/eslint-config.mjs.
import { SHARED_GLOBALS, createEslintConfig } from './scripts/eslint-config.mjs';

const names = ['Buffer', 'DOMException', 'Event', 'EventTarget', 'OfflineAudioContext', 'addEventListener', 'setImmediate'];

export default [
  ...createEslintConfig({
    files: ['index.js', 'geometry/**/*.js', 'math/**/*.js', 'motion/**/*.js', 'rendering/**/*.js', 'runtime/**/*.js', 'examples/**/*.js'],
  }),
  {
    // a name that a merge left without its import fails here, and not in a run of the test days later
    files: ['test/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: { ...SHARED_GLOBALS, ...Object.fromEntries(names.map(name => [name, 'readonly'])) },
    },
    rules: { 'no-undef': 'error' },
  },
];
