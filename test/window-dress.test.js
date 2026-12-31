import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { createHouseKit, createUnitShapes } from '../index.js';
import { EVERY_KIND } from '../geometry/towns/house-kit-frame.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import {
  BOARDS,
  DRESS_FOOT,
  DRESS_LAYOUT,
  DRESS_SHAPE,
  DRESS_SALT,
  dressKey,
  dressRoll,
  DRUM_DRESS_ATTRIBUTE,
  DRUM_WINDOW_LIGHT,
  FAR_DRESS_ATTRIBUTES,
  NO_DOOR_FACE,
  packDrumDress,
  packFarDress,
  ROOF_ROOM,
  rollUnder,
  shareStep,
  unpackDrumDress,
  unpackFarDress,
  WINDOW_DRESS_GLSL,
} from '../geometry/towns/window-dress.js';
import { ROUND_TOWER } from '../geometry/towns/house-kit-frame.js';
import { createTownHouses } from '../geometry/towns/town-houses.js';
import { facadeColorGLSL } from '../rendering/materials/facade-color.js';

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
  assert.deepEqual([d.shape, d.side], [DRESS_SHAPE.faces, false]);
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
  // a drum's shape rides above the storeys, a side face's mark above the shares, and neither moves another field
  const plain = packFarDress({ key: 7, layout: DRESS_LAYOUT.courtyard, storeys: 5, lit: 0.3, shareA: 0.4 }),
    shaped = unpackFarDress(
      packFarDress({ key: 7, layout: DRESS_LAYOUT.courtyard, storeys: 5, lit: 0.3, shareA: 0.4, shape: DRESS_SHAPE.drum, side: true }),
    );
  assert.deepEqual(
    [shaped.shape, shaped.side, shaped.storeys, shaped.litStep, shaped.stepA, shaped.key],
    [DRESS_SHAPE.drum, true, 5, shareStep(0.3), shareStep(0.4), 7],
  );
  assert.ok(plain[1] < 2 ** 21 && plain[3] < 2 ** 21, 'a flat wall leaves those bits clear');
});

test("a drum's openings pack into three floats exact under 2^24 and read back", () => {
  const lights = [];
  // above the ground storey every window stands, dark or lit; on it the door's place is none and the windows stand by halves
  for (let i = 0; i < 8; i++)
    for (let q = 0; q < 4; q++)
      lights.push(i > 0 ? 1 + ((i * 4 + q) % 4) : q === 0 || q === 2 ? DRUM_WINDOW_LIGHT.none : 1 + ((q + 1) % 3));
  const packed = packDrumDress({ first: 13, lights });
  assert.equal(packed.length, DRUM_DRESS_ATTRIBUTE[1]);
  for (const v of packed) assert.ok(Number.isInteger(v) && v >= 0 && v < 2 ** 24 && Math.fround(v) === v);
  const d = unpackDrumDress(packed);
  assert.equal(d.first, 13);
  assert.deepEqual(d.lights.slice(0, 32), lights);
  // a dark window of the ground storey stands; where one was left out, none does
  assert.equal(
    unpackDrumDress(packDrumDress({ first: 0, lights: [0, 1, 0, 2] }))
      .lights.slice(0, 4)
      .join(),
    [0, 1, 0, 2].join(),
  );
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
  const { farHouse } = createTownHouses({ houseKit: kit });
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
  assert.equal(kit.farDress({ ...base, form: 'roundhouse' }), null);
});

// The bytes of the kit's round tower for twenty-four specs, as its near build makes them (house-kit-forms.js's kitRound): the
// record is of the build before its openings were planned apart for its far version to draw, and must not move.
function roundTowerBytes() {
  const style = {
    material: 'stone',
    storey: 3,
    timber: 0.2,
    jetty: 0.3,
    shutters: 0.5,
    shops: 0.2,
    balconies: 0,
    windowW: 0.8,
    windowH: 1.2,
    frame: 0x45311f,
    door: 0x2f2016,
    trim: 0xa89c86,
  };
  const kit = createHouseKit({ shapes, styles: { town: style } }),
    hash = createHash('sha256');
  for (let i = 0; i < 24; i++) {
    const B = kit.kitNew();
    kit.genHouse(B, {
      x: i * 7.3,
      y: 0.5,
      z: (i % 5) * 11.1,
      w: 7 + (i % 6) * 1.7,
      d: 8,
      h: 4 + (i % 7) * 2.1,
      rot: i * 0.7,
      style: 'town',
      form: 'round',
      seed: (i * 2654435761) | 0,
      col: [0.6, 0.5, 0.4],
      rc: [0.5, 0.2, 0.15],
      rise: 3,
      litP: i % 4 ? 0.32 : 0,
    });
    for (const kind of KIT_KEYS) {
      const parts = B[kind].parts(true);
      for (const array of Array.isArray(parts) ? parts : Object.values(parts))
        if (ArrayBuffer.isView(array)) hash.update(Buffer.from(array.buffer, array.byteOffset, array.byteLength));
    }
  }
  return hash.digest('hex');
}

