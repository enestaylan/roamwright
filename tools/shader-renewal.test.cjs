'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { loadRenewShaders, renewalFlags, saltFor } = require('./shader-renewal.cjs');

let renewShaders;
test.before(async () => {
  renewShaders = await loadRenewShaders();
});

const DIRECTIVE = '#extension GL_KHR_parallel_shader_compile : enable',
  BODY = 'precision highp float;\nvoid main() {\n  gl_Position = vec4(0.0);\n}\n',
  RENAME = '\n#undef main\nvoid main() { main_9(); }\n';

// The function is handed to a page as text, and must stand on its own there: it is run from its own text, as a page would run
// it, with the page's globals and nothing from this file. Anything it takes from this file's scope throws here, as it would there.
function installed(options, sameClass = false) {
  const handed = [];
  class Context {
    shaderSource(shader, text) {
      handed.push([shader, text]);
    }
  }
  class Legacy extends Context {}
  const window = sameClass
    ? { WebGL2RenderingContext: Context, WebGLRenderingContext: Context } // installed to one class under both names
    : { WebGL2RenderingContext: Context, WebGLRenderingContext: Legacy };
  new Function('window', 'globalThis', 'options', `return (${renewShaders.toString()})(options)`)(window, globalThis, options);
  return { handed, gl: new Context(), legacy: new Legacy() };
}
// What the driver was handed for each shader handed so far, in order.
const texts = handed => handed.map(([, text]) => text);

test('with a salt every shader has its main under a new name, and the rest of it is untouched', () => {
  const { handed, gl } = installed({ salt: 9 });
  gl.shaderSource({}, '#version 300 es\n' + BODY);
  const comments = '/* a\n   note */\n// another\n';
  gl.shaderSource({}, comments + '#version 300 es\n' + BODY);
  gl.shaderSource({}, BODY);
  gl.shaderSource({}, 'uniform float uA;\n'); // a shader with no main of its own
  assert.deepEqual(texts(handed), [
    '#version 300 es\n#define main main_9\n' + BODY + RENAME,
    comments + '#version 300 es\n#define main main_9\n' + BODY + RENAME,
    '#define main main_9\n' + BODY + RENAME,
    'uniform float uA;\n',
  ]);
});

test('with parallel asked for, the directive stands where only a directive may, once, in a shader of either context', () => {
  const { handed, gl, legacy } = installed({ parallel: true });
  gl.shaderSource({}, '#version 300 es\n' + BODY);
  gl.shaderSource({}, '/* first */\n' + BODY);
  legacy.shaderSource({}, BODY);
  legacy.shaderSource({}, '#version 300 es\n#extension GL_KHR_parallel_shader_compile : disable\n' + BODY);
  assert.deepEqual(texts(handed), [
    '#version 300 es\n' + DIRECTIVE + '\n' + BODY,
    '/* first */\n' + DIRECTIVE + '\n' + BODY,
    DIRECTIVE + '\n' + BODY,
    '#version 300 es\n#extension GL_KHR_parallel_shader_compile : disable\n' + BODY, // as its author wrote it
  ]);
});

test('both together: the version line, then the directive, then the renaming, then the shader', () => {
  const { handed, gl } = installed({ salt: 4, parallel: true });
  gl.shaderSource({}, '#version 300 es\n' + BODY);
  assert.equal(
    texts(handed)[0],
    '#version 300 es\n' + DIRECTIVE + '\n#define main main_4\n' + BODY + '\n#undef main\nvoid main() { main_4(); }\n',
  );
});

test('asked for nothing, the shaders are handed on as they came, and what is not text is left for the driver to refuse', () => {
  const { handed, gl } = installed();
  gl.shaderSource({}, BODY);
  gl.shaderSource({}, null);
  assert.deepEqual(texts(handed), [BODY, null]);
});

test('a tool can read back what was handed to the driver for a shader', () => {
  const { gl } = installed({ salt: 4, parallel: true });
  const shader = {};
  gl.shaderSource(shader, '#version 300 es\n' + BODY);
  assert.equal(
    globalThis.renewedShaderSource(shader),
    '#version 300 es\n' + DIRECTIVE + '\n#define main main_4\n' + BODY + '\n#undef main\nvoid main() { main_4(); }\n',
  );
  assert.equal(globalThis.renewedShaderSource({}), undefined);
});

test('installed twice to one context, a shader is still renewed once', () => {
  const { handed, gl } = installed({ salt: 4, parallel: true }, true);
  gl.shaderSource({}, '#version 300 es\n' + BODY);
  assert.equal(
    texts(handed)[0],
    '#version 300 es\n' + DIRECTIVE + '\n#define main main_4\n' + BODY + '\n#undef main\nvoid main() { main_4(); }\n',
  );
});

test("the switches are told from a tool's own arguments, and every page under --fresh has a salt of its own", () => {
  assert.deepEqual(renewalFlags(['3', 'place/harbour', '']), {
    fresh: false,
    start: undefined,
    parallel: false,
    rest: ['3', 'place/harbour', ''],
  });
  const clock = renewalFlags(['--parallel', '--fresh', '3', '']);
  assert.equal(clock.fresh, true);
  assert.equal(clock.parallel, true);
  assert.deepEqual(clock.rest, ['3', '']);
  assert.ok(Number.isInteger(clock.start) && clock.start >= 0);
  assert.deepEqual(renewalFlags(['--fresh=41', 'place/harbour', '--parallel']), {
    fresh: true,
    start: 41,
    parallel: true,
    rest: ['place/harbour'],
  });
  assert.notEqual(saltFor(clock, 0), saltFor(clock, 1));
  assert.equal(saltFor({ start: 41 }, 2), 43);
});
