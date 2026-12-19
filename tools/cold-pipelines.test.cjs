'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { coldPipelines } = require('./cold-pipelines.cjs');

// A stand-in WebGL2 context that keeps the source each shader was given.
function fakeContext() {
  class WebGL2RenderingContext {}
  const C = WebGL2RenderingContext.prototype;
  Object.assign(C, { SHADER_TYPE: 0x8b4f, VERTEX_SHADER: 0x8b31, FRAGMENT_SHADER: 0x8b30 });
  C.getShaderParameter = (shader, what) => (what === 0x8b4f ? shader.type : null);
  C.shaderSource = (shader, text) => (shader.source = text);
  return WebGL2RenderingContext;
}

function install(WebGL2RenderingContext, options) {
  new Function('WebGL2RenderingContext', `(${coldPipelines.toString()})(${JSON.stringify(options)})`)(WebGL2RenderingContext);
}

test('coldPipelines ends each shader main on a test of a uniform named for the run', () => {
  const G = fakeContext();
  install(G, { salt: 4711 });
  const gl = new G();
  const vertex = { type: 0x8b31 },
    fragment = { type: 0x8b30 },
    plain = { type: 0x8b30 };
  gl.shaderSource(vertex, '#version 300 es\nin vec3 position;\nvoid main() {\n  gl_Position = vec4(position, 1.0);\n}\n');
  gl.shaderSource(fragment, 'precision lowp float;void main(void){gl_FragColor=vec4(0.0);}');
  gl.shaderSource(plain, 'no entry point here');
  // the version line stays first; the uniform comes before the renamed main, the new main after it
  assert.match(vertex.source, /^#version 300 es\nin vec3 position;\nuniform highp float uCold4711;\nvoid main_cold_\(\) \{/);
  assert.match(vertex.source, /void main\(\) \{ main_cold_\(\); if \(uCold4711 > 4711\.5\) gl_Position = vec4\(0\.0\); \}\n$/);
  assert.match(fragment.source, /uniform highp float uCold4711;\nvoid main_cold_\(\)\{gl_FragColor=vec4\(0\.0\);\}/);
  assert.match(fragment.source, /if \(uCold4711 > 4711\.5\) discard; \}\n$/);
  assert.equal(plain.source, 'no entry point here');
});
