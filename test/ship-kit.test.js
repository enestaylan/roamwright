import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createShipKit, createShipMeshes, SHIP_PRESETS } from '../index.js';
import { NOWHERE, oneOf } from '../geometry/ship-kit.js';
import { GB } from '../geometry/builder.js';
import { createBuilderFrame } from '../geometry/builder-frame.js';
import { shipLines } from '../geometry/ship-lines.js';
import { MIDSTROKE, loomPoint, oarMatrix, oarPorts, oarPose } from '../geometry/ship-oars.js';
import { YARD_APART, YARD_STOWED } from '../geometry/ship-rig.js';
import { along, course, nearestOn, passage, wayThrough } from '../math/ways.js';
import { mulberry32 } from '../math/random.js';
import { createMoorings } from '../motion/moorings.js';
import { createBoatSailing, openWaterCourse } from '../motion/boat-sailing.js';

test('a split mast pivots at its cut and keeps hull-connected stays separate', () => {
  const kit = createShipKit(),
    { buildShip } = createShipMeshes({ kit }),
    spec = SHIP_PRESETS.threeMaster,
    ship = buildShip(spec, { splitMast: { index: 1, height: 1.1 } }),
    { mast } = ship,
    cut = mast.group.pivot.clone();
  assert.equal(cut.z, spec.masts[1].z);
  assert.equal(cut.y, ship.lines.deck(cut.z) + 1.1);
  assert.equal(mast.stays.parent, ship.group);
  mast.group.rotation.z = -1.25;
  assert.ok(mast.group.localToWorld(cut.clone()).distanceTo(cut) < 1e-9);
  assert.ok(mast.group.localToWorld(cut.clone().add(new THREE.Vector3(0, 2, 0))).x > 1.8);
});

// Every array of a part is finite, whole vertices, and an index (if any) points at them.
function assertPart(name, part) {
  if (!part) return 0;
  const count = part.position.length / 3;
  assert.ok(count > 0 && Number.isInteger(count), name + ': whole vertices');
  for (const value of part.position) assert.ok(Number.isFinite(value), name + ': finite position');
  for (const value of part.normal) assert.ok(Number.isFinite(value), name + ': finite normal');
  assert.equal(part.normal.length, part.position.length, name + ': a normal to each vertex');
  assert.equal(part.color.length, part.position.length, name + ': a colour to each vertex');
  if (part.index) {
    assert.equal(part.index.length % 3, 0, name + ': whole triangles');
    for (const i of part.index) assert.ok(i < count, name + ': index in range');
  } else assert.equal(count % 3, 0, name + ': whole triangles');
  return count;
}

test('every preset builds near and far with nothing passed to the kit', () => {
  const kit = createShipKit();
  for (const [name, spec] of Object.entries(SHIP_PRESETS)) {
    const near = kit.shipParts(spec, { tacks: true, riding: true }),
      far = kit.shipParts(spec, { far: true });
    let nearCount = 0,
      farCount = 0;
    for (const key of ['wood', 'rope', 'set', 'setOther', 'furl', 'glass']) {
      nearCount += assertPart(name + ' near ' + key, near[key]);
      farCount += assertPart(name + ' far ' + key, far[key]);
    }
    assert.ok(near.wood && near.rope, name + ': timber and rope');
    assert.ok(farCount > 0 && farCount < nearCount / 3, name + ': the far hull is light');
    const box = new THREE.Box3().setFromArray(near.wood.position);
    assert.ok(box.max.z - box.min.z > spec.len * 0.9 && box.max.z - box.min.z < spec.len * 1.4, name + ': her length');
  }
});

test('a fleet vessel is indexed, furled and lit, and the same spec builds the same arrays twice', () => {
  const kit = createShipKit();
  const fleet = kit.fleetShipParts(SHIP_PRESETS.cog, false);
  assert.ok(fleet.wood.index && fleet.furl.index && fleet.glass.index);
  for (const key of ['wood', 'rope', 'furl', 'glass']) assertPart('fleet ' + key, fleet[key]);
  const again = createShipKit().shipParts(SHIP_PRESETS.threeMaster);
  assert.deepEqual(kit.shipParts(SHIP_PRESETS.threeMaster).wood.position, again.wood.position);
});