// Recorded anew when the parts round an opening were moved out of one another's plane, which flickered, and when the edges of its stone and wood
// came to be worn round.
test("a round tower's near build makes the bytes it made before its openings were planned", () => {
  assert.equal(roundTowerBytes(), 'f29ffa6eb429a00179c065baaa8306d518de5e946f414a2d9738d9990c91b679');
});

// The windows a round tower's near build raises, read from its glass: by storey and facet, each with its light.
function nearWindows(kit, spec) {
  const glass = KIT_KEYS.indexOf('glass'),
    parts = kit.housesFromSpecs([spec], []).kits[glass],
    size = parts.color.length / (parts.position.length / 3),
    scale = parts.color.BYTES_PER_ELEMENT === 1 ? 255 : 1,
    storeyHeight =
      (spec.h + ROUND_TOWER.lift) / Math.max(ROUND_TOWER.leastStoreys, Math.round((spec.h + ROUND_TOWER.lift) / ROUND_TOWER.storey)),
    windows = new Map();
  for (let v = 0; v < parts.position.length / 3; v++) {
    const red = parts.color[v * size] / scale,
      blue = parts.color[v * size + 2] / scale;
    if (red > 0.2 && red < 0.9) continue; // the dimmer pane under a lit one
    const light =
        red < 0.2 ? DRUM_WINDOW_LIGHT.dark : DRUM_WINDOW_LIGHT.dark + 1 + [0.28, 0.42, 0.2].findIndex(b => Math.abs(b - blue) < 0.02),
      facet =
        ((Math.round(
          Math.atan2(parts.position[v * 3] - spec.x, parts.position[v * 3 + 2] - spec.z) / ((2 * Math.PI) / ROUND_TOWER.facets) - 0.5,
        ) %
          ROUND_TOWER.facets) +
          ROUND_TOWER.facets) %
        ROUND_TOWER.facets,
      storey = Math.floor((parts.position[v * 3 + 1] - 1.0 + 0.01) / storeyHeight),
      at = storey * ROUND_TOWER.facets + facet;
    assert.ok(!windows.has(at) || windows.get(at) === light, 'one light to a window');
    windows.set(at, light);
  }
  return windows;
}

test("a round tower's far drum carries the openings its near build draws: every window's facet and light, and the door's", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  let standing = 0,
    lit = 0,
    least = 0;
  for (const [seed, w, h, litP] of [
    [4242, 9, 6, 0.32],
    [99, 14, 5.2, 0.9],
    [7, 5.5, 13, 0],
    [31337, 20, 1.5, 0.32],
  ]) {
    least += 4 * Math.max(2, Math.round((h + 5) / 3.3)) - 4; // every window above the ground storey, and no fewer than one beside the door
    const spec = {
      x: 3,
      y: 0,
      z: -4,
      w,
      d: 8,
      h,
      rot: 0,
      style: 'town',
      form: 'round',
      seed,
      col: [0.6, 0.5, 0.4],
      rc: [0.5, 0.2, 0.15],
      rise: 3,
      litP,
    };
    const dress = kit.farDress(spec, 0, 0),
      d = unpackFarDress(dress),
      plan = unpackDrumDress(dress.slice(FAR_DRESS_ATTRIBUTES.reduce((n, [, size]) => n + size, 0))),
      near = nearWindows(kit, spec);
    assert.equal(dress.length, 8);
    assert.deepEqual(
      [d.shape, d.layout, d.storeys, d.doorFace, d.litStep, d.shutters],
      [DRESS_SHAPE.drum, DRESS_LAYOUT.body, Math.max(2, Math.round((h + 5) / 3.3)), 0, 0, null],
    );
    assert.equal(near.has(plan.first), false, 'the door stands where the lowest ring would start');
    for (let i = 0; i < d.storeys; i++)
      for (let q = 0; q < 4; q++) {
        const light = plan.lights[i * 4 + q],
          facet = (plan.first + q * 4 + (i % 2) * ROUND_TOWER.stagger) % ROUND_TOWER.facets;
        assert.equal(
          near.get(i * ROUND_TOWER.facets + facet) ?? DRUM_WINDOW_LIGHT.none,
          light,
          `storey ${i}, window ${q} (facet ${facet})`,
        );
        if (light) standing++;
        if (light > 1) lit++;
      }
  }
  assert.ok(standing >= least && lit >= 6 && lit < standing, `${standing} windows stand, ${lit} lit`);
});

