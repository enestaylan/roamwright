import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createShipKit, createShipMeshes, SHIP_PRESETS } from '../index.js';
import { oneOf } from '../geometry/ships/ship-kit.js';
import { assemble } from '../geometry/builder/assemble.js';
import { anchor } from '../geometry/ships/ship-fittings.js';
import { shipRecipe } from '../geometry/ships/ship-recipe.js';
import { HALF_TURN, NOWHERE } from '../geometry/ships/ship-vessel.js';
import { GB } from '../geometry/builder/builder.js';
import { createKitFrame } from '../geometry/towns/house-kit-frame.js';
import { createBuilderFrame } from '../geometry/builder/builder-frame.js';
import { shipLines } from '../geometry/ships/ship-lines.js';
import { createOarBank, MIDSTROKE, loomPoint, oarMatrix, oarPorts, oarPose } from '../geometry/ships/ship-oars.js';
import { TIMBER_MARKS, TimberBuilder } from '../geometry/ships/ship-timber.js';
import { YARD_APART, YARD_STOWED } from '../geometry/ships/ship-lateen.js';
import { along, course, nearestOn, passage, wayThrough } from '../math/plane/ways.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { hullDimensions, hullPeriods } from '../motion/ships/hull-hydrostatics.js';
import { createMoorings } from '../motion/ships/moorings.js';
import { createBoatSailing, openWaterCourse } from '../motion/ships/boat-sailing.js';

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
    builders = { timber: new TimberBuilder(), trim: new GB(), cloth: new GB(), glass: new GB() };
  for (const gb of Object.values(builders)) gb.M = frame.matrix;
  frame.matrix.makeTranslation(50, 0, 0);
  const before = frame.matrix.clone();
  kit.shipInBuilders(builders, frame.matrix, mulberry32(3), SHIP_PRESETS.cog, 6);
  assert.ok(frame.matrix.equals(before));
  const box = new THREE.Box3().setFromArray(builders.timber.parts(false).position);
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

test('moorings noted on a worker are moored again by the names of their kinds on the page', () => {
  const kinds = createKindList(),
    lugger = { ...SHIP_PRESETS.cog, len: 18 };
  defineKind('ship', 'lugger', lugger, { list: kinds });
  const worker = createMoorings({ kinds }),
    page = createMoorings({ kinds }),
    R = mulberry32(9),
    done = worker.noteMoorings();
  worker.moor('lugger', 1, 0, 2, 0, 12, R);
  worker.moor(SHIP_PRESETS.galley, 5, 0, 6, 1, 18, R, [1, 0]);
  const list = JSON.parse(JSON.stringify(done()));
  assert.deepEqual(
    list.map(([name]) => name),
    ['lugger', 'galley'],
  );
  assert.equal(worker.moored.size, 0);
  page.moorAll(list);
  assert.equal(page.moored.get('galley').berths[0].k, 0.5);
  page.moor(lugger, 0, 0, 0, 0, 12, R); // her row is her kind's own: one fleet with those told by the name
  assert.equal(page.moored.get('lugger').berths.length, 2);
  assert.throws(() => page.moor('luger', 0, 0, 0, 0, 12, R), /no ship "luger"\. Did you mean "lugger"/);
});

test('a boat with no berth sails her course, heeling to the wind, shown near and hidden far', () => {
  const rng = mulberry32(4),
    c = openWaterCourse(rng, { cx: 0, cz: 0, rx: 120, rz: 80, afloat: (x, z) => Math.hypot(x, z) < 200, middle: [0, 0] });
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
  const boat = {
    g,
    near,
    far,
    c,
    i: 0,
    s: 0,
    v: 3,
    top: 3,
    dir: 1,
    hold: 0,
    yaw: null,
    at: {},
    hull: hullPeriods(hullDimensions(SHIP_PRESETS.cog)),
    trader: true,
  };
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
  // the strakes narrow toward the stern as her side does (ship-lines.js, strakes), and the transom's boards end on the same heights
  const heightAt = lines.strakes(lines.L);
  for (let k = 0; k <= spec.strakes; k++) {
    const corner = lines.frame(lines.L, lines.uAt(lines.L, heightAt(k / spec.strakes)));
    let onTransom = false,
      onSide = false;
    for (let i = 0; i < wood.position.length; i += 3) {
      if (corner.some((v, axis) => Math.abs(wood.position[i + axis] - v) > 1e-4)) continue;
      // her transom is bowed, so at its corners it looks a few degrees outboard of straight aft
      if (Math.abs(wood.normal[i] / scale) < 0.2 && wood.normal[i + 2] / scale > 0.9) onTransom = true;
      if (wood.normal[i] / scale > 0.3) onSide = true;
    }
    assert.ok(onTransom && onSide, `transom and side meet at strake ${k} (${corner.map(v => v.toFixed(3))})`);
  }
});

