/**
 * A first visit's shaders, on a browser that has compiled this build before: its shader cache would serve them, and the page would
 * load as a later visit does. Installed before the world loads, this renames main in every shader with the salt (the same work, other
 * text), so that no cache can serve it, and with `parallel` asks the driver for parallel shader compilation. The function must stand
 * on its own with nothing from this module: Playwright tools also inject its source into a page.
 *
 * ```js
 * renewShaders({ salt: Date.now() % 1e6 }); // before the world loads
 * ```
 *
 * @level part
 * @need a first visit's compiling measured again on a browser that knows the page
 * @module
 */

/**
 * Make every subsequently submitted shader unique to this visit and optionally request parallel compilation.
 *
 * @param {object} [options]
 * @param {number} [options.salt=0] Text added to each shader's renamed main function; zero leaves its name unchanged.
 * @param {boolean} [options.parallel=false] Add the parallel-compile extension directive to every shader.
 * @param {string} [options.directive] Extension directive used when `parallel` is true.
 */
export function renewShaders({ salt = 0, parallel = false, directive = '#extension GL_KHR_parallel_shader_compile : enable' } = {}) {
  // Puts a line where only a directive may stand: after the shader's first line when that is #version (comments and white space
  // may come before it), or first.
  function afterLeadingLines(text, line) {
    const match = /^((?:\s|\/\/[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)*)(#version\b[^\n]*(?:\n|$))?/.exec(text);
    return match[0] + line + '\n' + text.slice(match[0].length);
  }
  // The shader with its main under a name carrying the salt, and a new main that calls it.
  function renamed(text) {
    if (!/void\s+main\s*\(\s*\)/.test(text)) return text;
    const named = afterLeadingLines(text, `#define main main_${salt}`);
    return named + `\n#undef main\nvoid main() { main_${salt}(); }\n`;
  }
  // What was handed to the driver for a shader, for a tool to read back (programs.cjs).
  const handed = new WeakMap();
  globalThis.renewedShaderSource = shader => handed.get(shader);
  for (const Context of [window.WebGL2RenderingContext, window.WebGLRenderingContext]) {
    if (!Context?.prototype.shaderSource || Context.prototype.shaderSource.renews) continue; // once to a context
    const source = Context.prototype.shaderSource;
    Context.prototype.shaderSource = function (shader, text) {
      if (typeof text !== 'string') return source.call(this, shader, text);
      if (salt) text = renamed(text);
      if (parallel && !text.includes('GL_KHR_parallel_shader_compile')) text = afterLeadingLines(text, directive);
      handed.set(shader, text);
      return source.call(this, shader, text);
    };
    Context.prototype.shaderSource.renews = true;
  }
}