test("a tower of six faces dresses each face as its near build lays it: keyed by the face, the door on the front, a side's share left out", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const hex = court({ hex: true, w: 13, d: 13, party: [0, 0, 0], doorK: 0, screens: 0, bare: 1 });
  const faces = [0, 1, 2, 3, 4, 5].map(f => unpackFarDress(kit.farDress(hex, f, 0.85)));
  for (const [f, face] of faces.entries()) {
    assert.deepEqual(
      [face.layout, face.key, face.storeys, face.floor, face.side, face.blank],
      [DRESS_LAYOUT.courtyard, dressKey(hex.seed, f), 3, 0.9, f > 0, 0],
    );
    assert.equal(face.doorFace, f === 0 ? 0 : NO_DOOR_FACE);
    assert.equal(face.doorBay, 0);
    assert.equal(face.foot, DRESS_FOOT.ashlar, 'a bare stone tower is stone from its foot to its head');
  }
  assert.equal(unpackFarDress(kit.farDress({ ...hex, bare: 0 }, 0, 0.85)).foot, DRESS_FOOT.walls, 'a rendered one is not');
  // and each face's dressing keeps a window exactly where the near tower's own glass stands (its face, storey and bay)
  const parts = kit.housesFromSpecs([hex], []).kits[KIT_KEYS.indexOf('glass')],
    storeyHeight = hex.h / hex.n,
    near = Array.from({ length: 6 }, () => new Set());
  for (let v = 0; v < parts.position.length / 3; v++) {
    const x = parts.position[v * 3] - hex.x,
      y = parts.position[v * 3 + 1] - hex.y,
      z = parts.position[v * 3 + 2] - hex.z;
    if (Math.hypot(x, z) > hex.w / 2 + 0.3 || y < 0.05) continue; // the lamp over the door, and what stands below the floor
    let face = 0,
      least = 9;
    for (let k = 0; k < 6; k++) {
      const off = Math.abs(((Math.atan2(x, z) - hex.rot - (k * Math.PI) / 3 + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
      if (off < least) {
        least = off;
        face = k;
      }
    }
    const turn = hex.rot + (face * Math.PI) / 3,
      u = x * Math.cos(turn) - z * Math.sin(turn);
    near[face].add(`${Math.min(hex.n - 1, Math.floor(y / storeyHeight))}:${u < 0 ? 0 : 1}`);
  }
  for (const [f, face] of faces.entries()) {
    if (face.doorFace === 0) near[f].delete('0:0'); // the door stands there, with its lamp
    const far = new Set();
    for (let i = 0; i < hex.n; i++)
      for (let k = 0; k < 2; k++) {
        if (i === 0 && k === 0 && face.doorFace === 0) continue; // the door
        if (!rollUnder(dressRoll(face.key, 0, i, k, DRESS_SALT.skip), shareStep(i === 0 || face.side ? 0.45 : 0.15))) far.add(`${i}:${k}`);
      }
    assert.deepEqual([...near[f]].sort(), [...far].sort(), `face ${f}`);
  }
  assert.equal(kit.farDress(hex, ROOF_ROOM.part, 0), null, 'no room on its roof');
  // a courtyard house of one block keeps a wing's key for each of its far walls
  const one = court({ form: 'courtyard' });
  assert.equal(unpackFarDress(kit.farDress(one, 2, 0)).key, dressKey(one.seed, 2));
});

test("a far round tower in a planned town is the near tower's drum under its cone, dressed as its windows", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const added = [];
  const town = { add: (...a) => (added.push(a), ['cyl16', added.length - 1]) };
  const { farHouse } = createTownHouses({ houseKit: kit });
  const s = court({ form: 'round', pitched: true, n: undefined, rise: 2 });
  farHouse(town, s, s.x, s.y, s.z, s.rot);
  const drum = added.find(a => a[0] === 'cyl16'),
    cone = added.find(a => a[0] === 'cone');
  assert.ok(drum && cone, 'a drum and a cone');
  assert.equal(drum[7], s.rot, 'the drum is turned as the house is: its windows keep the near bearings');
  assert.ok(Math.abs(drum[5] - (s.h + 5 + 1.8 + 0.5)) < 1e-9, "from under the ground to the tower's top");
  assert.equal(unpackFarDress(drum[12]).shape, DRESS_SHAPE.drum);
  assert.equal(drum[12].length, 8);
});

test("a far square tower in a planned town is dressed as the kit's tower", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const added = [];
  const town = { add: (...a) => (added.push(a), ['box', added.length - 1]) };
  const { farHouse } = createTownHouses({ houseKit: kit });
  const s = court({ form: 'tower', pitched: true, n: undefined, rise: 2 });
  farHouse(town, s, s.x, s.y, s.z, s.rot);
  const wall = added.find(a => a[0] === 'box');
  assert.ok(wall[12], 'the tower wall carries its dressing');
  assert.equal(unpackFarDress(wall[12]).stepA, shareStep(0.15));
});

