import assert from 'node:assert/strict';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { EVERY_KIND, KIT_KEYS } from '../geometry/house-kit-frame.js';
import {
  DRESS_LAYOUT,
  DRESS_SALT,
  dressKey,
  dressRoll,
  FAR_DRESS_ATTRIBUTES,
  NO_DOOR_FACE,
  packFarDress,
  ROOF_ROOM,
  rollUnder,
  shareStep,
  unpackFarDress,
  WINDOW_DRESS_GLSL,
} from '../geometry/window-dress.js';
import { createTownHouses } from '../geometry/town-houses.js';

const shapes = createUnitShapes();

test('a window roll is a whole number 0..255 fixed by the house, its place and its salt, and spread evenly', () => {
  const key = dressKey(1234567);
  assert.ok(key >= 0 && key < 2 ** 24 && Number.isInteger(key));
  assert.notEqual(dressKey(1234567, 1), key, 'a wing of the house rolls its own');
  assert.equal(dressRoll(key, 2, 1, 3, DRESS_SALT.skip), dressRoll(key, 2, 1, 3, DRESS_SALT.skip));
  const counts = new Array(4).fill(0);
  let differ = 0;
  for (let bay = 0; bay < 200; bay++)
    for (let storey = 0; storey < 10; storey++) {
      const roll = dressRoll(key, 0, storey, bay, DRESS_SALT.lit);
      assert.ok(Number.isInteger(roll) && roll >= 0 && roll < 256);
      counts[roll >> 6]++;
      if (roll !== dressRoll(key, 0, storey, bay, DRESS_SALT.shut)) differ++;
    }
  for (const c of counts) assert.ok(c > 400 && c < 600, `quarters ${counts}`);
  assert.ok(differ > 1900, 'salts choose apart');
  // a share as whole steps: none and all are exact
  assert.equal(shareStep(0), 0);
  assert.equal(shareStep(1), 64);
  assert.ok(rollUnder(255, shareStep(1)) && !rollUnder(0, shareStep(0)));
});

test("a far wall's dressing packs into four floats exact under 2^24 and reads back", () => {
  const packed = packFarDress({
    key: dressKey(99),
    layout: DRESS_LAYOUT.courtyard,
    shutters: [0.03, 0.07, 0.06],
    floor: 2.3,
    storeys: 3,
    doorFace: 0,
    doorBay: 5,
    shop: true,
    blank: 0b1010,
    lit: 0.3,
    shareA: 0.4,
  });
  for (const v of packed) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 24 && Math.fround(v) === v);
  const d = unpackFarDress(packed);
  assert.equal(d.key, dressKey(99));
  assert.equal(d.layout, DRESS_LAYOUT.courtyard);
  assert.equal(d.storeys, 3);
  assert.equal(d.floor, 2.3);
  assert.equal(d.doorFace, 0);
  assert.equal(d.doorBay, 5);
  assert.ok(d.shop);
  assert.equal(d.blank, 0b1010);
  assert.equal(d.litStep, shareStep(0.3));
  assert.equal(d.stepA, shareStep(0.4));
  for (let c = 0; c < 3; c++) assert.ok(Math.abs(d.shutters[c] - [0.03, 0.07, 0.06][c]) < 0.01);
  assert.deepEqual([d.window, d.center, d.bay, d.arch, d.lite], [null, false, false, false, false], 'no size or front of its own');
  // a body house's window size (cm) and its front's openings ride in the fifth number
  const front = packFarDress({ key: 2, layout: DRESS_LAYOUT.body, window: [0.89, 2.2], center: true, bay: true, arch: true, lite: true });
  assert.equal(
    front.length,
    FAR_DRESS_ATTRIBUTES.reduce((n, [, size]) => n + size, 0),
  );
  for (const v of front) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 24 && Math.fround(v) === v);
  const f = unpackFarDress(front);
  assert.deepEqual([f.window, f.center, f.bay, f.arch, f.lite], [[0.89, 2.2], true, true, true, true]);
  assert.equal(unpackFarDress(packFarDress({ key: 1 })).shutters, null, 'no shutters');
  assert.equal(unpackFarDress(packFarDress({ key: 1 })).doorFace, NO_DOOR_FACE);
});

