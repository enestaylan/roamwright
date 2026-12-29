import assert from 'node:assert/strict';
import { createHash as digest } from 'node:crypto';
import test from 'node:test';
import { Box3, Matrix4, Vector3 } from 'three';
import '../examples/small-world-kinds.js';
import { assemble } from '../geometry/builder/assemble.js';
import { GB } from '../geometry/builder/builder.js';
import { sailTag } from '../geometry/cloth/cloth-tags.js';
import { clothBuilder } from '../geometry/cloth/hung-cloth.js';
import { vessel } from '../geometry/props/vessel-parts.js';
import { bitts } from '../geometry/ships/ship-deck-gear.js';
import { boatInside, bulwarks, castle, deck } from '../geometry/ships/ship-decks.js';
import { anchor, hatchway, oars } from '../geometry/ships/ship-fittings.js';
import { hull } from '../geometry/ships/ship-hull.js';
import { buildShip, shipNumbers } from '../geometry/ships/ship-kinds.js';
import { createShipKit, oneOf } from '../geometry/ships/ship-kit.js';
import { lateenMast, lateenYard } from '../geometry/ships/ship-lateen.js';
import { SHIP_PRESETS } from '../geometry/ships/ship-presets.js';
import { numbersOf, shipRecipe } from '../geometry/ships/ship-recipe.js';
import { roomBelow, rowersBench } from '../geometry/ships/ship-rooms.js';
import { mast, shrouds, stays, yard } from '../geometry/ships/ship-rig.js';
import { flag } from '../geometry/ships/ship-stores.js';
import { HALF_TURN, canvasTag } from '../geometry/ships/ship-vessel.js';
import { mulberry32 } from '../math/numbers/random.js';
import { hullDimensions, hullPeriods } from '../motion/ships/hull-hydrostatics.js';
import { createMoorings } from '../motion/ships/moorings.js';
import { createShipMeshes, stationShip } from '../rendering/ships/ship-meshes.js';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';

const boundsOf = into => new Box3().setFromArray(into.parts(!into.wide).position),
  sizeOf = into => boundsOf(into).getSize(new Vector3());

// The arrays of a ship as one short sum.
function sumOf(parts) {
  const sum = digest('sha256');
  for (const name of ['wood', 'rope', 'set', 'furl', 'glass'])
    for (const [word, array] of Object.entries(parts[name] ?? {}))
      if (ArrayBuffer.isView(array)) sum.update(word).update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  return sum.digest('hex').slice(0, 12);
}

// Each near and far, as built from their rows alone; since then the one or two points where a hull closes have a true normal (sampled-surface.js),
// and what is under a deck, the grip of an oar and the irons of a rudder are out of the plane of what lies on them.
const BEFORE = {
  cog: '94e0792086f7 d6bd2c869872',
  rowingBoat: '31fbe10bc98b 176f6850d990',
  longboat: '75671c26aa3d 7c88c2287829', // near, her oars lie between thole pins, where a galley's have ports
  threeMaster: 'e663dcbbc4d1 7e7c3bc2c28c',
  galley: 'f6b5a0f37c43 47e0a3eea172',
};

test('the ships of the engine are the bytes they were before they were put together from parts', () => {
  const kit = createShipKit(),
    sums = Object.fromEntries(
      Object.keys(BEFORE).map(name => [name, [false, true].map(far => sumOf(kit.shipParts(SHIP_PRESETS[name], { far }))).join(' ')]),
    );
  assert.deepEqual(sums, BEFORE);
});

test('a ship is one thing by her name, her row or her recipe, and her numbers are read from her parts', () => {
  const kit = createShipKit();
  for (const [name, row] of Object.entries(SHIP_PRESETS)) {
    const of = ship => sumOf(kit.shipParts(ship)),
      recipe = shipRecipe(row);
    assert.equal(of(name), of(row));
    assert.equal(of({ recipe }), of(row));
    const read = numbersOf({ recipe });
    assert.equal(read.len, row.len);
    for (const word of ['L', 'beam', 'draught', 'waist', 'fore', 'aft'].filter(each => row[each]))
      assert.deepEqual(read[word], row[word], `${name} ${word}`);
    assert.deepEqual(
      read.masts.map(({ z, height, rig }) => [z, height, rig]),
      row.masts.map(({ z, height, rig }) => [z, height, rig]),
    );
    assert.deepEqual(hullDimensions(read), hullDimensions({ ...row, sail: null }));
  }
});