test("a far wall's dressing carries its windows' round heads, its ground storey's material and a boarded front", () => {
  const all = packFarDress({
    key: 1,
    layout: DRESS_LAYOUT.body,
    window: [2.55, 2.55],
    arched: true,
    foot: DRESS_FOOT.rubble,
    boarded: true,
    lite: true,
  });
  assert.ok(all[4] < 2 ** 24, 'the fifth float stays exact');
  const back = unpackFarDress(all);
  assert.deepEqual([back.arched, back.foot, back.boarded, back.lite], [true, DRESS_FOOT.rubble, true, true]);
  assert.deepEqual(back.window, [2.55, 2.55]);
  const none = unpackFarDress(packFarDress({ key: 1 }));
  assert.deepEqual([none.arched, none.foot, none.boarded], [false, DRESS_FOOT.walls, false], 'a missing number reads as none');
  // a house's far wall asks for them as its body builds them: arched by its style's share, its ground storey of stone under a
  // stone house's plaster, of rubble under a rubble house's framing, boarded as its spec is
  const styles = {
    stone: { ...STYLE, material: 'stone', archedWindows: 1 },
    plain: { ...STYLE },
  };
  const kit = createHouseKit({ shapes, styles });
  const base = court({ form: 'gable', style: 'stone', party: [0, 0, 0], shop: undefined, doorK: undefined });
  const stone = unpackFarDress(kit.farDress(base, 0, 0));
  assert.deepEqual([stone.arched, stone.foot, stone.boarded], [true, DRESS_FOOT.stone, false]);
  assert.equal(
    unpackFarDress(kit.farDress({ ...base, rubble: true })).foot,
    DRESS_FOOT.walls,
    'rubble to the eaves: the far wall is rubble',
  );
  assert.equal(unpackFarDress(kit.farDress({ ...base, rubble: true, timber: true })).foot, DRESS_FOOT.rubble);
  assert.equal(unpackFarDress(kit.farDress({ ...base, style: 'plain' })).foot, DRESS_FOOT.walls);
  assert.equal(unpackFarDress(kit.farDress({ ...base, boarded: true })).boarded, true);
  assert.equal(unpackFarDress(kit.farDress({ ...base, boarded: true, arch: true })).boarded, false, 'no boards over a carriage arch');
});

