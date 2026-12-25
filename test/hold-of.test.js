import assert from 'node:assert/strict';
import test from 'node:test';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { holdOf } from '../geometry/props/hold-of.js';
import { buildThing } from '../geometry/props/thing-kinds.js';

const held = (thing, options) => {
  const into = new GeometryBuilder();
  buildThing(into, thing, options);
  const { attributes, index } = into.build();
  return holdOf(attributes.position.array, index?.array);
};

test('a cup is held round its middle, a goblet by its stem, and what no hand goes round in both arms', () => {
  const cup = held('cup'),
    goblet = held('goblet'),
    jug = held('jug'),
    crate = held('crate');
  assert.ok(cup.grip <= 0.055 && cup.cup.held > 0.02, JSON.stringify(cup));
  assert.ok(goblet.grip < 0.03, JSON.stringify(goblet));
  assert.ok(jug.grip > 0.02 && jug.grip < 0.06, `by its neck, not by what is thin of its handle: ${JSON.stringify(jug)}`);
  assert.ok(crate.twoHanded);
  const [[left], [right]] = crate.carryGrips;
  assert.ok(left < -0.1 && right > 0.1, 'the hands are at its sides');
  assert.ok(crate.carryOffset[2] >= 0.12, 'and it is before the body, not in it');
});