test('strakes run fair from stem to stern and narrow toward her ends', () => {
  for (const [name, spec] of Object.entries(SHIP_PRESETS)) {
    const lines = shipLines(spec),
      { L, beam } = spec;
    const steps = 40,
      places = Array.from({ length: steps + 1 }, (_, i) => -L * 0.97 + (i / steps) * L * 1.94);
    for (const share of [0.25, 0.5, 0.75]) {
      const run = places.map(z => lines.frame(z, lines.uAt(z, lines.strakes(z)(share))));
      for (let i = 1; i < steps; i++) {
        const turn = axis => run[i + 1][axis] - 2 * run[i][axis] + run[i - 1][axis];
        assert.ok(Math.hypot(turn(0), turn(1)) < beam * 0.09, `${name}: a kink of ${Math.hypot(turn(0), turn(1))} m at z ${places[i]}`);
      }
    }
    const width = z => {
      const at = lines.strakes(z),
        [a, b] = [at(0.5), at(0.6)].map(y => lines.frame(z, lines.uAt(z, y)));
      return Math.hypot(a[0] - b[0], a[1] - b[1]);
    };
    assert.ok(width(-L * 0.95) < width(0) * 0.95, name + ': a strake is narrower at her bow than amidships');
  }
});

test('a decked hull keeps the measures her spec gives: her deck, her greatest breadth, her keel at her draught', () => {
  for (const name of ['cog', 'threeMaster', 'galley']) {
    const spec = SHIP_PRESETS[name],
      lines = shipLines(spec);
    assert.ok(Math.abs(lines.half(0) - spec.beam) < 1e-9, `${name}'s greatest breadth`);
    assert.ok(Math.abs(lines.deck(0) - spec.waist) < 1e-9, `${name}'s waist, where her crew stands`);
    const keel = lines.frame(0, 0)[1];
    assert.ok(Math.abs(keel + spec.draught) < 0.12 * spec.draught, `${name} floats at her line, her planks ending at ${keel}`);
    for (let share = -0.8; share <= 0.81; share += 0.1) {
      const z = share * spec.L;
      assert.ok(lines.top(z) > lines.deck(z), `${name}'s rail stands over her deck at ${share.toFixed(1)}`);
      assert.ok(lines.half(z) <= spec.beam + 1e-9, `${name} is nowhere broader than her beam`);
    }
  }
});

test('a ship works without crowding her crew: her pumps stand within the fife rail, one ladder leads to each castle', () => {
  const spec = { ...SHIP_PRESETS.threeMaster, gear: [] },
    lines = shipLines(spec),
    parts = Object.fromEntries(['deck', 'rig', 'iron'].map(name => [name, new TimberBuilder()]));
  const { hull, ...rest } = shipRecipe(spec),
    gear = Object.entries(rest).filter(([name]) => /^(mast|pinRails|pumps|bitts)|Ladder$/.test(name));
  assemble(
    { ...parts, hull: NOWHERE, spar: NOWHERE, set: NOWHERE, furl: NOWHERE },
    { hull, ...Object.fromEntries(gear) },
    { at: HALF_TURN },
    { hash: createHash(1) },
  );
  const main = spec.masts.find(mast => mast.nest) ?? spec.masts[1],
    { position } = parts.deck.build().attributes,
    ladders = new Set();
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)],
      up = position.getY(i) - lines.deck(z);
    if (up < 0.12 || up > 1.6) continue; // what a walker's body meets
    const aside = lines.inner(z, lines.deck(z)) - Math.abs(x);
    if (aside < 0.45) continue; // a pin rail under the bulwark
    if (Math.hypot(x, z - main.z) < 0.85) continue; // the pumps, inside the rail's posts
    assert.ok(aside < 1.4, `gear stands out on the open deck at ${x.toFixed(2)}, ${z.toFixed(2)}`);
    ladders.add(`${z < 0 ? 'fore' : 'aft'} ${x < 0 ? 'port' : 'starboard'}`);
  }
  assert.ok(ladders.size <= 2 && !ladders.has('fore starboard') && !ladders.has('aft port'), [...ladders].join());
});

test('timber carries the way its grain runs, and a strake its own number and edges', () => {
  const { wood } = createShipKit().shipParts(SHIP_PRESETS.threeMaster);
  assert.equal(wood.aTag.length, wood.position.length / 3);
  const strakes = new Set();
  for (const mark of wood.aTag) {
    assert.ok(mark >= 0 && mark < 2048);
    if (mark >= TIMBER_MARKS.strake) strakes.add(Math.floor(mark / 2));
  }
  assert.ok(strakes.size > SHIP_PRESETS.threeMaster.strakes, 'both sides, strake by strake');
});

