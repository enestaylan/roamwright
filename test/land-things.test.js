/** What a land is told by and stands on: a map's window in metres, a trail's wear, its bedded rock, the net of roots over a plain, the name of a place. */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Texture } from 'three';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { createTrailWear } from '../geometry/land/trail-wear.js';
import { rootNet } from '../geometry/plants/root-wall.js';
import { gateFrame, gateInEachWall } from '../geometry/towns/town-frame.js';
import { createNoise } from '../math/numbers/noise.js';
import { mulberry32 } from '../math/numbers/random.js';
import { createMapWindow } from '../math/plane/map-window.js';
import { createStrataRock } from '../rendering/land/strata-rock.js';
import { nearestNamed } from '../runtime/maps/whereabouts.js';

test("a map's window turns its units into the land's metres", () => {
  const { at, anchor, path, metres, upland, range } = createMapWindow(
    { x: 100, y: 40, span: 200 },
    { size: 4000, centre: { x: 500, z: -300 } },
  );
  assert.deepEqual(at(200, 140), [500, -300]);
  assert.deepEqual(anchor(100, 40), { x: -1500, z: -2300 });
  assert.deepEqual(path([[200, 140]]), [[500, -300]]);
  assert.equal(metres(5), 100);
  assert.deepEqual(upland([200, 140, 10, 4, 90, 0.5, { hills: 3 }]), { x: 500, z: -300, rx: 200, rz: 80, h: 90, rough: 0.5, hills: 3 });
  assert.deepEqual(range(3, 120, 1, [200, 140], [210, 140, 0.4]), {
    crest: [
      [500, -300, 1],
      [700, -300, 0.4],
    ],
    wide: 60,
    h: 120,
    rough: 1,
  });
});

test('a tread holds on dry gentle ground and fades on rock, in a bog and at the water', () => {
  const land = { groundAt: (x, z) => (z > 50 ? z * 2 : 0), depthAt: x => (x < 0 ? 0.5 : -5), bogs: [{ x: 40, z: 0, rx: 10, rz: 10 }] },
    wear = createTrailWear(land);
  assert.equal(wear(200, 0), 1);
  assert.equal(wear(200, 90), 0, 'too steep');
  assert.equal(wear(-20, 0), 0, 'under water');
  assert.ok(Math.abs(wear(40, 0) - 0.2) < 1e-9, 'a bog swallows most of it');
});

test('bedded rock is told its beds by height, and is wet at its foot', () => {
  const builder = new GeometryBuilder(),
    grey = [0.4, 0.4, 0.4];
  builder.box(0, 10, 0, 12, 20, 12, grey);
  const palette = Object.fromEntries(['dark', 'light', 'iron', 'shale', 'dust', 'lichen', 'crust', 'snow'].map(name => [name, grey])),
    rockMesh = createStrataRock({ noise: createNoise(4).vnoise, texture: new Texture(), palette }),
    [mesh, dim] = [rockMesh(builder.parts(), { water: 0 }), rockMesh(builder.parts(), { water: 0, shade: 0.5 })],
    { position, aRock, aYY } = mesh.geometry.attributes;
  for (let k = 0; k < position.count; k++) {
    assert.ok(aRock.getX(k) >= 0 && aRock.getX(k) <= 1);
    assert.equal(aRock.getW(k), position.getY(k) > 4 ? 1 : Math.fround(0.3));
  }
  const heights = Array.from({ length: aYY.count }, (_, k) => aYY.getX(k));
  assert.ok(Math.max(...heights) - Math.min(...heights) > 6, 'its beds rise with it');
  assert.ok(mesh.customDepthMaterial && mesh.castShadow);
  assert.notEqual(mesh.material, dim.material);
  assert.equal(rockMesh(builder.parts(), { water: 9 }).material, mesh.material, 'one material to a shade');
});

test('a net of roots lies where it is told and nowhere else', () => {
  const roots = new GeometryBuilder();
  let asked = 0;
  rootNet(roots, {
    count: 6,
    place: random => (asked++ % 2 ? null : [100 + random(), 0]),
    length: [3, 0],
    depth: 0,
    random: mulberry32(2),
    groundAt: () => 0,
  });
  const { position } = roots.parts();
  assert.equal(asked, 6);
  assert.ok(position.length > 0);
  for (let k = 0; k < position.length; k += 3) assert.ok(position[k] > 90 && position[k] < 111);
});

test('an inland town has a gate in the middle of each wall', () => {
  const plan = { half: 60, depth: 200 },
    gates = gateInEachWall(plan.depth).map(gate => gateFrame(plan, gate));
  assert.deepEqual(
    gates.map(({ u, v }) => [u, v]),
    [
      [0, 0],
      [0, 200],
      [-60, 100],
      [60, 100],
    ],
  );
});

test('a place gives its name within its reach, and a region only where no place does', () => {
  const hills = { name: 'the hills', kind: 'region', x: 0, z: 0 },
    port = { name: 'the port', kind: 'city', x: 300, z: 0 },
    well = { name: 'the well', kind: 'spring', x: 320, z: 0, reach: 30 },
    named = (x, z) => nearestNamed([hills, port, well], x, z)?.name;
  assert.equal(named(200, 0), 'the port', 'though the hills lie as near');
  assert.equal(named(318, 0), 'the port', 'the nearer by its own reach');
  assert.equal(named(-500, 0), 'the hills');
  assert.equal(named(0, 5000), undefined);
});
