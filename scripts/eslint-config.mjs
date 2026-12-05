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
};

/**
 * Builds an ESLint flat configuration array sharing Roamwright's standard JS rules.
 *
 * @param {object} [options]
 * @param {string[]} [options.files=['src/**\/*.js']] File globs to lint.
 * @param {Record<string, string>} [options.globals] Replacement globals map (defaults to `SHARED_GLOBALS`).
 * @param {Record<string, string>} [options.extraGlobals={}] Additional globals merged into `globals`.
 * @param {Record<string, unknown>} [options.extraRules={}] Additional or overridden rules merged into `BASE_RULES`.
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
