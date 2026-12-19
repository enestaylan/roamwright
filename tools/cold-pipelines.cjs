'use strict';
/**
 * A first visit's driver cache, on any run: an init script that makes every shader the page compiles new to the driver.
 *
 * A native pipeline (Metal's, through ANGLE) is built at its first draw, and the driver keeps what it built in a cache that
 * outlives the browser: on a machine that has drawn the same shaders before, the build takes a millisecond; on a first visit,
 * 20 to 120 ms of the GPU process waiting on the system's shader compiler. A frame-hold audit on a warm cache misses every
 * hold a first visit has, and one on a shared machine sees them come and go with what other browsers left in the cache.
 * With `coldPipelines` each shader's `main` is wrapped so that it ends on a test of a uniform named for this run against a
 * number of this run, which the compiler cannot drop: no shader of the run is one the driver has met. What is drawn does not
 * change (the uniform is never set, so the test never passes).
 *
 * @module
 */

/**
 * Init script (`context.addInitScript(coldPipelines, { salt })`): wraps `shaderSource` so each vertex and fragment shader
 * the page compiles ends its `main` on a test of `uCold<salt>`.
 *
 * @param {{ salt: number }} options A whole number, different on each run.
 */
function coldPipelines({ salt }) {
  const C = WebGL2RenderingContext.prototype;
  const source = C.shaderSource;
  const name = `uCold${salt}`;
  C.shaderSource = function (shader, text) {
    const at = typeof text === 'string' ? text.search(/\bvoid\s+main\s*\(\s*(void)?\s*\)/) : -1;
    if (at < 0) return source.call(this, shader, text);
    const vertex = this.getShaderParameter(shader, this.SHADER_TYPE) === this.VERTEX_SHADER;
    const end = vertex ? 'gl_Position = vec4(0.0);' : 'discard;';
    const salted =
      text.slice(0, at) +
      `uniform highp float ${name};\n` +
      text.slice(at).replace(/\bvoid\s+main\s*\(\s*(void)?\s*\)/, 'void main_cold_()') +
      `\nvoid main() { main_cold_(); if (${name} > ${salt}.5) ${end} }\n`;
    return source.call(this, shader, salted);
  };
}

module.exports = { coldPipelines };
