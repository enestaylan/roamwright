/**
 * Tests of the guard against misread default values.
 * @module
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { parse } from 'acorn';
import { findDefaultParamShadows, guardDefaultParamScope } from './default-param-guard.mjs';

const parseModule = code => parse(code, { ecmaVersion: 2022, sourceType: 'module' });

test('findDefaultParamShadows detects function-body declarations that collide with default-parameter references', () => {
  const cases = [
    [
      'body destructuring let',
      'import { i } from "./mat.js"; export function f(a = null, t = i.skinned) { let [n, i] = a || [1, 2]; return [n, i, t]; }',
    ],
    ['body const', 'import { i } from "./mat.js"; export function f(a = i.skinned) { const i = 1; return [a, i]; }'],
    ['body var', 'import { i } from "./mat.js"; export function f(a = i.skinned) { var i = 1; return [a, i]; }'],
    ['nested hoisted var', 'import { i } from "./mat.js"; export function f(a = i.skinned) { if (a) { var i = 2; } return [a, i]; }'],
    ['body function decl', 'import { i } from "./mat.js"; export function f(a = i.skinned) { function i() {} return [a, i]; }'],
    ['arrow default param', 'import { m } from "./mat.js"; export const f = (a = m.skinned) => { let m = 1; return [a, m]; };'],
  ];
  for (const [label, code] of cases) {
    const hits = findDefaultParamShadows(parseModule(code));
    assert.equal(hits.length, 1, `expected collision for ${label}`);
  }
});

test('findDefaultParamShadows ignores safe block-scoped loops, earlier parameters, and property keys', () => {
  const safe = `
    import { mats, helper } from "./mat.js";
    export function clean(a, b = a, c = mats.skinned) {
      let result = 0;
      for (let mats = 0; mats < 3; mats++) result += mats;
      if (b) {
        const helper = 1;
        result += helper;
      }
      return [b, c, result, helper];
    }
    export function propOnly(opt = { mats: 1 }) {
      const mats = 2;
      return [opt, mats];
    }
    export function memberProp(x, y = x.skin) {
      const skin = 3;
      return [y, skin];
    }
  `;
  assert.deepEqual(findDefaultParamShadows(parseModule(safe)), []);
});

test('guardDefaultParamScope Rollup output plugin throws on collisions and passes clean chunks', () => {
  const plugin = guardDefaultParamScope();
  const ctx = { parse: parseModule };
  const clean =
    'import { materials } from "./mat.js"; export function build(a = null, mat = materials.skinned) { let [far, near] = a || [1, 2]; return [far, near, mat]; }';
  assert.equal(plugin.renderChunk.call(ctx, clean, { fileName: 'part-ok.js' }), null);

  const colliding =
    'import { i } from "./mat.js"; export function build(a = null, mat = i.skinned) { let [far, i] = a || [1, 2]; return [far, i, mat]; }';
  assert.throws(
    () => plugin.renderChunk.call(ctx, colliding, { fileName: 'part-bad.js' }),
    /Default-parameter scope collision in part-bad\.js: build \(identifier "i"\)/,
  );
});
