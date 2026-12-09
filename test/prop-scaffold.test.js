import assert from 'node:assert/strict';
import test from 'node:test';
import { buildPoleScaffold, buildTimberScaffold, createScaffoldFall, GeometryBuilder, mulberry32 } from '../index.js';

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

test('pole scaffold builds repeatable multi-tier wall scaffolding and seats each pole on sampled ground', () => {
  const slope = (x, z) => 0.25 * x + 0.1 * z;
  const run = () => {
    const builder = new GeometryBuilder();
    buildPoleScaffold(builder, {
      axis: 'x',
      x: 4,
      z: -2,
      length: 10,
      depth: 2.2,
      bays: 3,
      baseAt: slope,
      poleHeight: 8,
      poleSpread: 1.5,
      levels: 3,
      deckSpacing: 2.5,
      random: mulberry32(19),
    });
    return builder.parts();
  };
  const first = run();
  assert.deepEqual(run(), first);
  assert.ok(first.position.length > 0, 'emits pole and deck vertices');

  const wall = new GeometryBuilder();
  buildPoleScaffold(wall, {
    axis: 'z',
    along: [-5.2, -2.6, 0, 2.6, 5.2],
    across: [10, 11.6],
    baseY: 1,
    poleHeight: 15,
    poleSpread: 2,
    decks: [5.6, 10.2, 14.8],
    deckCenter: [10.8, 0],
    deckWidth: 2,
    deckDepth: 11,
    random: mulberry32(23),
  });
  let lowest = Infinity,
    highest = -Infinity;
  const pos = wall.parts().position;
  for (let i = 1; i < pos.length; i += 3) {
    lowest = Math.min(lowest, pos[i]);
    highest = Math.max(highest, pos[i]);
  }
  assert.ok(Math.abs(lowest - 1) < 1e-4, `poles rest on baseY: ${lowest}`);
  assert.ok(highest >= 16 && highest <= 18.01, `poles rise above top deck: ${highest}`);
});