test('the GLSL twin names every salt and hashes as the JavaScript does', () => {
  for (const salt of Object.values(DRESS_SALT)) assert.match(WINDOW_DRESS_GLSL, new RegExp(` ${salt}u\\n`));
  assert.match(WINDOW_DRESS_GLSL, /0x7feb352du/);
  assert.match(WINDOW_DRESS_GLSL, /0x846ca68bu/);
  assert.match(WINDOW_DRESS_GLSL, /0x9e3779b9u/);
});

// A courtyard house laid by the planned-town builder, its far walls dressed by the house kit.
const STYLE = { material: 'wall', storey: 3, timber: 0, jetty: 0, shutters: 1, shops: 0, balconies: 0, windowW: 0.9, windowH: 1.3 };
function court(extra = {}) {
  return {
    x: 10,
    y: 0,
    z: 20,
    w: 11,
    d: 9,
    h: 9.15,
    n: 3,
    rot: 0.4,
    form: 'courtyard',
    style: 'town',
    col: [0.7, 0.62, 0.5],
    brick: [0.6, 0.45, 0.35],
    rc: [0.5, 0.4, 0.3],
    seed: 4242,
    party: [0, 9.6, 0],
    doorK: 1,
    screens: 0.4,
    found: 0.5,
    ...extra,
  };
}

test("a courtyard house's far walls carry its seed, shutters, storeys, door and the faces its neighbours cover", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const added = [];
  const town = { add: (...a) => (added.push(a), ['box', added.length - 1]) };
  const { farHouse } = createTownHouses({ dressOf: kit.farDress });
  const s = court();
  farHouse(town, s, s.x, s.y, s.z, s.rot);
  const d = unpackFarDress(added[0][12]);
  assert.equal(d.layout, DRESS_LAYOUT.courtyard);
  assert.equal(d.key, dressKey(s.seed));
  assert.equal(d.storeys, 3);
  assert.equal(d.floor, 2.3, 'the far wall stands 1.8 m and its foundation below the floor');
  assert.equal(d.doorFace, 0);
  assert.equal(d.doorBay, 1);
  assert.equal(d.blank, 0b0100, 'the +x face, covered whole by its neighbour');
  assert.ok(d.shutters, 'a house of a style whose houses all have shutters');
  // four wings round a court: each its own key, the door on the front wing only, the court's faces blank
  added.length = 0;
  const c = court({ court: [5, 3], party: [0, 0, 0] });
  farHouse(town, c, c.x, c.y, c.z, c.rot);
  const wings = added.filter(a => a[0] === 'box' && a[12]).map(a => unpackFarDress(a[12]));
  assert.equal(wings.length, 4);
  assert.equal(new Set(wings.map(w => w.key)).size, 4);
  assert.deepEqual(
    wings.map(w => w.doorFace),
    [NO_DOOR_FACE, NO_DOOR_FACE, 0, NO_DOOR_FACE],
  );
  assert.deepEqual(
    wings.map(w => w.blank),
    [0b0001, 0b0111, 0b0010, 0b1011],
    'back, -x, front, +x: what faces the court',
  );
  assert.equal(kit.farDress({ ...s, ruin: 0.5 }), null, 'a ruin is dressed as none');
  // a room on the roof: its far box dressed as the room, keyed by its own part, its floor at its foot
  added.length = 0;
  const r = court({ up: [1, -1, 4, 3, 2.6] });
  farHouse(town, r, r.x, r.y, r.z, r.rot);
  const room = added.find(a => a[0] === 'box' && a[12] && unpackFarDress(a[12]).layout === DRESS_LAYOUT.room);
  assert.ok(room, 'the room on the roof is dressed');
  const rd = unpackFarDress(room[12]);
  assert.deepEqual([rd.key, rd.floor, rd.storeys, rd.doorFace], [dressKey(r.seed, ROOF_ROOM.part), 0, 1, 0]);
  assert.equal(kit.farDress({ ...r, form: 'gable' }, ROOF_ROOM.part), null, 'only a courtyard house builds the room near');
  // a body house with a carriage arch through its ground floor has no door or shop on its front
  const arched = unpackFarDress(kit.farDress({ ...r, form: 'gable', up: null, arch: true, shop: true }));
  assert.deepEqual([arched.layout, arched.doorFace, arched.shop], [DRESS_LAYOUT.body, NO_DOOR_FACE, false]);
});