test("a mast's own sail colour dyes its canvas alone, and the vessel's stands for a mast without one", () => {
  const kit = createShipKit(),
    spec = SHIP_PRESETS.threeMaster,
    plain = kit.shipParts(spec),
    same = kit.shipParts({ ...spec, masts: spec.masts.map(m => ({ ...m, sail: spec.sail })) }),
    dyed = kit.shipParts({ ...spec, masts: spec.masts.map((m, i) => (i === 1 ? { ...m, sail: 0x802010 } : m)) });
  assert.deepEqual(same.set.color, plain.set.color, "the vessel's colour given to each mast changes nothing");
  assert.deepEqual(dyed.set.position, plain.set.position, 'the canvas keeps its shape');
  let changed = 0,
    redder = 0;
  for (let i = 0; i < plain.set.color.length; i += 3)
    if (dyed.set.color[i] !== plain.set.color[i]) {
      changed++;
      if (dyed.set.color[i] > dyed.set.color[i + 2]) redder++;
    }
  assert.ok(changed > 0 && changed < plain.set.color.length / 3, "only one mast's canvas changes");
  assert.equal(redder, changed, "it takes the mast's colour");
});

test('a lateen yard is built apart in both poses, and stowed along a boat at rest', () => {
  const kit = createShipKit();
  const yards = kit.lateenYardParts({ ...SHIP_PRESETS.rowingBoat, lateenYard: YARD_APART });
  assert.ok(yards.hoisted.spar && yards.hoisted.rig && !yards.hoisted.sail);
  assert.ok(yards.stowed.spar && yards.stowed.rig && yards.stowed.sail);
  const top = spec => new THREE.Box3().setFromArray(kit.shipParts(spec).wood.position).max.y;
  assert.ok(top({ ...SHIP_PRESETS.rowingBoat, lateenYard: YARD_STOWED }) < top(SHIP_PRESETS.rowingBoat) - 1, 'a stowed yard lies low');
});

test('ships fill a building kit through its frame, which is restored after', () => {
  const kit = createShipKit(),
    frame = createBuilderFrame(),
    builders = { wood: new GB(), trim: new GB(), cloth: new GB(), glass: new GB() };
  for (const gb of Object.values(builders)) gb.M = frame.matrix;
  frame.matrix.makeTranslation(50, 0, 0);
  const before = frame.matrix.clone();
  kit.shipInBuilders(builders, frame.matrix, mulberry32(3), SHIP_PRESETS.cog, 6);
  assert.ok(frame.matrix.equals(before));
  const box = new THREE.Box3().setFromArray(builders.wood.parts(false).position);
  assert.ok(box.min.x > 45 && box.max.x < 55, 'placed by the frame');
  assert.ok(box.max.z - box.min.z < 8, 'scaled to her length');
  assert.ok(builders.cloth.count > 0 && builders.glass.count > 0, 'furled, her riding light hung');
  assert.equal(NOWHERE.add().box(), NOWHERE);
  const tinted = oneOf(SHIP_PRESETS.cog, mulberry32(3));
  assert.notEqual(tinted.hull, SHIP_PRESETS.cog.hull);
  assert.equal(tinted.masts, SHIP_PRESETS.cog.masts);
});

test("a hull's weather pales her side: one of wood black through keeps it dark", () => {
  const kit = createShipKit(),
    black = { ...SHIP_PRESETS.cog, hull: 0x1d1b1e },
    // the mean brightness of her timber's colours above the water
    brightness = spec => {
      const { position, color } = kit.shipParts(spec).wood;
      let sum = 0,
        n = 0;
      for (let i = 0; i < position.length; i += 3)
        if (position[i + 1] > 0.2) {
          sum += color[i] + color[i + 1] + color[i + 2];
          n += 3;
        }
      return sum / n;
    };
  const greyed = brightness(black),
    kept = brightness({ ...black, weather: 0.1 });
  assert.ok(kept < greyed * 0.85, `kept ${kept} against greyed ${greyed}`);
  assert.equal(brightness({ ...black, weather: 1 }), greyed, 'a weather of 1 is the default');
});

test('oars lie on the water at rest and pull through a stroke', () => {
  const spec = SHIP_PRESETS.galley,
    lines = shipLines(spec),
    ports = oarPorts(spec, lines);
  assert.equal(ports.length, spec.oars.n * 2 * spec.oars.banks.length);
  for (const port of ports) {
    for (const key of ['x', 'y', 'z', 'outboard', 'inboard']) assert.ok(Number.isFinite(port[key]));
    const deep = oarPose(port, MIDSTROKE),
      high = oarPose(port, MIDSTROKE + Math.PI);
    assert.ok(Object.values(deep).every(Number.isFinite));
    assert.notDeepEqual(deep, high);
  }
  // An oar turns about its port as one rigid piece, and a rower's hands are on its loom so far in from the port, moving with the stroke.
  const port = ports[ports.length >> 1],
    seats = new THREE.Vector3(port.x, port.y, port.z);
  const hands = {};
  for (const [name, phase] of [
    ['deep', MIDSTROKE],
    ['high', MIDSTROKE + Math.PI],
    ['rest', null],
  ]) {
    const pose = oarPose(port, phase),
      matrix = oarMatrix(port, pose);
    assert.ok(new THREE.Vector3().setFromMatrixPosition(matrix).distanceTo(seats) < 1e-9, `${name}: the oar turns about its port`);
    assert.ok(Math.abs(matrix.determinant() - 1) < 1e-9, `${name}: as a rigid turn`);
    hands[name] = loomPoint(port, pose, 0.4);
    const onTheLoom = new THREE.Vector3(-0.4, 0, 0).applyMatrix4(matrix);
    assert.ok(onTheLoom.distanceTo(new THREE.Vector3(...hands[name])) < 1e-9, `${name}: the hands are 0.4 m in along the loom`);
    assert.ok(hands[name].every(Number.isFinite));
  }
  assert.notDeepEqual(hands.deep, hands.high, 'the hands move with the stroke');
  assert.ok(hands.deep[1] > hands.high[1], 'and are higher when the blade is deepest');
});