test("a world's own ship floats, moors, is dyed and is rowed by her name", async () => {
  const kit = createShipKit(),
    { buildShip: raise, orderShip } = createShipMeshes({ kit }),
    ship = raise('riverTrader', { riding: true }),
    station = stationShip(ship, 'riverTrader', { x: 4, moored: true }),
    numbers = shipNumbers('riverTrader');
  assert.deepEqual(station.hull, hullPeriods(hullDimensions(numbers)));
  assert.ok(ship.set && ship.furl && ship.ridingLight);
  station.update(3);
  assert.notEqual(ship.group.rotation.z, 0);

  const moorings = createMoorings();
  moorings.moor('riverTrader', 0, 0, 0, 0, 12.5, () => 0.5);
  const [[key, { berths }]] = moorings.moored;
  assert.equal(key, 'riverTrader');
  assert.ok(Math.abs(berths[0].len - 12.5) < 1e-9 && Math.abs(berths[0].beam - 3.6) < 1e-9);

  const own = oneOf('riverTrader', mulberry32(4));
  assert.doesNotThrow(() => structuredClone(own)); // she can be sent to a worker
  assert.notEqual(sumOf(kit.shipParts(own)), sumOf(kit.shipParts('riverTrader')));
  let sent = 0;
  const pool = createShipMeshes({ kit, runOrHere: async (_job, inputOf, here) => (structuredClone(inputOf()), sent++, here()) });
  await pool.orderShip(own);
  await pool.orderShip({ recipe: shipRecipe(SHIP_PRESETS.rowingBoat) }); // a recipe cannot be sent: she is built on the page
  assert.equal(sent, 1);
  assert.ok((await orderShip('cog')).group);
});

test('she looks ahead along +z, floats on y = 0, and takes an option as any whole does', () => {
  const trader = new GB(),
    narrow = new GB(),
    joints = buildShip(trader, 'riverTrader', { furled: true });
  buildShip(narrow, 'riverTrader', { hull: { wide: 2.4 }, mast: null, yards: null, shrouds: null, stays: null, flag: null, light: null });
  assert.ok(joints.hull.stem.at.elements[14] > 6 && joints.hull.stern.at.elements[14] < -6);
  assert.ok(boundsOf(trader).min.y < -0.5 && boundsOf(trader).max.y > 8.6);
  assert.ok(sizeOf(narrow).x < 3 && sizeOf(narrow).y < 4);
  assert.throws(() => buildShip(new GB(), 'riverTrader', { sails: 1 }), /sails/);
  assert.throws(() => buildShip(new GB(), 'riverTraider'), /riverTrader/);
});

test('her canvas is set or gathered up, and tagged for the way she is turned', () => {
  const [set, gathered] = [false, true].map(furled => {
    const into = clothBuilder();
    buildShip({ timber: new GB(), trim: new GB(), cloth: into }, 'cog', { furled });
    return into;
  });
  assert.ok(sizeOf(set).y > sizeOf(gathered).y * 2);
  assert.equal(canvasTag({}, { frame: HALF_TURN })(0.1, 0.3), sailTag(0.1, 0.3 + Math.PI));
  assert.equal(canvasTag({}, { frame: null })(0.1, 0.3), sailTag(0.1, 0.3));
});

test('a part stands on a hull that has a place for it, and says so where there is none', () => {
  const body = { part: hull, long: 20, wide: 5, fore: [6, 1.2] },
    build = recipe => assemble(new GB(), recipe);
  const joints = build({
    hull: body,
    deck: { part: deck, on: 'hull.deck', hatch: [0, 1.6, 2.4] },
    forecastle: { part: castle, on: 'hull.fore' },
    bulwarks: { part: bulwarks, on: 'hull.rail' },
    hatch: { part: hatchway, on: 'deck.hatch' },
    bitts: { part: bitts, on: 'hull.stem' },
    oars: { part: oars, on: 'hull.sides', count: 4, ahead: 5 },
    barrel: { part: vessel, on: 'hull.deck' },
  });
  assert.equal(joints.hull.fore.edge, -6);
  assert.throws(() => build({ hull: body, castle: { part: castle, on: 'hull.aft' } }), /not there/);
  assert.throws(() => build({ inside: { part: boatInside } }), /"deck" of a hull/);
  assert.throws(() => build({ yard: { part: yard } }), /"yards" of a mast/);
});

