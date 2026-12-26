/** What rises and runs: combers, torn shades, walls of light, whirlwinds' loads, water from within and from below, a man at his oars. */
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { GB } from '../geometry/builder/builder.js';
import { comber } from '../geometry/land/comber.js';
import { shadeKnot } from '../geometry/props/torn-shade.js';
import { shipLines } from '../geometry/ships/ship-lines.js';
import { MIDSTROKE, oarPorts } from '../geometry/ships/ship-oars.js';
import { SHIP_PRESETS } from '../geometry/ships/ship-presets.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createEnergyBreakers } from '../rendering/effects/energy-breakers.js';
import { createRisingCoils } from '../rendering/effects/rising-coils.js';
import { createRower } from '../rendering/people/rower.js';
import { swarmCoat } from '../rendering/animals/flier-carpet.js';
import { createReefSurf } from '../rendering/water/reef-surf.js';
import { stirredWater } from '../rendering/water/stirred-water.js';
import { createWaterVeil } from '../rendering/water/water-veil.js';

const boundsOf = geometry => {
  geometry.computeBoundingBox();
  return geometry.boundingBox;
};
const made = build => {
  const builder = new GB();
  build(builder);
  const geometry = builder.build();
  assert.ok(geometry.attributes.position.array.every(Number.isFinite));
  return geometry;
};

test('a comber is a metre high along its middle and sinks away at its ends', () => {
  const told = { long: 100, taper: 30, seed: 6 },
    geometry = made(into => comber(into, told)),
    { min, max } = boundsOf(geometry),
    { position } = geometry.attributes;
  assert.ok(max.y > 1 && max.y < 1.2 && min.y > -0.3, `from ${min.y} to ${max.y}`);
  assert.ok(max.z > 49 && max.z < 51 && min.z < -49 && min.z > -51);
  for (let i = 0; i < position.count; i++)
    if (Math.abs(position.getZ(i)) > 49.8) assert.ok(position.getY(i) < 0.05, 'nothing stands at its ends');
  assert.deepEqual(made(into => comber(into, told)).attributes.position.array, position.array, 'the same each time');
  assert.ok(made(into => comber(into, { ...told, step: 4 })).attributes.position.count < position.count / 3);
});

test('a knot of shades has each where it is told, the size it is told', () => {
  const one = boundsOf(made(into => shadeKnot(into))),
    far = boundsOf(made(into => shadeKnot(into, { members: [[10, 0, 1]] }))),
    half = boundsOf(made(into => shadeKnot(into, { members: [[0, 0, 0.5]] })));
  assert.ok(one.max.y > 1.8 && one.max.y < 2.6, `${one.max.y} high`);
  assert.ok(Math.abs(far.max.x - one.max.x - 10) < 1e-4);
  assert.ok(Math.abs(half.max.y - one.max.y / 2) < 1e-4);
});

test('two walls of light run against each other and keep their length however high they stand', () => {
  const { group, material, update } = createEnergyBreakers({ long: 40, high: 9, seed: 4 }),
    [near, back] = group.children,
    { max } = boundsOf(near.geometry);
  assert.equal(group.children.length, 2);
  assert.ok(max.y > 9 && max.y < 16, `${max.y} high`);
  update(0.3, 0.5);
  assert.ok(near.position.x * back.position.x < 0, 'one way and the other');
  assert.equal(near.scale.x * 0.5, 1);
  assert.ok(material.opacity > 0.6 && material.opacity < 0.95);
});