test("a wooden house's far wall is dressed as the planks its near body lays, and no other house's is", () => {
  const styles = { wood: { ...STYLE, material: 'wood' }, stone: { ...STYLE, material: 'stone' }, plain: { ...STYLE } };
  const kit = createHouseKit({ shapes, styles });
  const house = style => court({ form: 'gable', style, party: [0, 0, 0], shop: undefined, doorK: undefined });
  assert.deepEqual(unpackFarDress(kit.farDress(house('wood'), 0, 0)), {
    ...unpackFarDress(kit.farDress(house('wood'), 0, 0)),
    wood: true,
    planks: true,
  });
  for (const style of ['stone', 'plain']) {
    const far = unpackFarDress(kit.farDress(house(style), 0, 0));
    assert.deepEqual([far.wood, far.planks], [false, false], style);
  }
  // a wooden house of rubble stone is rubble to the eaves; framed upper storeys stand on a rubble ground storey in planks
  const rubble = { ...house('wood'), rubble: true };
  assert.equal(unpackFarDress(kit.farDress(rubble, 0, 0)).planks, false);
  assert.equal(unpackFarDress(kit.farDress({ ...rubble, timber: true }, 0, 0)).planks, true);
  assert.equal(unpackFarDress(packFarDress({ key: 1, planks: true })).planks, true);
  // the facade reads that bit as planks, boards 0.42 m wide as the kit's planks texture at its usual scale lays them
  const glsl = facadeColorGLSL({
    scale: '0.14',
    gain: '1.75',
    base: '2.2',
    windows: '1.0',
    gas: '0.0',
    storey: '3.0',
    timber: '0.0',
    windowW: '0.0',
    windowH: '0.0',
  });
  assert.match(glsl, /\(dW >> 22u\) & 1u\) == 1u\) \{ \/\/ a wooden house's walls are planks/);
  assert.match(glsl, /along \/ 0\.42/);
  assert.match(glsl, /plankTone \/ max\(tx \* 1\.75/);
  assert.match(
    glsl,
    /vec3 shc = body \? dShut \* own \* vec3\(0\.78, 0\.62, 0\.46\)/,
    "a body house's shutters are kit wood: the colour given them, warmed as the wood warms it",
  );
});

test('a boarded front nails planks over its door and the windows its rolls board, near as the far wall reads them', () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  const wood = KIT_KEYS.indexOf('wood'),
    s = court({ form: 'gable', party: [0, 0, 0], shop: false, doorK: undefined, doorCol: 0, w: 14 });
  const woodOf = spec => kit.housesFromSpecs([spec], []).kits[wood].position.length / 3;
  const plain = woodOf(s),
    boarded = woodOf({ ...s, boarded: true });
  const nc = Math.floor((s.w - 0.7) / (STYLE.windowW + 1.2)),
    key = dressKey(s.seed);
  let windows = 0;
  for (let k = 1; k < nc; k++) if (rollUnder(dressRoll(key, 0, 0, k, DRESS_SALT.board), shareStep(BOARDS.share))) windows++;
  const box = 36; // a unit box's vertices
  assert.equal(boarded - plain, box * (BOARDS.door.length + windows * BOARDS.window.length));
  // the house's own stream runs on as it did: the boards change nothing else it builds
  const glass = KIT_KEYS.indexOf('glass');
  assert.deepEqual(
    kit.housesFromSpecs([{ ...s, boarded: true }], []).kits[glass].position,
    kit.housesFromSpecs([s], []).kits[glass].position,
  );
});

test("a window's curtains, inner shutter and glazing bars stand in the shell, as a block without its small parts shows them", () => {
  const kit = createHouseKit({ shapes, styles: { town: STYLE } });
  // a placer on a house's front that notes where each part goes: [along, up, out, width, height]
  const put = Object.assign((builder, shape, colour, u, y, out, sx, sy) => builder.add(shape, colour, [u, y, out, sx, sy]), {
    face: 0,
    halfWidth: 4,
    halfDepth: 4,
  });
  // lay one window into a kit of plain recorders, by its rolls (pick), and see what each kind holds
  const laid = pick => {
    const B = {},
      got = Object.fromEntries(KIT_KEYS.map(k => [k, []]));
    for (const k of KIT_KEYS) B[k] = { add: (shape, colour, at) => got[k].push(at), raw() {}, tv: 0 };
    kit.kitWindow(B, put, 0, 1, 0.9, 1.3, { frame: [0.1, 0.1, 0.1], sill: [0.5, 0.5, 0.5], dry: true, pick });
    return got;
  };
  const curtained = laid(salt => (salt === DRESS_SALT.curtain ? 0.1 : salt === DRESS_SALT.curtainWidth ? 0.5 : 0.5));
  const cw = 0.9 * (0.16 + 0.22 * 0.5);
  assert.equal(curtained.glass[0][3].toFixed(4), (0.9 - 2 * cw).toFixed(4), 'the glass only between the curtains');
  const standIns = curtained.wood.filter(([, , out]) => out === 0.035);
  assert.equal(standIns.length, 4, 'two curtains, the valance and the bottom rail in the shell, in the glass plane');
  assert.ok(
    curtained.wood.some(([u, , out, sx]) => u === 0 && out > 0.07 && sx === 0.045),
    'the mullion stands in the shell',
  );
  const shut = laid(salt =>
    salt === DRESS_SALT.curtain ? 0.9 : salt === DRESS_SALT.inner ? 0.1 : salt === DRESS_SALT.innerSide ? 0.2 : 0.5,
  );
  assert.equal(shut.glass[0][3], 0.45, 'half the light open beside an inner shutter');
  assert.equal(shut.wood.filter(([, , out]) => out === 0.035).length, 2, 'the shutter and the bottom rail');
});
