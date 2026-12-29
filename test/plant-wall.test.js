import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { plantWall } from '../geometry/props/plant-wall.js';

function grown(words) {
  const builder = new GeometryBuilder(),
    joints = plantWall(builder, words),
    { position, color } = builder.build().attributes,
    span = [0, 1, 2].map(axis => {
      const all = Array.from({ length: position.count }, (_, i) => position.array[i * 3 + axis]);
      return [all.reduce((least, one) => Math.min(least, one)), all.reduce((most, one) => Math.max(most, one))];
    });
  return { joints, span, count: position.count, colors: color.array };
}

test('it grows over its whole board, within its sides and before its back', () => {
  for (const [wide, high] of [
    [3, 2.4],
    [8, 1],
    [1, 4],
  ]) {
    // prettier-ignore
    const { span, joints } = grown({ wide, high });
    assert.ok(span[0][0] > -wide / 2 - 0.12 && span[0][1] < wide / 2 + 0.12, `${span[0]} across`);
    assert.ok(span[1][0] >= -0.05 && span[1][1] > high - 0.1 && span[1][1] < high + 0.35, `${span[1]} up`);
    assert.ok(span[2][0] >= -0.001 && span[2][1] > 0.12 && span[2][1] < 0.5, `${span[2]} deep`);
    assert.ok(joints.middle);
  }
});

test('its kinds, how much of it grows and how long make other walls of it', () => {
  const usual = grown({}),
    thin = grown({ full: 0.4 }),
    moss = grown({ kinds: ['trailing'], grown: 0.5 }),
    wild = grown({ kinds: ['grass', 'fern'], grown: 1.8 });
  assert.ok(thin.count < usual.count * 0.6);
  assert.ok(moss.span[2][1] < usual.span[2][1] && wild.span[2][1] > usual.span[2][1]);
  assert.ok(grown({ detail: 2 }).count < usual.count / 4, 'far off it is made of little');
  assert.deepEqual(grown({}).count, usual.count, 'and the same every time');
  assert.throws(() => grown({ kinds: ['cactus'] }), /There is|there is no plant "cactus"/);
});

test('it is dark in its depth and light at its tips', () => {
  const { colors } = grown({ kinds: ['broad'] }),
    greens = Array.from({ length: colors.length / 3 }, (_, i) => colors[i * 3 + 1]).sort((a, b) => a - b);
  assert.ok(greens[Math.floor(greens.length * 0.9)] > 2 * greens[Math.floor(greens.length * 0.1)]);
});