test('a boat a kit has turned keeps its grain: a level timber by the angle it lies at, a strake by the nearer axis, dry', () => {
  const { along, athwart, dry, painted, slant, strake } = TIMBER_MARKS,
    turned = angle => {
      const builder = new TimberBuilder();
      builder.M = new THREE.Matrix4().makeRotationY(angle).setPosition(40, 3, -7);
      return mark => {
        builder.mark(mark);
        return builder.tv;
      };
    };
  const quarter = turned(Math.PI / 2),
    aslant = turned(0.6);
  assert.equal(aslant(along.y), along.y, 'an upright stays one');
  assert.ok(Math.abs(aslant(along.z) - (slant - 0.6)) < 1e-6);
  assert.ok(Math.abs(aslant(along.x) - (slant - 0.6 - Math.PI / 2)) < 1e-6);
  assert.equal(aslant(strake + 9 + painted), dry + strake + 9 + painted);
  assert.equal(quarter(strake + 9), dry + athwart + strake + 9, 'she lies along x now');
  assert.equal(quarter(strake + 9 + athwart), dry + strake + 9, 'and her transom along z');
});

test('tumblehome, overhangs, castles and galleries leave her deck where it was, her shell closed and her line at the water', () => {
  const spec = SHIP_PRESETS.threeMaster,
    plain = { ...spec, tumble: undefined, sheer: [0, 0], overhang: [0, 0], drift: undefined },
    [shaped, before] = [spec, plain].map(shipLines);
  for (let share = -0.9; share <= 0.91; share += 0.05) {
    const z = share * spec.L,
      deck = before.deck(z);
    assert.equal(shaped.deck(z), deck);
    assert.ok(Math.abs(shaped.inner(z, deck) - before.inner(z, deck)) < 0.35, `her deck's breadth at ${z.toFixed(1)}`);
    assert.ok(Math.abs(shaped.keel(z) - before.keel(z)) < 1e-9, 'she draws what she drew');
    // from her sheer her castles go on in the same line, with no step in or out, and lean in
    if (Math.abs(share) < 0.7) continue;
    const at = y => shaped.frame(z, shaped.uAt(z, y))[0],
      sheer = shaped.sheer(z);
    assert.ok(Math.abs(at(sheer + 0.01) - at(sheer - 0.01)) < 0.05);
    assert.ok(at(shaped.top(z)) <= at(sheer) + 1e-6);
  }
});

test('a hull seen from afar keeps the paint of the one seen near where it lies, for a few triangles', () => {
  const spec = { ...SHIP_PRESETS.threeMaster, paint: [0, 2, 0xa02020], wales: [0.5, 1.2] }, // no wale over the paint's edge
    kit = createShipKit(),
    lines = shipLines(spec),
    [near, far] = [false, true].map(light => kit.shipParts(spec, { far: light }).wood),
    // the heights at which her side is red amidships
    reds = ({ position, color }) => {
      const found = [];
      for (let i = 0; i < position.length; i += 3) {
        const [x, y, z] = position.slice(i, i + 3);
        if (Math.abs(z) < 2 && x > lines.half(0) * 0.8 && color[i] > 2.2 * color[i + 1]) found.push(y);
      }
      return found;
    };
  const [closeTo, away] = [near, far].map(reds);
  assert.ok(away.length > 0, 'her paint is there from afar');
  assert.ok(Math.abs(Math.min(...closeTo) - Math.min(...away)) < 0.12, 'and begins where it does near');
  assert.ok(far.position.length / 9 < 2000);
});

test('stations follow a rolling deck through heading, elevation, ladder and rewind', async () => {
  const { stationShip } = await import('../index.js');
  const kit = createShipKit(),
    base = SHIP_PRESETS.threeMaster,
    spec = { ...base, fore: [base.fore[0], 1.4, [[0, 0.9, 0]]] };
  const ship = createShipMeshes({ kit }).buildShip(spec);
  const station = stationShip(ship, spec, {
    x: 40,
    z: 10,
    y: 0.6,
    yaw: 1.2,
    open: 1,
  });
  const initial = station.height(40, 10);
  for (const t of [8, 90, 4, 0]) {
    station.update(t);
    for (const z of [0, spec.fore[0] + 0.65, spec.aft[0] + 1]) {
      const p = new THREE.Vector3(
        0.6,
        z === spec.fore[0] + 0.65 ? spec.waist + 1.4 * (1 - 0.61 / 1.35) : ship.deckAt(0.6, z),
        z,
      ).applyMatrix4(ship.group.matrix);
      assert.ok(Math.abs(station.height(p.x, p.z) - p.y) < 0.00002);
    }
    assert.equal(station.height(40, 24), -Infinity);
  }
  assert.equal(station.height(40, 10), initial);
  assert.ok(station.solid.length > spec.len);
  const rig = kit.fleetShipParts({ ...spec, underway: true }, false);
  assert.equal(rig.furl, null);
  assert.ok(assertPart('spread canvas', rig.set) > 0);
});

