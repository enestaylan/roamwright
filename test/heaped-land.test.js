// Earth heaped, dug and blown up on a land: ridges, rounds, ramps, a gorge, and a flood that takes them.
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, MeshBasicMaterial, Mesh, BufferGeometry, BufferAttribute } from 'three';
import { GeometryBuilder, createNoise } from '../index.js';
import { gorgeWalls } from '../geometry/land/blind-gorge.js';
import { fileRidgeDecks, topDeck } from '../geometry/land/earth-decks.js';
import { rampRows, ridgeRows } from '../geometry/land/earth-rows.js';
import { reefTone, risenTone, wornTone } from '../geometry/land/earth-tones.js';
import { besideLine, heapedRidge, settleEnds, wanderingLine } from '../geometry/land/heaped-ridges.js';
import { knollRings } from '../geometry/land/knoll.js';
import { knollTopAt, levelOver, lobedOutline } from '../geometry/land/lobed-outline.js';
import { bowlRows, domeRows, flatHillRows, liftedRows } from '../geometry/land/round-earth.js';
import { slumpedRampRows } from '../geometry/land/slumped-ramp.js';
import { plateau } from '../math/numbers/scalar.js';
import { createPosedEarth } from '../rendering/land/posed-earth.js';
import { createCastSwitch } from '../rendering/shadows/cast-switch.js';

const { vnoise: noise } = createNoise(7),
  ground = (x, z) => 0.05 * x + 0.02 * z,
  over = ([x, y, z]) => y - ground(x, z),
  near = (value, wanted, off, what) => assert.ok(Math.abs(value - wanted) <= off, `${what}: ${value}, not ${wanted}`);

test('a ridge rises out of the plain, dies into it at both its ends, and a body stands on its flanks', () => {
  const rows = heapedRidge({ line: [[0, 0], [120, 30], [240, 0]], ground, height: 4, base: 12, noise }), // prettier-ignore
    crests = rows.map(row => over(row[4]));
  assert.ok(Math.max(...crests) > 2 && crests[0] < 1.2 && crests.at(-1) < 1.2, 'low at its ends');
  const breadth = row => Math.hypot(row[0][0] - row.at(-1)[0], row[0][2] - row.at(-1)[2]);
  assert.ok(breadth(rows[0]) < breadth(rows[rows.length >> 1]) * 0.7, 'and drawn in there');
  assert.deepEqual(heapedRidge({ line: [[0, 0], [30, 0]], ground, height: 0.1, base: 5, noise }), [], 'none that would lie as a patch'); // prettier-ignore
  const decks = [],
    links = fileRidgeDecks(rows, decks);
  assert.equal(decks.length, rows.length * 8);
  near(decks[3].y, (links[3].ends[0][0][1] + links[3].ends[1][0][1]) / 2, 1e-9, 'a deck at the height of what is drawn');
});

test('a line beside another is as far off as it is told, and one that wanders keeps near its own', () => {
  assert.deepEqual(besideLine([[0, 0], [10, 0]], 3), [[0, 3], [10, 3]]); // prettier-ignore
  assert.deepEqual(besideLine([[0, 0], [10, 0]], -3, () => 0.5), [[0, -1.5], [10, -1.5]]); // prettier-ignore
  const wandering = wanderingLine([[0, 0], [400, 0]], { noise, off: 5 }); // prettier-ignore
  assert.equal(wandering.length, 51);
  assert.ok(wandering.some(([, z]) => Math.abs(z) > 0.3) && wandering.every(([, z]) => Math.abs(z) <= 5));
  const settled = settleEnds(ridgeRows({ line: [[0, 0], [200, 0]], ground, height: 3, base: 6, across: 5 }), ground); // prettier-ignore
  assert.ok(over(settled[0][2]) < 0 && over(settled.at(-1)[2]) < 0 && over(settled[settled.length >> 1][2]) > 1);
});

test('a barrow, a flat hill, a patch and a bowl follow the ground and go under it at their edge', () => {
  const barrow = domeRows({ x: 5, z: 5, wide: 8, height: 2, ground, stretch: 0.6 });
  near(over(barrow[0][0]), 2, 0.02, 'its middle');
  assert.ok(barrow.at(-1).every(point => over(point) < 0));
  const radius = lobedOutline({ x: 0, z: 0, wide: 20, stretch: 1.5, noise }),
    level = levelOver({ x: 0, z: 0, radius, height: 5, ground }),
    hill = flatHillRows({ x: 0, z: 0, radius, level, ground });
  assert.ok(hill[2].every(([, y]) => y === level) && hill.at(-1).every(point => over(point) < 0));
  assert.ok(radius(0) > radius(Math.PI / 2), 'drawn out along its bearing');
  const lift = (x, z) => plateau(x, 2, 6, 2) * plateau(z, 3, 3, 3),
    patch = liftedRows({ x: [0, 9], z: [0, 6], lift, ground });
  assert.ok(patch[0].every(point => over(point) < 0));
  near(over(patch[2][2]), lift(3, 3), 1e-9, 'lifted within');
  const bowl = bowlRows({ x: 0, z: 0, wide: 6, ground, middle: 0.1, rings: [[0.6, 0.5], [1, -0.2]] }); // prettier-ignore
  assert.equal(bowl.length, 25);
  assert.deepEqual(bowl[0], bowl[24], 'closed');
  near(over(bowl[3][1]), 0.5, 1e-9, 'its rim');
});