test('a whirlwind’s rings rise, start again at its foot, change to the other shape partway and end where it has filled to', () => {
  const parent = new THREE.Group(),
    shapes = [new THREE.BoxGeometry(), new THREE.BoxGeometry()],
    { rings, update } = createRisingCoils({
      parent,
      shapes,
      material: new THREE.MeshBasicMaterial(),
      count: 4,
      high: 40,
      pace: 0.1,
      stripped: 0.5,
    });
  update(0);
  const seen = () => rings.map(ring => ring.map(({ visible }) => visible));
  assert.deepEqual(seen(), [[true, false], [true, false], [true, false], [false, true]]); // prettier-ignore
  assert.deepEqual(rings.map(ring => ring.find(({ visible }) => visible).position.y), [0, 10, 20, 30]); // prettier-ignore
  update(0, 0.4);
  assert.deepEqual(seen().flat().filter(Boolean).length, 2);
  update(0, 1, true);
  assert.ok(
    seen().every(([first, second]) => !first && second),
    'only the bare ones',
  );
  update(3);
  assert.ok(Math.abs(rings[3].find(({ visible }) => visible).position.y - 2) < 1e-6, 'the highest has begun again');
});

test('sheets of water lie between the bed and the surface, and hide where the bed is dry', () => {
  const ground = (x, z) => 0.1 * z,
    parent = new THREE.Group(),
    { position } = createWaterVeil({ parent, ground, level: 0, area: [-10, -20, 10, 10] }).geometry.attributes;
  assert.equal(parent.children.length, 1);
  for (let i = 0; i < position.count; i++) {
    const [y, bed] = [position.getY(i), ground(position.getX(i), position.getZ(i))];
    if (bed > 0) assert.ok(y < bed, 'under dry ground');
    else if (bed < -0.1) assert.ok(y > bed && y < 0, `${y} over a bed at ${bed}`);
  }
});

test('stirred water foams about its middle, is calm beyond and goes out to the whole of its span', () => {
  const { position, aFlow, aCurrent } = stirredWater({ wide: 4, span: 400, reach: 1.6 }).attributes;
  let wildest = 0;
  for (let i = 0; i < position.count; i++) {
    const far = Math.hypot(position.getX(i), position.getZ(i));
    if (far > 2.2) assert.ok(position.getY(i) === 0);
    if (far > 2.2) assert.equal(Math.hypot(aCurrent.getX(i), aCurrent.getY(i)), 0);
    wildest = Math.max(wildest, aFlow.getZ(i));
  }
  assert.ok(wildest > 0.6);
  assert.equal(Math.max(...position.array), 200);
});

test('a rower goes with his oars: forward and back once a stroke, and where he sat again after it', () => {
  const spec = SHIP_PRESETS.rowingBoat,
    parent = new THREE.Group(),
    ports = oarPorts(spec, shipLines(spec)).slice(0, 2),
    body = new THREE.BoxGeometry(0.4, 1, 0.3);
  body.userData.grip = { hands: [0, 0.6, 0.4] };
  const row = createRower({ parent, geometry: body, material: new THREE.MeshBasicMaterial(), ports }),
    at = phase => {
      row(phase);
      return [...parent.children[0].matrix.elements];
    };
  const [drive, back, again] = [MIDSTROKE - 1, MIDSTROKE + 1, MIDSTROKE - 1 + 2 * Math.PI].map(at);
  assert.notDeepEqual(drive, back);
  drive.forEach((value, i) => assert.ok(Math.abs(value - again[i]) < 1e-6));
});

test('a swarm’s coat may be brighter than its colours and keep a floor in the dark', () => {
  const coat = swarmCoat({ tint: 0xffffff, bright: 2, floor: 0x202020 });
  assert.ok(coat.vertexColors && Math.abs(coat.color.r - 2) < 1e-6 && coat.emissive.getHex() === 0x202020);
});

test('the surf on a reef leaves its lane open and breaks rank by rank', () => {
  const surf = createReefSurf({ material: new THREE.MeshBasicMaterial(), random: mulberry32(9), ranks: 2, combs: 8, lane: 5 }),
    ranks = surf.group.children,
    { array } = ranks[0].geometry.attributes.position;
  assert.equal(ranks.length, 2);
  for (let i = 0; i < array.length; i += 3) assert.ok(Math.abs(array[i]) >= 5 - 1e-4);
  const before = ranks.map(({ position }) => position.z);
  surf.tick(1);
  assert.ok(
    ranks.some(({ position }, i) => position.z < before[i]),
    'it runs in',
  );
  assert.notEqual(ranks[0].position.y, ranks[1].position.y);
});
