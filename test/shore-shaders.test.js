import assert from 'node:assert/strict';
import test from 'node:test';
import { SHORE_GLSL } from '../rendering/water/sea-shaders.js';
import { LAKE_SHORE, SEA_CLIFF_FOOT, SEA_SHINGLE, lakeShore } from '../rendering/water/shore-shaders.js';

const balanced = (text, open, close) => text.split(open).length === text.split(close).length;

test('a lake shore lies at its water level, in its own colours, and only where it is open', () => {
  const text = lakeShore({ level: 12, palette: { stone: [0.5, 0.25, 0.125] }, open: '1.0 - paved' });
  assert.match(text, /vWP\.y - 12\.0;/);
  assert.match(text, /vec3\(0\.5, 0\.25, 0\.125\)/);
  assert.ok(text.includes(`vec3(${LAKE_SHORE.mud.join(', ')})`), 'colours not given keep their default');
  assert.match(text, /\(1\.0 - paved\)/);
  for (const name of ['shoreGloss', 'shoreDamp']) assert.match(text, new RegExp(`float .*${name} = 0\\.0`));
});

test('the sea beach lays its shingle before the swash wets it, and the cliff foot after', () => {
  const shingle = SHORE_GLSL.indexOf(SEA_SHINGLE),
    wet = SHORE_GLSL.indexOf('float wet ='),
    foot = SHORE_GLSL.indexOf(SEA_CLIFF_FOOT);
  assert.ok(shingle > 0 && shingle < wet && wet < foot);
});

test('the shore texts are whole', () => {
  for (const text of [SHORE_GLSL, lakeShore({ level: 0 })]) {
    assert.ok(balanced(text, '{', '}') && balanced(text, '(', ')'));
    assert.ok(!/undefined|NaN/.test(text));
  }
});
