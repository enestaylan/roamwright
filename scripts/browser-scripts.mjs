// Classic inline script bundling and GLSL shader-source compaction helpers for static world builds.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const defaultPython = () => (existsSync('.venv/bin/python') ? '.venv/bin/python' : 'python3');
const DEFAULT_SHADER_SCRIPT = fileURLToPath(new URL('./build.py', import.meta.url));

/**
 * Compacts `/* glsl *\/` tagged template literals in a map of `{ [filePath]: sourceCode }`
 * by delegating to a Python shader minifier CLI (`--shader-sources` JSON stdin/stdout).
 *
 * @param {Record<string, string>} sources Map of file paths to JS source text.
 * @param {object} [options]
 * @param {string} [options.python] Python executable path.
 * @param {string} [options.shaderScript] Script accepting `--shader-sources` (defaults to `roamwright/scripts/build.py`).
 * @returns {Record<string, string>}
 */
export function compactShaders(sources, { python = defaultPython(), shaderScript = DEFAULT_SHADER_SCRIPT } = {}) {
  if (!Object.keys(sources).length) return {};
  return JSON.parse(
    execFileSync(python, [shaderScript, '--shader-sources'], {
      input: JSON.stringify(sources),
      encoding: 'utf8',
      maxBuffer: 32 * 1024 * 1024,
    }),
  );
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