test('a house chooses its windows by its rolls: the same seed the same windows, its shutters in the shell', () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const SHELL = EVERY_KIND & ~((1 << KIT_KEYS.indexOf('trim')) | (1 << KIT_KEYS.indexOf('cloth')));
  const glass = KIT_KEYS.indexOf('glass'),
    wood = KIT_KEYS.indexOf('wood');
  const count = (specs, build) => kit.housesFromSpecs(specs, [], build).kits.map(p => p.position.length / 3);
  for (const form of ['courtyard', 'gable']) {
    const s = court({ form, party: [0, 0, 0] });
    const a = count([s]),
      b = count([{ ...s }]);
    assert.deepEqual(a, b);
    const other = count([{ ...s, seed: 99 }]);
    assert.notDeepEqual(other[glass], 0);
    // the lean shell keeps the shutters (wood): a style without them builds less wood in its shell
    const bare = createHouseKit({ shapes, styles: { town: { ...STYLE, shutters: 0 } } });
    const shell = count([s], { lean: true, kinds: SHELL })[wood],
      shellBare = bare.housesFromSpecs([s], [], { lean: true, kinds: SHELL }).kits[wood].position.length / 3;
    assert.ok(shell > shellBare, `${form}: shutters in the shell (${shell} > ${shellBare})`);
  }
});

// A body house's far wall: dressed as the body its form lays, with that body's own options (house-kit-forms.js's bodyOf).
test("a body house's far wall follows the body its form lays: storeys, door, shop, window size and its front's openings", () => {
  const style = { ...STYLE, windowW: 0.75, windowH: 1.1, shops: 1 };
  const kit = createHouseKit({ shapes, styles: { town: style } });
  const base = court({ form: 'gable', n: undefined, h: 9.2, party: [0, 0, 0], shop: undefined, doorK: undefined });
  const gable = unpackFarDress(kit.farDress(base, 0, 1.8));
  assert.equal(gable.layout, DRESS_LAYOUT.body);
  assert.equal(gable.storeys, 3, 'storeys as kitBody counts them, from the height and the style');
  assert.deepEqual(gable.window, [0.75, 1.1], "the style's windows, whatever the wall's material knows");
  assert.equal(gable.stepA, shareStep(0.4));
  // a square tower: its body four fifths of the footprint and three metres taller, plain (no shop), few side windows, its door
  // rolled whatever the spec says
  const tower = unpackFarDress(kit.farDress({ ...base, form: 'tower', shop: true, doorCol: 5 }, 0, 1.8));
  assert.equal(tower.storeys, Math.round((base.h + 3) / style.storey));
  assert.equal(tower.shop, false);
  assert.equal(tower.stepA, shareStep(0.15));
  assert.notEqual(tower.doorBay, 5, 'the tower rolls its own door column');
  assert.equal(unpackFarDress(kit.farDress({ ...base, form: 'dome', shop: true }, 0, 1.8)).shop, false, 'a domed building is plain');
  // a door in the middle, a loading bay, a carriage arch and plain backs, each as the spec asks the body for
  const front = unpackFarDress(kit.farDress({ ...base, center: true, loadingBay: true, lite: true }, 0, 1.8));
  assert.deepEqual([front.center, front.bay, front.arch, front.lite], [true, true, false, true]);
  const arch = unpackFarDress(kit.farDress({ ...base, arch: true, loadingBay: true }, 0, 1.8));
  assert.deepEqual([arch.arch, arch.bay, arch.doorFace], [true, false, NO_DOOR_FACE], 'an arch takes the bay');
  // a form that lays no body the far wall can follow is not dressed
  assert.equal(kit.farDress({ ...base, form: 'round' }), null);
});

test("a far square tower in a planned town is dressed as the kit's tower", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const added = [];
  const town = { add: (...a) => (added.push(a), ['box', added.length - 1]) };
  const { farHouse } = createTownHouses({ dressOf: kit.farDress });
  const s = court({ form: 'tower', pitched: true, n: undefined, rise: 2 });
  farHouse(town, s, s.x, s.y, s.z, s.rot);
  const wall = added.find(a => a[0] === 'box');
  assert.ok(wall[12], 'the tower wall carries its dressing');
  assert.equal(unpackFarDress(wall[12]).stepA, shareStep(0.15));
});
