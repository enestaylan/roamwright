// Shared ESLint flat-config factory for Roamwright and worlds built on it.
// Keeps identical JS lint rules and browser/worker globals across repositories while letting
// each world specify its own source file globs and any extra globals or rule overrides.

/** Standard browser, worker, typed-array, and WebGL readonly globals. */
export const SHARED_GLOBALS = Object.fromEntries(
  [
    'AbortController',
    'AbortSignal',
    'Array',
    'ArrayBuffer',
    'AudioContext',
    'Blob',
    'DataView',
    'Float32Array',
    'Float64Array',
    'HTMLElement',
    'Image',
    'ImageData',
    'Int16Array',
    'Int32Array',
    'Int8Array',
    'JSON',
    'KeyboardEvent',
    'Map',
    'Math',
    'MessageChannel',
    'Number',
    'Object',
    'OffscreenCanvas',
    'Path2D',
    'PerformanceObserver',
    'PointerEvent',
    'Promise',
    'ResizeObserver',
    'Set',
    'SharedArrayBuffer',
    'String',
    'Symbol',
    'TextDecoder',
    'TextEncoder',
    'URL',
    'URLSearchParams',
    'Uint16Array',
    'Uint32Array',
    'Uint8Array',
    'Uint8ClampedArray',
    'WeakMap',
    'WeakSet',
    'WebGL2RenderingContext',
    'WebGLRenderingContext',
    'Worker',
    'cancelAnimationFrame',
    'clearInterval',
    'clearTimeout',
    'console',
    'customElements',
    'devicePixelRatio',
    'document',
    'fetch',
    'getComputedStyle',
    'globalThis',
    'history',
    'indexedDB',
    'innerHeight',
    'innerWidth',
    'localStorage',
    'location',
    'matchMedia',
    'navigator',
    'performance',
    'process',
    'queueMicrotask',
    'requestAnimationFrame',
    'requestIdleCallback',
    'screen',
    'self',
    'sessionStorage',
    'setInterval',
    'setTimeout',
    'structuredClone',
    'webkitAudioContext',
    'window',
  ].map(name => [name, 'readonly']),
);

// Each thing is said in one way, the newest: a caller is mended, never served in its old form beside the new one.
const oneForm = 'takes one form: change its callers, and keep no second form for the old ones';
/** What `no-restricted-syntax` refuses everywhere: parameters in two forms, and names of what is kept for an older caller. */
export const ONE_FORM = [
  { selector: ':function > Identifier.params[name=/[a-z]Or[A-Z]/]', message: `a parameter ${oneForm}` },
  { selector: ':function > AssignmentPattern.params > Identifier.left[name=/[a-z]Or[A-Z]/]', message: `a parameter ${oneForm}` },
  {
    selector: ':function > AssignmentPattern.params[left.name="options"][right.type="Literal"][right.raw!="null"]',
    message: `a parameter of options ${oneForm}`,
  },
  { selector: 'Identifier[name=/legacy|deprecated/i]', message: 'nothing is kept for an older version: delete it, and mend what uses it' },
];

/** Default ESLint rules enforced across Roamwright and consumer worlds. */
export const BASE_RULES = {
  'no-undef': 'error',
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', varsIgnorePattern: '^_' }],
  'no-redeclare': 'error',
  'no-unreachable': 'error',
  'no-dupe-keys': 'error',
  'no-self-assign': 'error',
  'no-constant-condition': ['error', { checkLoops: false }],
  'no-empty': ['error', { allowEmptyCatch: true }],
  'prefer-const': 'error',
  eqeqeq: ['error', 'smart'],
  'no-restricted-syntax': ['error', ...ONE_FORM],
  'no-warning-comments': ['error', { terms: ['legacy', 'deprecated', 'backward compatib', 'backwards compatib'], location: 'anywhere' }],
};

/**
 * Builds an ESLint flat configuration array sharing Roamwright's standard JS rules.
 *
 * @param {object} [options]
 * @param {string[]} [options.files=['src/**\/*.js']] File globs to lint.
 * @param {Record<string, string>} [options.globals] Replacement globals map (defaults to `SHARED_GLOBALS`).
 * @param {Record<string, string>} [options.extraGlobals={}] Additional globals merged into `globals`.
 * @param {Record<string, unknown>} [options.extraRules={}] Additional or overridden rules merged into `BASE_RULES`
 *   (one of `no-restricted-syntax` spreads `ONE_FORM` first).
 * @returns {Array<object>}
 */
export function createEslintConfig({ files = ['src/**/*.js'], globals = SHARED_GLOBALS, extraGlobals = {}, extraRules = {} } = {}) {
  return [
    {
      files,
      languageOptions: { ecmaVersion: 2022, sourceType: 'module', globals: { ...globals, ...extraGlobals } },
      rules: { ...BASE_RULES, ...extraRules },
    },
  ];
}