test('ways are sampled by distance, wrap round a closed course, and find the nearest point', () => {
  const loop = course([
    [0, 0],
    [100, 0],
    [100, 100],
    [0, 100],
  ]);
  assert.ok(loop.closed && loop.length > 380 && loop.length < 440);
  const out = {};
  along(loop, loop.length + 10, out);
  const wrapped = { ...out };
  along(loop, 10, out);
  assert.ok(Math.abs(wrapped.x - out.x) < 1e-9 && Math.abs(wrapped.z - out.z) < 1e-9);
  const s = nearestOn(loop, out.x, out.z);
  assert.ok(Math.abs(s - 10) < loop.length / 200);
  const road = wayThrough([
    [0, 0],
    [30, 40],
  ]);
  assert.ok(!road.closed && Math.abs(road.length - 50) < 1e-9);
  along(road, 999, out);
  assert.deepEqual([out.x, out.z], [30, 40]);
  const crossing = passage(
    [-10, 0],
    [
      [0, 0],
      [50, 0],
    ],
    [60, 0],
  );
  assert.ok(Math.abs(crossing.length - 50) < 1);
});

test('moorings noted on a worker are moored again by name on the page', () => {
  const kinds = { cog: SHIP_PRESETS.cog, galley: SHIP_PRESETS.galley },
    worker = createMoorings(kinds),
    page = createMoorings({ ...kinds }),
    R = mulberry32(9);
  const done = worker.noteMoorings();
  worker.moor(kinds.cog, 1, 0, 2, 0, 12, R);
  worker.moor(kinds.galley, 5, 0, 6, 1, 18, R, [1, 0]);
  const list = JSON.parse(JSON.stringify(done()));
  assert.deepEqual(
    list.map(([name]) => name),
    ['cog', 'galley'],
  );
  assert.equal(worker.moored.size, 0);
  page.moorAll(list);
  assert.equal(page.moored.get(kinds.galley).berths[0].k, 0.5);
  page.moor(kinds.cog, 0, 0, 0, 0, 12, R);
  assert.equal(page.moored.get(kinds.cog).berths.length, 2);
});

test('a boat with no berth sails her course, heeling to the wind, shown near and hidden far', () => {
  const rng = mulberry32(4),
    c = openWaterCourse(rng, 0, 0, 120, 80, { afloat: (x, z) => Math.hypot(x, z) < 200, middle: [0, 0] });
  assert.ok(c.closed && c.length > 400);
  const kit = createShipKit(),
    meshes = createShipMeshes({ kit }),
    sailing = createBoatSailing({
      isOut: () => true,
      wayOut: () => null,
      wayHome: () => null,
      wind: { x: 1, z: 0, speed: 6 },
      waterLevel: () => 0,
      hoursPerSecond: 0.01,
    });
  const near = meshes.buildShip(SHIP_PRESETS.cog, { tacks: true }),
    far = meshes.buildShip(SHIP_PRESETS.cog, { far: true }),
    g = new THREE.Group();
  g.add(near.group, far.group);
  const boat = { g, near, far, c, i: 0, s: 0, v: 3, top: 3, dir: 1, hold: 0, yaw: null, at: {}, trader: true };
  sailing.add(Object.assign(boat, sailing.keeping(null, c, 3, rng)));
  for (let k = 0; k < 120; k++) sailing.update(1 / 30, k / 30, 0, 0, 1);
  assert.ok(boat.s > 3, 'she has gone along her course');
  assert.ok([g.position.x, g.position.y, g.position.z, g.rotation.x, g.rotation.y, g.rotation.z].every(Number.isFinite));
  assert.ok(g.visible && near.group.visible && !far.group.visible);
  sailing.update(1 / 30, 5, 5000, 5000, 1);
  assert.ok(!g.visible, 'hidden past the far distance');
});

