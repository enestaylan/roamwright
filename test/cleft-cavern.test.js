import assert from 'node:assert/strict';
import test from 'node:test';
import { CapsuleGeometry, MeshBasicMaterial, SphereGeometry } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { cleftCavern, layCavernSkin } from '../geometry/rooms/cleft-cavern.js';
import { createSprayStain } from '../geometry/land/spray-stain.js';
import { breakBody, layPiece } from '../geometry/people/broken-body.js';
import { setVeinCrystals, strewCrystals } from '../geometry/props/small-crystals.js';
import { createLedgedMass } from '../math/land/ledged-mass.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createBeddedMesh } from '../rendering/land/bedded-mesh.js';

const floorAt = (x, z) => x * 0.05 - z * 0.02,
  cave = cleftCavern({ x: 4, z: -9, wide: 8, deep: 9, high: 4, floorAt, seed: 5 }),
  corner = ({ position }, i) => position.slice(i * 3, i * 3 + 3);

test('a cavern is closed all round but for its cleft, whose sides meet both skins', () => {
  // each edge of the skins and the sides together is shared by two triangles, but for the ragged foot in the ground and the last row at the top
  const edges = new Map(),
    key = point => point.map(value => value.toFixed(4)).join();
  for (const skin of [cave.inside, cave.outside, cave.sides])
    for (let t = 0; t < skin.index.length; t += 3)
      for (let i = 0; i < 3; i++) {
        const pair = [key(corner(skin, skin.index[t + i])), key(corner(skin, skin.index[t + ((i + 1) % 3)]))];
        edges.set(pair.join('|'), pair);
      }
  let open = 0;
  for (const [a, b] of edges.values()) {
    if (a === b || edges.has(`${b}|${a}`)) continue;
    const [x, y, z] = a.split(',').map(Number),
      up = y - floorAt(x, z);
    if (up > 0.1 && up < 3.6) open++;
  }
  assert.equal(open, 0);
});

test('a cavern stands on the ground, is as high as it was told, and is walked into through its cleft alone', () => {
  const { position } = cave.inside;
  let top = 0;
  for (let i = 0; i < position.length; i += 3) top = Math.max(top, position[i + 1] - floorAt(position[i], position[i + 2]));
  assert.ok(top > 3.5 && top < 4.6, `${top}`);
  assert.equal(cave.base, floorAt(4, -9));
  assert.ok(cave.roofAt(4, -9) > 3 && cave.roofAt(4, 9) === null);
  const barred = (x, z) => cave.solids.some(solid => Math.hypot(solid.x - x, solid.z - z) < solid.r);
  assert.ok(!barred(4, -9 + 4.5 + 1) && barred(4, -9 - 4.5 - 1) && barred(4 + 5, -9));
});

test('a skin is written smooth, facing out of the rock', () => {
  const builder = new GeometryBuilder();
  layCavernSkin(builder, cave.inside, () => [0.1, 0.2, 0.3]);
  const { position, normal, color } = builder.mesh(new MeshBasicMaterial()).geometry.attributes;
  let inward = 0;
  for (let i = 0; i < position.count; i++)
    if ((position.getX(i) - 4) * normal.getX(i) + (position.getZ(i) + 9) * normal.getZ(i) < 0.05) inward++;
  assert.ok(inward > position.count * 0.95);
  assert.ok(Math.abs(color.getZ(0) - 0.3) < 0.01);
});

test('crystals sit in the veins of a face, and thin to the edge of a patch', () => {
  const placed = [],
    sink = { add: (_, __, matrix) => placed.push(matrix.elements.slice(12, 15)) },
    crystals = { shape: createUnitShapes().pyr, random: mulberry32(3) };
  setVeinCrystals(sink, cave.inside, { ...crystals, count: 60 });
  assert.equal(placed.length, 60);
  placed.length = 0;
  strewCrystals(sink, { ...crystals, x: 7, wide: 8, groundAt: () => 2 });
  assert.ok(placed.length > 300 && placed.length <= 480);
  for (const [x, y, z] of placed) assert.ok(Math.hypot(x - 7, z) <= 4 && y < 2 && y > 1.8);
  const within = radius => placed.filter(([x, , z]) => Math.hypot(x - 7, z) < radius).length;
  assert.ok(within(2) / 4 > (placed.length - within(3)) / 7); // to a square metre
});

test('what was flung reaches no farther than it went, and stains the floor near by alone', () => {
  const paint = createSprayStain({ from: [0, 1.4, 0], reach: 3 }),
    shares = reach => Array.from({ length: 400 }, (_, i) => paint.on(Math.sin(i) * reach, 1.4 + (i % 9) * 0.1, Math.cos(i) * reach));
  for (const share of shares(1)) assert.ok(share >= 0 && share <= 1);
  assert.ok(shares(1).some(share => share > 0.5));
  assert.equal(paint.under(20, 0), 0);
});

test('a ledged mass rises within its outline and nowhere else, in steps', () => {
  const riseAt = createLedgedMass({ x: 10, wide: 60, deep: 30, high: 17, seed: 2 });
  assert.equal(riseAt(10, 40), 0);
  assert.ok(riseAt(10, 0) > 11 && riseAt(10, 0) < 22);
  let level = 0;
  for (let z = 0; z < 20; z += 0.1) if (Math.abs(riseAt(10, z) - riseAt(10, z + 0.1)) < 0.12) level++;
  assert.ok(level > 80, `${level}`); // shelves, not a slope
});

test('a body is cut by its rule and each piece laid on the ground on its back', () => {
  const body = new CapsuleGeometry(0.3, 1.2, 8, 16).translate(0, 0.9, 0),
    pieces = breakBody(body, (x, y) => (y > 1.4 ? 'head' : 'trunk')),
    builder = new GeometryBuilder();
  assert.deepEqual(Object.keys(pieces).sort(), ['head', 'trunk']);
  assert.equal(pieces.head.position.length + pieces.trunk.position.length, body.index.count * 3);
  layPiece(builder, pieces.trunk, { x: 5, y: 2, pivot: [0, 0.7, 0], crushed: { above: 0.7, to: 0.3 }, torn: [{ at: [0, 1.4, 0] }] });
  const { geometry } = builder.mesh(new MeshBasicMaterial());
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox;
  assert.ok(Math.abs(min.y - 2) < 0.02 && max.y < 2.65 && max.z - min.z > 1.2 && min.x > 4.5);
  // a piece that nothing crushed keeps its thickness
  const whole = new GeometryBuilder();
  layPiece(whole, pieces.head, { pivot: [0, 1.5, 0] });
  const head = whole.mesh(new MeshBasicMaterial()).geometry;
  head.computeBoundingBox();
  assert.ok(head.boundingBox.min.y > -0.02 && head.boundingBox.max.y > 0.3);
});

test('a bedded mesh tells the material which bed each corner is in', () => {
  const [material, depth] = [new MeshBasicMaterial(), new MeshBasicMaterial()],
    mesh = createBeddedMesh(new SphereGeometry(2), { material, depth }, (x, y) => ({ bed: y, clear: y * 9 }), { casts: true }),
    { position, aRock, aYY } = mesh.geometry.attributes;
  assert.ok(mesh.castShadow && mesh.receiveShadow && mesh.customDepthMaterial === depth);
  for (let i = 0; i < position.count; i++) {
    assert.equal(aYY.getX(i), position.getY(i));
    assert.ok(aRock.getW(i) >= 0 && aRock.getW(i) <= 1);
  }
});
