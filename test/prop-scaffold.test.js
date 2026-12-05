import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTimberScaffold, createScaffoldFall, GeometryBuilder, mulberry32 } from '../index.js';

test('scaffold planks meet the authored height, with repeatable geometry and a supported fall', () => {
  const height = 1.8,
    depth = 1.4,
    ladderRun = 0.65;
  function build() {
    const builder = new GeometryBuilder();
    const contact = buildTimberScaffold(builder, { height, depth, ladderRun, random: mulberry32(42) });
    return { contact, parts: builder.parts() };
  }
  const { contact, parts } = build();
  assert.deepEqual(build(), { contact, parts });
  assert.equal(contact.toe, depth / 2 + ladderRun);
  const fall = createScaffoldFall(contact.restAngle);
  for (const [elapsed, angle] of [
    [0, 0],
    [0.4, fall(0.4)],
    [0.7, fall(0.7)],
    [1.15, contact.restAngle],
  ]) {
    let lowest = Infinity,
      highest = -Infinity,
      atDeck = 0;
    for (let vertex = 0; vertex < parts.position.length; vertex += 3) {
      const y = parts.position[vertex + 1],
        z = parts.position[vertex + 2] - contact.toe;
      lowest = Math.min(lowest, y * Math.cos(angle) - z * Math.sin(angle));
      highest = Math.max(highest, y);
      if (Math.abs(y - height) < 0.001) atDeck++;
    }
    assert.ok(Math.abs(lowest) < 0.015, `timber at ${elapsed} s meets the ground: ${lowest}`);
    assert.ok(atDeck > 24, 'deck has a surface at its authored height');
    assert.ok(highest > height + 0.5, 'rails extend above the deck for a handhold');
  }
});

test('scaffold fall accelerates, rebounds once and samples identically on replay', () => {
  const rest = 2,
    angle = createScaffoldFall(rest, 1);
  assert.equal(angle(-1), 0);
  assert.equal(angle(0), 0);
  assert.ok(angle(0.4) - angle(0.2) > angle(0.2));
  assert.equal(angle(0.8), rest);
  assert.ok(angle(0.9) < rest);
  assert.equal(angle(1), rest);
  assert.equal(angle(5), rest);
  assert.equal(angle(0.8), rest);
});