test('joined hulls keep every sweep at its own port under roll, with short strokes inside', () => {
  const hull = new THREE.Matrix4().makeRotationZ(0.12).setPosition(1, 2, 3);
  const spec = SHIP_PRESETS.galley,
    ports = oarPorts(spec, shipLines(spec));
  const rows = [-1, 1].flatMap(side => ports.map(p => ({ ...p, x: p.x + side * 12, outboard: side === p.side ? p.outboard : 4.5 })));
  const write = createOarBank(rows, 5),
    array = new Float32Array(16 * (rows.length + 1));
  for (const phase of [null, 0, MIDSTROKE, 2, 0]) {
    write(array, 1, hull, phase);
    assert.ok(array.subarray(0, 16).every(v => !v));
    rows.forEach((p, i) => {
      const expected = oarMatrix(p, oarPose(p, phase)).premultiply(hull);
      const m = new THREE.Matrix4().fromArray(array, (1 + i) * 16);
      for (const end of [0, 1]) {
        const a = new THREE.Vector3(end * 5, 0, 0).applyMatrix4(m);
        const b = new THREE.Vector3(end * p.outboard, 0, 0).applyMatrix4(expected);
        assert.ok(a.distanceTo(b) < 0.00001);
      }
    });
  }
});

test('the bobstay lands on the lower stem even when the stem-head leans forward', () => {
  const kit = createShipKit();
  for (const rake of [0.15, 0, 0.07]) {
    const spec = { ...SHIP_PRESETS.threeMaster, rake: [rake, 0.04], head: null };
    const [x, y, z] = shipLines(spec).frame(-spec.L, 1 / 6);
    const { position } = kit.shipParts(spec).rope;
    let gap = Infinity;
    for (let i = 0; i < position.length; i += 3) gap = Math.min(gap, Math.hypot(position[i] - x, position[i + 1] - y, position[i + 2] - z));
    assert.ok(gap < 0.021, 'rope misses stem by ' + gap + ' m at rake ' + rake);
  }
});

test('a lowered anchor turns about its ring with its flukes at the foot of the cable', () => {
  for (const yaw of [0, Math.PI / 2]) {
    const iron = new GB();
    anchor(iron, { at: new THREE.Matrix4().makeRotationY(yaw).setPosition(7, 2, -3), size: 2 });
    const parts = iron.parts(false);
    assertPart('anchor', parts);
    const bounds = new THREE.Box3().setFromArray(parts.position);
    assert.ok(Math.abs(bounds.min.y) < 0.08 && Math.abs(bounds.max.y - 2) < 0.18);
    const across = yaw ? 'z' : 'x';
    const width = bounds.getSize(new THREE.Vector3());
    assert.ok(Math.abs(width[across] - 2) < 0.01);
    assert.ok(bounds.getCenter(new THREE.Vector3()).distanceTo(new THREE.Vector3(7, 1, -3)) < 0.1);
  }
});

test('a ship put in a kit in breaths is the ship put in it at once, and the frame is free between them', async () => {
  const { kitFrame, kitNew, kitAt, kitAtPaced } = createKitFrame(),
    { shipInBuilders, shipInBuildersWork } = createShipKit(),
    [whole, paced] = [kitNew(), kitNew()],
    spec = SHIP_PRESETS.threeMaster,
    R = () => 0.4,
    still = kitFrame.toArray();
  let breaths = 0;
  kitAt(whole, 30, 2, -8, 0.7, false, (B, r) => shipInBuilders(B, kitFrame, r, spec), R);
  await kitAtPaced(
    paced,
    30,
    2,
    -8,
    0.7,
    false,
    (B, r) => shipInBuildersWork(B, kitFrame, r, spec),
    R,
    async () => {
      breaths++;
      assert.deepEqual(kitFrame.toArray(), still);
      kitAt(kitNew(), 5, 5, 5, 1, true, B => B.wood.box(0, 0, 0, 1, 1, 1, [1, 1, 1]));
    },
  );
  assert.ok(breaths > 3);
  for (const kind of ['timber', 'trim', 'cloth', 'glass']) {
    assert.equal(paced[kind].count, whole[kind].count, kind);
    if (whole[kind].count) assert.deepEqual(paced[kind].parts(true), whole[kind].parts(true), kind);
  }
});
