// A first visit's shaders, on a Mac that has compiled this build before: the Mac's own shader cache would serve them, and the
// page would load as a later visit does. Installed with context.addInitScript(renewShaders, { salt, parallel }) before the page
// loads, this renames main in every shader with the salt (the same work, other text), so that no cache can serve it, and with
// `parallel` asks the driver for parallel shader compile in every shader, as the engine's warm-up does (rendering/compilation-schedule.js).
// The function is handed to the page as text: it must stand on its own, with nothing from this file.
function renewShaders({ salt = 0, parallel = false, directive = '#extension GL_KHR_parallel_shader_compile : enable' } = {}) {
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

// The switches a tool takes for the above, and its other arguments without them:
//   --fresh[=<n>]  every shader made new for each page the tool loads (numbered from <n>, or from the clock), a first visit's
//   --parallel     the driver asked for parallel shader compile in every shader
function renewalFlags(argv) {
  let start;
  const parallel = argv.some(word => word === '--parallel'),
    rest = argv.filter(word => !/^--fresh(=[0-9]+)?$/.test(word) && word !== '--parallel');
  for (const word of argv) {
    const match = /^--fresh(?:=([0-9]+))?$/.exec(word);
    if (match) start = match[1] === undefined ? Date.now() % 1000000 : +match[1];
  }
  return { fresh: start !== undefined, start, parallel, rest };
}

// The salt for the <n>th page a tool loads under --fresh: never one an earlier page of the run had.
const saltFor = (renewal, n) => renewal.start + n;

module.exports = { renewShaders, renewalFlags, saltFor };
