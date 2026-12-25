// What the tests of the grounds ask of a program: Three's standard shaders with the ground's layers in them.
import assert from 'node:assert/strict';
import * as THREE from 'three';

/** The program of `material`, as `onBeforeCompile` leaves it. */
export function programOf(material) {
  const { vertexShader, fragmentShader } = THREE.ShaderLib.standard,
    shader = { uniforms: {}, vertexShader, fragmentShader, defines: { ...material.defines } };
  material.onBeforeCompile(shader);
  return shader;
}

const withoutComments = text => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

// The text a card compiles: the parts of `#ifdef GROUND_...` and `LAKE_BED` that the program's defines leave in.
function regionsOf(text, defines) {
  const own = new Set([...Object.keys(defines), ...[...text.matchAll(/^\s*#define (GROUND_\w+)/gm)].map(([, name]) => name)]),
    open = [],
    kept = [];
  for (const line of text.split('\n')) {
    const [, word, name] = /^\s*#(ifdef|ifndef|if|else|elif|endif)\b\s*(\w*)/.exec(line) ?? [];
    if (word === 'ifdef' || word === 'ifndef' || word === 'if') {
      const isOurs = word !== 'if' && /^(GROUND_|LAKE_BED|USE_STREETMAP)/.test(name);
      open.push({ isOurs, shown: !isOurs || own.has(name) === (word === 'ifdef') });
    } else if (word === 'else' && open.at(-1).isOurs) open.at(-1).shown = !open.at(-1).shown;
    else if (word === 'endif') open.pop();
    else if (open.every(({ shown }) => shown)) kept.push(line);
  }
  return kept.join('\n');
}

/** Asserts that each uniform the ground's own text reads (`uName`) is declared in the same stage and given to the program. */
export function assertUniformsGiven({ vertexShader, fragmentShader, uniforms, defines }) {
  for (const stage of [vertexShader, fragmentShader]) {
    const text = regionsOf(withoutComments(stage), defines),
      declared = new Set();
    const body = text.replace(/\buniform\s+\w+\s+([^;]+);/g, (_, names) => {
      for (const name of names.split(',')) declared.add(name.trim().replace(/\[.*$/, ''));
      return '';
    });
    for (const [name] of body.matchAll(/\bu[A-Z]\w*/g)) {
      assert.ok(declared.has(name), `${name} is read and not declared`);
      assert.ok(name in uniforms, `${name} is read and not given`);
    }
  }
}

/** Asserts that the text's brackets and its conditions close. */
export function assertBalanced(text) {
  const plain = withoutComments(text);
  for (const [open, close] of ['{}', '()', '[]']) assert.equal(plain.split(open).length, plain.split(close).length, `${open}${close}`);
  assert.equal(plain.match(/^\s*#if/gm).length, plain.match(/^\s*#endif/gm).length);
  assert.ok(!/undefined|NaN|\[object/.test(plain), 'an option left out was written into the text');
}
