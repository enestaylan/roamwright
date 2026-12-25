import assert from 'node:assert/strict';
import test from 'node:test';
import { garmentShader } from '../rendering/materials/garment-material.js';
import { DEFAULT_LIVING_LOOK, livingSurface } from '../rendering/materials/living-surface.js';

test('skin, coats and cloth keep their looks in one table a caller may override', () => {
  const plain = livingSurface(),
    pale = livingSurface({ look: { skinRough: 0.41, through: [0.5, 0.2, 0.1] } });
  assert.match(plain.skin, /gThrough = flesh \* vec3\(0\.27/);
  assert.match(pale.skin, /gThrough = flesh \* vec3\(0\.5/);
  assert.match(pale.roughness, /0\.4100/);
  const [red, green, blue] = DEFAULT_LIVING_LOOK.through;
  assert.ok(red > green && green > blue, 'light goes farthest through skin in red');
});

test('every light of the garment material passes through the living surface, whichever way the host gives its normal', () => {
  const own = garmentShader(),
    given = garmentShader({ facing: 'vLN' });
  for (const stages of [own, given]) {
    assert.match(stages.color, /#undef RE_Direct\n#define RE_Direct/);
    // a preprocessor line must stand alone on its own
    for (const line of stages.color.split('\n')) if (line.includes('#')) assert.match(line.trim(), /^#/);
    assert.match(stages.declarations, /void livingLight/);
  }
  assert.match(own.color, /cross\(dFdx\(vL\), dFdy\(vL\)\)/);
  assert.match(given.color, /abs\(vLN\)/);
});
