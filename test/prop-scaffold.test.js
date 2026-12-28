import assert from 'node:assert/strict';
import { Group, MeshBasicMaterial } from 'three';
import { createDroppingScaffold } from '../rendering/props/dropping-scaffold.js';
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
  const fall = createScaffoldFall(contact.restAngle, height);
  for (const [elapsed, angle] of [
    [0, 0],
    [0.4, fall.at(0.4)],
    [0.7, fall.at(0.7)],
    [fall.seconds, contact.restAngle],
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

test('a scaffold goes over in the time its height gives it, springs up once and reads the same again', () => {
  const rest = 2,
    fall = createScaffoldFall(rest),
    high = createScaffoldFall(rest, 7.2);
  assert.ok(Math.abs(fall.at(-1)) < 1e-6 && Math.abs(fall.at(0)) < 1e-6);
  assert.ok(fall.at(0.4) - fall.at(0.2) > fall.at(0.2));
  assert.ok(Math.abs(fall.at(fall.strikes + 0.005) - rest) < 0.05);
  assert.ok(fall.at(fall.strikes + 0.08) < rest - 0.005, 'up again a little');
  assert.ok(Math.abs(fall.at(fall.seconds) - rest) < 1e-6);
  assert.equal(fall.at(9), fall.at(fall.seconds));
  assert.ok(high.strikes > 1.4 * fall.strikes, `${high.strikes} s for four times the height, ${fall.strikes} s`);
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

test('a dropped scaffold is shown, slides off, lies on its side, and stands again', () => {
  const parent = new Group(),
    scaffold = createDroppingScaffold({ height: 1.6, slide: 0.5, slideSeconds: 0.3, material: new MeshBasicMaterial(), parent }),
    [pivot] = scaffold.group.children;
  assert.equal(scaffold.group.visible, false);
  scaffold.stand();
  scaffold.tick(1);
  assert.equal(pivot.rotation.x, 0, 'it stands until it is let go');
  scaffold.drop();
  scaffold.tick(0.3);
  assert.ok(Math.abs(pivot.position.x - 0.5) < 1e-6 && pivot.rotation.x < 0.05, 'aside first');
  for (let i = 0; i < 300; i++) scaffold.tick(1 / 60);
  assert.ok(pivot.rotation.x > 1, `${pivot.rotation.x}`);
  scaffold.stand();
  assert.equal(pivot.rotation.x, 0);
});
