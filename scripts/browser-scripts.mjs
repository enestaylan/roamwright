/**
 * Makes the scripts and shaders a page loads as small as they go.
 * @module
 */

// Classic inline script bundling and GLSL shader-source compaction helpers for static world builds.
//   node browser-scripts.mjs <page.html      in a world's folder: the page with its inline scripts minified, by the world's esbuild
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const defaultPython = () => (existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python3');
const DEFAULT_SHADER_SCRIPT = fileURLToPath(new URL('./build.py', import.meta.url));
const SHADER_TIMEOUT_MS = 120000; // a whole build's shaders take a few seconds

/**
 * Compacts `/* glsl *\/` tagged template literals in a map of `{ [filePath]: sourceCode }`
 * by delegating to a Python shader minifier CLI (`--shader-sources` JSON stdin/stdout).
 *
 * @param {Record<string, string>} sources Map of file paths to JS source text.
 * @param {object} [options]
 * @param {string} [options.python] Python executable path.
 * @param {string} [options.shaderScript] Script accepting `--shader-sources` (defaults to `roamwright/scripts/build.py`).
 * @param {number} [options.timeoutMs=120000] How long one run may take before it is killed.
 * @param {number} [options.tries=2] Runs before a timeout fails the build.
 * @returns {Record<string, string>}
 */
export function compactShaders(
  sources,
  { python = defaultPython(), shaderScript = DEFAULT_SHADER_SCRIPT, timeoutMs = SHADER_TIMEOUT_MS, tries = 2 } = {},
) {
  if (!Object.keys(sources).length) return {};
  const input = JSON.stringify(sources);
  for (let attempt = 1; ; attempt++) {
    try {
      return JSON.parse(
        execFileSync(python, [shaderScript, '--shader-sources'], {
          input,
          encoding: 'utf8',
          maxBuffer: 32 * 1024 * 1024,
          timeout: timeoutMs,
          killSignal: 'SIGKILL',
        }),
      );
    } catch (error) {
      // a minifier that never answered (it once sat ten minutes reading its input) is killed and run once more
      if (error.code !== 'ETIMEDOUT' || attempt >= tries) throw error;
      console.warn(`compactShaders: the shader minifier gave no answer in ${timeoutMs / 1000} s; running it again`);
    }
  }
}

/**
 * Minifies a classic (non-module) browser script as an IIFE with esbuild.
 *
 * @param {object} esbuild esbuild module providing `buildSync`.
 * @param {string} contents JavaScript source text.
 * @param {object} [options]
 * @param {string} [options.target='es2022']
 * @returns {string}
 */
export function bundleScript(esbuild, contents, { target = 'es2022' } = {}) {
  return esbuild
    .buildSync({
      stdin: { contents, loader: 'js' },
      bundle: true,
      format: 'iife',
      target,
      minify: true,
      write: false,
    })
    .outputFiles[0].text.trim();
}

/**
 * Minifies every attribute-less `<script>...</script>` block in an HTML document, caching repeated
 * snippets across pages. Module scripts, import maps, and JSON-LD blocks are left untouched.
 *
 * @param {object} esbuild esbuild module providing `buildSync`.
 * @param {string} html HTML document text.
 * @param {Map<string, string>} [cache] Optional cache shared across many HTML pages.
 * @returns {string}
 */
export function bundleInlineScripts(esbuild, html, cache = new Map()) {
  return html.replace(/<script>([\s\S]*?)<\/script>/gi, (_, source) => {
    if (!cache.has(source)) cache.set(source, bundleScript(esbuild, source));
    return '<script>' + cache.get(source) + '</script>';
  });
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const esbuild = createRequire(join(process.cwd(), 'package.json'))('esbuild');
  process.stdout.write(bundleInlineScripts(esbuild, readFileSync(0, 'utf8')));
}