test('ship meshes raise a ship and her pulling oars from the page', async () => {
  const meshes = createShipMeshes({ kit: createShipKit() });
  const ship = await meshes.orderShip(SHIP_PRESETS.galley, { moving: true });
  assert.ok(ship.group.children.length >= 3);
  const oars = meshes.raiseOars(ship.group, SHIP_PRESETS.galley, ship.lines);
  assert.ok(oars && typeof oars.pull === 'function');
  oars.pull(0.4);
  const boat = meshes.buildShip({ ...SHIP_PRESETS.rowingBoat }, { yardApart: true });
  assert.ok(boat.yard && boat.stow);
  const paddedMeshes = createShipMeshes({ kit: createShipKit(), padded: true });
  const paddedShip = paddedMeshes.buildShip(SHIP_PRESETS.galley, { riding: true });
  let checked = 0;
  paddedShip.group.traverse(child => {
    if (!child.isMesh) return;
    assert.equal(child.geometry.attributes.color.itemSize, 3);
    assert.equal(child.geometry.attributes.color.data.stride, 4);
    assert.equal(child.geometry.attributes.normal.itemSize, 4);
    checked++;
  });
  assert.ok(checked >= 3);
});

test('longboat preset builds a shallow double-ended clinker hull with one mast and oar banks', () => {
  const spec = SHIP_PRESETS.longboat;
  assert.ok(spec, 'longboat preset exists');
  assert.equal(spec.stern, 'pointed');
  assert.equal(spec.build, 'clinker');
  assert.equal(spec.masts.length, 1);
  assert.ok(spec.draught < 0.8, 'shallow draught');
  const ports = oarPorts(spec, shipLines(spec));
  assert.equal(ports.length, spec.oars.n * 2, 'oar bank along both sides');
  const meshes = createShipMeshes({ kit: createShipKit() });
  const built = meshes.buildShip(spec, { moving: true });
  const oars = meshes.raiseOars(built.group, spec, built.lines);
  assert.ok(oars && typeof oars.pull === 'function');
  oars.pull(0.3);
});

test('transom hulls emit unit normals everywhere and close clinker stern corners flush with the shell', () => {
  const kit = createShipKit();
  for (const [name, spec] of Object.entries(SHIP_PRESETS)) {
    const lines = shipLines(spec);
    for (const far of [false, true]) {
      const { wood } = kit.shipParts(spec, { far });
      const scale = wood.normal instanceof Int8Array ? 127 : 1;
      const p = wood.position,
        n = wood.normal;
      for (let i = 0; i < p.length; i += 9) {
        if (Math.min(p[i + 2], p[i + 5], p[i + 8]) < lines.L - 0.1) continue;
        const ux = p[i + 3] - p[i],
          uy = p[i + 4] - p[i + 1],
          uz = p[i + 5] - p[i + 2];
        const vx = p[i + 6] - p[i],
          vy = p[i + 7] - p[i + 1],
          vz = p[i + 8] - p[i + 2];
        if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) < 1e-8) continue;
        for (let v = 0; v < 9; v += 3) {
          const len = Math.hypot(n[i + v], n[i + v + 1], n[i + v + 2]) / scale;
          assert.ok(Math.abs(len - 1) < 0.03, `${name} (far=${far}): non-unit stern normal ${len}`);
        }
      }
    }
  }
  // A clinker transom hull's stern corners must meet the side shell at every strake lap without a gap.
  const spec = { ...SHIP_PRESETS.cog, cabin: null, gear: [] };
  const lines = shipLines(spec);
  const { wood } = kit.shipParts(spec);
  const scale = wood.normal instanceof Int8Array ? 127 : 1;
  const thick = 0.012 * spec.beam;
  const rows = spec.strakes * 2;
  for (let j = 0; j <= rows; j++) {
    const v = (Math.floor(j / 2) + (j % 2) * 0.78) / spec.strakes;
    const out = j % 2 === 0 && j > 0 && j < rows ? thick : 0;
    const [fx, fy, fz] = lines.frame(lines.L, v);
    const tx = fx + out;
    let found = false;
    for (let i = 0; i < wood.position.length; i += 3) {
      if (
        Math.abs(wood.normal[i] / scale) < 0.05 &&
        wood.normal[i + 2] / scale > 0.9 &&
        Math.abs(wood.position[i] - tx) < 1e-4 &&
        Math.abs(wood.position[i + 1] - fy) < 1e-4 &&
        Math.abs(wood.position[i + 2] - fz) < 1e-4
      ) {
        found = true;
        break;
      }
    }
    assert.ok(found, `transom corner meets clinker shell at row ${j} (${tx.toFixed(3)}, ${fy.toFixed(3)}, ${fz.toFixed(3)})`);
  }
});
