// Lint rules for Roamwright engine modules and examples. Shared factory lives in scripts/eslint-config.mjs.
import { createEslintConfig } from './scripts/eslint-config.mjs';

export default createEslintConfig({
  files: ['index.js', 'geometry/**/*.js', 'math/**/*.js', 'motion/**/*.js', 'rendering/**/*.js', 'runtime/**/*.js', 'examples/**/*.js'],
});