test('what is no part of a ship can stand on one whose timber, rope and canvas are apart', () => {
  const recipe = { ...shipRecipe(SHIP_PRESETS.rowingBoat), barrel: { part: vessel, on: 'hull.deck' } },
    kit = createShipKit(),
    [with_, without] = [{ recipe }, 'rowingBoat'].map(ship => kit.shipParts(ship));
  assert.ok(with_.wood.position.length > without.wood.position.length);
  assert.deepEqual(with_.rope, without.rope);
});

test('a mast, a sail and an anchor can be had ashore, with no ship', () => {
  const pole = new GB();
  assemble(
    pole,
    {
      mast: { part: mast, high: 9, yards: [[0.85, 5, 4]] },
      yards: { part: yard, on: 'mast.yards' },
      shrouds: { part: shrouds, on: 'mast.head' },
      stays: { part: stays, on: 'mast.head' },
      flag: { part: flag, on: 'mast.head' },
    },
    { at: new Matrix4().makeTranslation(30, 2, -7) },
  );
  const box = boundsOf(pole);
  assert.ok(Math.abs((box.min.x + box.max.x) / 2 - 30) < 0.6 && box.max.y > 10.9 && box.max.y < 11.8 && box.min.y >= 0.9);
  const lateen = new GB();
  assemble(lateen, { mast: { part: lateenMast, high: 4 }, yard: { part: lateenYard, on: 'mast.yard' } });
  assert.ok(sizeOf(lateen).y > 4);
  const iron = new GB();
  anchor(iron, { size: 1.5 });
  assert.ok(Math.abs(sizeOf(iron).x - 1.5) < 0.01);
});

test('two worlds of one page may each have a ship of one name', () => {
  const [one, other] = [createKindList(), createKindList()],
    row = wide => ({ recipe: { hull: { part: hull, long: 8, wide } } });
  defineKind('ship', 'ferry', row(2), { list: one });
  defineKind('ship', 'ferry', row(3), { list: other });
  const width = kinds => shipNumbers('ferry', kinds).beam * 2;
  assert.deepEqual([width(one), width(other)], [2, 3]);
  assert.ok(createShipKit({ kinds: one }).shipParts('ferry').wood);
  assert.throws(() => createShipKit().shipParts('ferry'), /no ship "ferry"/);
});

test('a room below keeps inside her planking, reaches the deck over it, and takes its lights, steps and heels from what it is told', () => {
  const shell = new GB(),
    ship = hull(shell, { long: 32, wide: 7, waist: 2.4, aft: [-7, 1.6] }),
    told = { at: ship.deck.at, fits: ship.deck, from: 9, to: -6, floor: 0.3 },
    built = more => {
      const into = new GB(),
        joints = roomBelow(into, { ...told, ...more });
      return { into, joints, box: boundsOf(into) };
    },
    { box, joints } = built(),
    { lines } = ship.deck.ship;
  assert.ok(box.max.x <= lines.inner(0, 1.5) + 0.02 && box.min.y >= 0.19 && box.max.y > 2.25 && box.max.y <= 2.36, JSON.stringify(box));
  assert.ok(Math.abs(box.max.z - 9) < 0.1 && Math.abs(box.min.z + 6) < 0.1, 'it runs from `from` ahead of her middle to `to`');
  assert.ok(Math.abs(joints.floor.at.elements[13] - 0.3) < 1e-9 && joints.floor.deep === 15);
  const plain = built().into.parts(true).position.length;
  for (const more of [{ heels: [2] }, { lights: [3, 0.5, 0.5, 0.9, 1.2] }, { steps: [3, 1.2, 0.7] }])
    assert.ok(built(more).into.parts(true).position.length > plain, Object.keys(more)[0]);
  assert.ok(built({ open: [2, -2] }).into.parts(true).position.length < plain, 'no beam runs under an open hatch');
  assert.throws(() => built({ from: -8 }), /from its fore end aft/);

  const seat = new GB(),
    { seat: top } = rowersBench(seat, { at: joints.floor.at, high: 0.5, stretcher: [0.8, 0.1] });
  assert.ok(Math.abs(top.at.elements[13] - 0.8) < 1e-9);
  assert.ok(boundsOf(seat).max.z > joints.floor.at.elements[14] + 0.8);
});