test("a knoll's top is where its rings lay it", () => {
  const radius = lobedOutline({ x: 0, z: 0, wide: 40, noise }),
    knoll = { x: 0, z: 0, radius, level: 12, noise },
    { points, parts } = knollRings({ ...knoll, ground }),
    [x, y, z] = points[parts.lastIndexOf('side') + 3][5];
  near(knollTopAt(knoll, x, z), y, 1e-9, 'its top');
  assert.equal(knollTopAt(knoll, 60, 0), null);
  const deck = topDeck({ x: 1, z: 2, wide: 10, stretch: 1.5 }, 12);
  assert.ok(deck.hx > deck.hz && deck.y === 12);
});

test('a slumped ramp begins under its brow, stands over the ground and ends in it', () => {
  const slope = x => Math.max(0, 12 - x * 0.2),
    rows = slumpedRampRows({ from: [0, 0], to: [70, 0], wide: [10, 24], level: [12, 0], ground: slope, noise, along: 28, across: 19 }),
    high = ([x, y]) => y - slope(x);
  assert.ok(high(rows[0][10]) < 0 && high(rows[10][10]) > 0.8 && high(rows.at(-1)[10]) < 0);
  assert.ok(
    rows.every(row => high(row[0]) < 0 && high(row.at(-1)) < 0),
    'its edges under the ground',
  );
});

test('a gorge is walled on both its sides and round its end, and what fell lies along its foot', async () => {
  const plain = (x, z) => (Math.abs(x) < 11 && z > -66 ? 0 : 9),
    rock = new GeometryBuilder(),
    { line, scree } = await gorgeWalls(rock, { line: [[0, 0], [0, -60]], apart: 8, ground: plain, noise }); // prettier-ignore
  assert.ok(rock.count > 500 && line.length === 9);
  const xs = scree.map(row => row[0][0]);
  assert.ok(Math.min(...xs) < -9 && Math.max(...xs) > 9 && Math.min(...scree.map(row => row[0][2])) < -66);
});

test('the colours of earth: a rise is the land at its foot, a ramp is drift at its edges, a reef sand at its foot', () => {
  const flat = () => 0.5,
    land = () => [0.4, 0.4, 0.4],
    rise = risenTone({ earth: 0xff0000, share: 0.5, crest: 4, landAt: land, noise: flat });
  assert.ok(rise(0, 0, 0, 0)[0] === rise(0, 0, 0, 0)[1] && rise(0, 0, 0, 4)[0] > rise(0, 0, 0, 4)[1]);
  const ramp = wornTone({ earth: 0x808080, worn: 0x000000, drift: 0xffffff, across: 20, noise: flat });
  assert.ok(ramp(0, 0, 0, 10)[0] < ramp(0, 0, 0, 3)[0] && ramp(0, 0, 0, 3)[0] < ramp(0, 0, 0, 0)[0]);
  const reef = reefTone({ level: 10, noise: flat });
  assert.notDeepEqual(reef(0, 0, 0, 'sand', 0, 0), reef(0, 5, 0, 'side', 0.5, 0));
});

test('a rising water takes a ramp and a ridge with their decks, and gives them back', () => {
  const slope = x => Math.max(0, 8 - x * 0.2),
    earth = createPosedEarth(slope),
    group = new Group(),
    decks = [],
    line = [[30, -20], [30, 20]], // prettier-ignore
    rows = ridgeRows({ line, ground: slope, height: 2, base: 4, across: 5 }),
    meshOf = ({ position }) => {
      const geometry = new BufferGeometry().setAttribute('position', new BufferAttribute(position, 3));
      geometry.computeBoundingSphere();
      return new Mesh(geometry);
    };
  earth.take('ramp', [rampRows({ from: [0, 0], to: [40, 0], wide: [8, 14], level: [8.5, 0.2], ground: slope })], () => [1, 1, 1]);
  const [ramp] = earth.mesh({ ramp: new MeshBasicMaterial() }, group),
    ridge = earth.ridges([rows], meshOf, { links: fileRidgeDecks(rows, decks) }),
    top = mesh => Math.max(...mesh.geometry.attributes.position.array.filter((_, i) => i % 3 === 1)),
    [dryRamp, dryRidge, deck] = [top(ramp), top(ridge), decks.find(({ y }) => y > 3)],
    stood = deck.y;
  earth.at(20);
  assert.ok(top(ridge) < dryRidge - 1 && top(ramp) < dryRamp && deck.y < 1, 'taken');
  earth.at(-100);
  assert.ok(
    Math.abs(top(ridge) - dryRidge) < 1e-5 && Math.abs(top(ramp) - dryRamp) < 1e-5 && Math.abs(deck.y - stood) < 1e-9,
    'given back',
  );
});

test('broad casters follow the level, and what is hung under a watched root later does too', () => {
  let high = false;
  const casters = createCastSwitch({ casts: () => high }),
    hill = casters.mesh(new Mesh()),
    root = casters.under(new Group()),
    [tent, rug] = [new Mesh(), new Mesh()];
  tent.castShadow = true;
  root.add(tent, rug);
  assert.deepEqual(
    [hill, tent, rug].map(mesh => mesh.castShadow),
    [false, false, false],
  );
  high = true;
  casters.changed();
  assert.deepEqual(
    [hill, tent, rug].map(mesh => mesh.castShadow),
    [true, true, false],
  );
});
