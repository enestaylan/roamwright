import assert from 'node:assert/strict';
import test from 'node:test';
import { createKindList, defineKind } from '../runtime/kinds/kinds.js';
import { Group, Matrix4, MeshStandardMaterial } from 'three';
import { createHouseKit, createPooledKit, createUnitShapes, TOWN_HOUSE_METRICS } from '../index.js';
import { cutKit } from '../geometry/towns/house-kit-cut.js';
import { LEVEL_GRAIN, createKitFrame, facePut, finishedKitParts } from '../geometry/towns/house-kit-frame.js';
import { kitDecal, kitSmudge, kitSoot, kitStain, kitTilled, kitWear } from '../geometry/towns/house-kit-marks.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { baysOf, doorAlong, middleDoor } from '../geometry/towns/house-kit-courtyard.js';
import { BUILT_DOME, builtDomeForm } from '../geometry/towns/house-kit-dome.js';
import { C } from '../geometry/builder/primitives.js';
import { buildThing } from '../geometry/props/thing-kinds.js';
import { createHouseKitMaterials, createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { crenellatedHead } from '../geometry/towns/keep-parts.js';
import { tellLandHouses } from '../geometry/towns/land-houses.js';

const shapes = createUnitShapes();

// Every array of a kit's kinds holds finite numbers, whole triangles, and indices inside its vertices.
function assertSound(parts) {
  for (const p of parts) {
    const vertices = p.position.length / 3;
    if (!p.index) assert.equal(p.position.length % 9, 0);
    for (const name of ['position', 'normal', 'color']) for (const v of p[name] ?? []) assert.ok(Number.isFinite(v), name);
    if (p.index) for (const i of p.index) assert.ok(i >= 0 && i < vertices);
  }
}
const vertexCount = parts => parts.reduce((sum, p) => sum + p.position.length / 3, 0);
// Houses of one kind of land are told by a world, here in a list of the tests' own.
const landKinds = createKindList();
tellLandHouses(undefined, { list: landKinds });

const spec = (form, extra = {}) => ({
  x: 4,
  y: 0,
  z: -6,
  w: 9,
  d: 8,
  h: 7,
  rot: 0.3,
  form,
  style: 'any',
  col: [0.6, 0.55, 0.5],
  rc: [0.4, 0.25, 0.2],
  seed: 7,
  rise: 3,
  n: 2,
  ...extra,
});

test('a finished kit hands over each kind with its sphere, and nothing can be built into it after', () => {
  const { kitNew, genHouse } = createHouseKit({ shapes });
  const kit = kitNew(),
    like = kitNew();
  genHouse(kit, spec('gable'));
  genHouse(like, spec('gable'));
  const parts = finishedKitParts(kit);
  assert.equal(parts.length, KIT_KEYS.length);
  assertSound(parts);
  KIT_KEYS.forEach((kind, i) => {
    const { sphere, ...arrays } = parts[i];
    assert.deepEqual(arrays, like[kind].parts(true, true), kind);
    const position = arrays.position;
    for (let at = 0; at < position.length; at += 3) {
      const [x, y, z, radius] = [...sphere];
      assert.ok(Math.hypot(position[at] - x, position[at + 1] - y, position[at + 2] - z) <= radius + 1e-3);
    }
  });
  assert.ok(parts[KIT_KEYS.indexOf('wall')].position.length > 0);
  assert.throws(() => kit.wall.parts(true));
});

test('a house kit with nothing passed but its shapes builds every form, build and extra', () => {
  const kit = createHouseKit({ shapes });
  const forms = ['gable', 'hip', 'body', 'flat', 'round', 'tower', 'dome', 'courtyard', undefined];
  const specs = [
    ...forms.map((form, i) =>
      spec(form, {
        seed: 11 + i,
        brick: [0.6, 0.45, 0.35],
        party: [0, 0, 0],
        extra: i % 3 === 0 ? 'butt' : i % 3 === 1 ? 'belvedere' : undefined,
      }),
    ),
    spec('gable', { ruin: 0.5 }),
    spec('courtyard', {
      court: [4, 3],
      up: [1, -2, 3, 2.5, 2.4],
      wind: [-3, 2, 0],
      windH: 3,
      dome: [2, 2, 1.4, 0.2],
      rc: [0.2, 0.4, 0.5],
      col: [0.8, 0.7, 0.55],
      brick: [0.6, 0.45, 0.35],
      party: [0, 0, 0],
      shop: true,
    }),
    spec('courtyard', { hex: true, crenel: true, brick: [0.6, 0.45, 0.35], party: [0, 0, 0] }),
    { x: 0, y: 0, z: 0, seed: 3, build: 'washing', ax: -2, ay: 5, az: 0, bx: 2, by: 5.2, bz: 0.5 },
    { x: 0, y: 0, z: 0, seed: 4, build: 'laneBeam', ax: -2, ay: 6, az: 0, bx: 2, by: 6, bz: 0 },
    { x: 0, y: 0, z: 0, seed: 5, build: 'minaret', tower: { height: 18 } },
    { x: 0, y: 0, z: 0, seed: 6, build: 'minaret', tower: { form: 'spire', shaft: 10 } },
  ];
  const { kits, ends, lit } = kit.housesFromSpecs(specs);
  assert.equal(kits.length, KIT_KEYS.length);
  assert.equal(ends.length, specs.length);
  assert.equal(lit.length, specs.length);
  assertSound(kits);
  // each house adds to the kit, and where each ends never goes back
  for (let i = 1; i < ends.length; i++) {
    assert.ok(
      ends[i].some((count, k) => count > ends[i - 1][k]),
      'house ' + i + ' added nothing',
    );
    assert.ok(ends[i].every((count, k) => count >= ends[i - 1][k]));
  }
  for (const windows of lit) for (const w of windows) assert.equal(w.filter(Number.isFinite).length, 5);
});

test('a shuttered house has two leaves over each of its openings, and is else the house it was', () => {
  const kit = createHouseKit({ shapes }),
    wood = told => kit.housesFromSpecs([spec('hip', told)]).kits[KIT_KEYS.indexOf('wood')],
    open = wood({ extra: () => {} }),
    shut = wood({ extra: 'shuttered', leaf: [10 / 255, 8 / 255, 5 / 255] }),
    leaves = (shut.position.length - open.position.length) / 3 / shapes.boxF.attributes.position.count;
  assert.ok(leaves >= 8 && leaves % 2 === 0, leaves + ' leaves');
  assert.deepEqual(shut.position.slice(0, open.position.length), open.position);
  assert.deepEqual([...shut.color.slice(-3)], [10, 8, 5], 'in the color it is told');
});

test('a hollow house has no floor between its storeys, where a closed one has one at each', () => {
  const kit = createHouseKit({ shapes });
  // the level faces over the middle of its footprint, above the plinth and under the eaves
  const floors = extra => {
    const house = spec('gable', { rot: 0, n: 3, h: 9, party: [0, 0, 0], ...extra });
    let level = 0;
    for (const p of kit.housesFromSpecs([house]).kits)
      for (let t = 0; t < p.position.length; t += 9) {
        if (Math.abs(p.normal[t + 1]) < 0.99) continue;
        const x = (p.position[t] + p.position[t + 3] + p.position[t + 6]) / 3 - house.x,
          y = (p.position[t + 1] + p.position[t + 4] + p.position[t + 7]) / 3 - house.y,
          z = (p.position[t + 2] + p.position[t + 5] + p.position[t + 8]) / 3 - house.z;
        if (Math.abs(x) < house.w / 2 - 0.5 && Math.abs(z) < house.d / 2 - 0.5 && y > 0.7 && y < house.h - 0.5) level++;
      }
    return level;
  };
  assert.ok(floors({}) > 0, 'a closed house is floored at its storey lines');
  assert.equal(floors({ hollow: true }), 0);
});

test('a low round house builds under a dome or a cone, inside its lot but for its door, into the shared kit', () => {
  const kit = createHouseKit({ shapes });
  for (const cap of ['dome', 'cone']) {
    const house = spec('roundhouse', { cap, r: 3.6, h: 6, rot: 0, party: [0, 0, 0] });
    const { kits, lit } = kit.housesFromSpecs([house]);
    assert.equal(kits.length, KIT_KEYS.length, 'no material of its own');
    assertSound(kits);
    assert.ok(vertexCount(kits) > 0);
    for (const w of lit[0]) assert.equal(w.filter(Number.isFinite).length, 5);
    let reach = 0;
    let behind = 0;
    for (const p of kits)
      for (let i = 0; i < p.position.length; i += 3) {
        const dx = p.position[i] - house.x;
        const dz = p.position[i + 2] - house.z;
        reach = Math.max(reach, Math.hypot(dx, dz));
        if (dz < 0) behind = Math.max(behind, Math.hypot(dx, dz));
      }
    assert.ok(behind <= house.d / 2, `${cap}: the back of the drum stays inside the lot (${behind.toFixed(2)} m)`);
    assert.ok(reach <= house.d / 2 + 1.2, `${cap}: only the door's step and hood reach past it (${reach.toFixed(2)} m)`);
  }
  // a spec without `r` takes its drum from its footprint
  assertSound(kit.housesFromSpecs([spec('roundhouse', { cap: 'cone' })]).kits);
});

test("a style's arched windows take half-round heads, a stone arch over each in stone, and a share of 0 changes nothing", () => {
  const style = (archedWindows, extra = {}) => ({
    material: 'stone',
    storey: 3,
    timber: 0,
    jetty: 0,
    shutters: 0,
    shops: 0,
    balconies: 0,
    windowW: 0.8,
    windowH: 1.6,
    frame: 0x333333,
    door: 0x222222,
    trim: 0x999999,
    ...(archedWindows !== undefined && { archedWindows }),
    ...extra,
  });
  const kit = createHouseKit({
    shapes,
    styles: { arched: style(1), none: style(0), unset: style(undefined), low: style(1, { windowH: 0.8 }) },
  });
  const count = (built, kind) => built.kits[KIT_KEYS.indexOf(kind)].position.length / 3;
  for (const form of ['gable', 'roundhouse']) {
    const build = name => kit.housesFromSpecs([spec(form, { style: name, cap: 'dome', party: [0, 0, 0] })]);
    const arched = build('arched'),
      none = build('none');
    assertSound(arched.kits);
    assert.deepEqual(none.kits, build('unset').kits, `${form}: a share of 0 is no share`);
    for (const kind of ['glass', 'trim', 'stone']) assert.ok(count(arched, kind) > count(none, kind), `${form}: arched heads add ${kind}`);
    assert.equal(arched.lit[0].length, none.lit[0].length, `${form}: the same windows lit`);
  }
  // a window too low to leave light under an arch keeps its square head
  const low = kit.housesFromSpecs([spec('gable', { style: 'low' })]),
    lowNone = createHouseKit({ shapes, styles: { low: style(0, { windowH: 0.8 }) } }).housesFromSpecs([spec('gable', { style: 'low' })]);
  assert.deepEqual(low.kits, lowNone.kits);
});

test("a style's built dome stands round on its drum over an oblong house, in gores of lead or stone under a lantern", () => {
  const style = dome => ({
    material: 'stone',
    storey: 3,
    timber: 0,
    jetty: 0,
    shutters: 0,
    shops: 0,
    balconies: 0,
    windowW: 0.8,
    windowH: 1.2,
    frame: 0x333333,
    door: 0x222222,
    trim: 0x999999,
    ...(dome && { dome }),
  });
  const kit = createHouseKit({ shapes, styles: { built: style({ lantern: 4 }), plain: style(null) } });
  const count = (built, kind) => built.kits[KIT_KEYS.indexOf(kind)].position.length / 3;
  // an oblong house 24 m by 12 m: its dome is as wide as the shorter side allows, round, and over the roof's middle
  const house = (name, extra = {}) => spec('dome', { style: name, w: 24, d: 12, h: 9, rot: 0, x: 0, z: 0, ...extra });
  const lead = kit.housesFromSpecs([house('built')]),
    stone = kit.housesFromSpecs([house('built', { domeStone: true })]),
    plain = kit.housesFromSpecs([house('plain')]);
  assertSound(lead.kits);
  assertSound(stone.kits);
  const roof = lead.kits[KIT_KEYS.indexOf('roof')].position;
  let minX = Infinity,
    maxX = -Infinity,
    minZ = Infinity,
    maxZ = -Infinity;
  for (let i = 0; i < roof.length; i += 3) {
    minX = Math.min(minX, roof[i]);
    maxX = Math.max(maxX, roof[i]);
    minZ = Math.min(minZ, roof[i + 2]);
    maxZ = Math.max(maxZ, roof[i + 2]);
  }
  assert.ok(
    Math.abs(maxX - minX - (maxZ - minZ)) < 1e-3,
    `round, not stretched (${(maxX - minX).toFixed(2)} by ${(maxZ - minZ).toFixed(2)} m)`,
  );
  assert.ok(Math.abs(maxX + minX) < 1e-3 && Math.abs(maxZ + minZ) < 1e-3, 'centred on the roof');
  assert.ok(maxZ - minZ <= 12, 'no wider than the house is deep');
  // lead sheet is drawn in the kit's roof, stone in its stone; neither in the cloth the plain dome is drawn in
  assert.ok(count(lead, 'roof') > 0 && count(stone, 'roof') === 0);
  assert.ok(count(stone, 'stone') > count(lead, 'stone'));
  assert.ok(count(lead, 'cloth') < count(plain, 'cloth'), 'only the finials are left in cloth');
  // a dome over 4 m in radius has a lantern: a ring of dark openings round its little drum, more glass than a small one's
  const small = kit.housesFromSpecs([house('built', { w: 8, d: 7 })]);
  assert.ok(count(lead, 'glass') > count(small, 'glass'));
  // a round house under a built dome keeps its drum as the dome's drum
  const round = kit.housesFromSpecs([spec('roundhouse', { style: 'built', cap: 'dome', r: 3.6, h: 6, party: [0, 0, 0] })]);
  assertSound(round.kits);
  assert.ok(count(round, 'roof') > 0);
});

test("a look's dome form: a saucer under its radius, the builder's drum over it, a lantern only on the great ones", () => {
  // what a look leaves out is BUILT_DOME's: the drum a share of the width, kept between 0.8 and 3.2 m
  assert.deepEqual(builtDomeForm({}, 3), { rise: BUILT_DOME.rise, drum: 0.8, laid: 'sheet', lantern: false });
  assert.deepEqual(builtDomeForm({}, 12), { rise: BUILT_DOME.rise, drum: 12 * 2 * BUILT_DOME.drum, laid: 'sheet', lantern: true });
  const look = { rise: 1, lantern: 9, laid: 'tile', saucer: { under: 4.5, rise: 0.5, drum: 0.4, laid: 'plaster' } };
  // a house's dome is a low saucer on its own low drum, whatever drum its builder gives
  assert.deepEqual(builtDomeForm(look, 3, 0.75), { rise: 0.5, drum: 0.4, laid: 'plaster', lantern: false });
  // a temple's keeps its builder's drum and the look's rise, and has no lantern under the look's radius for one
  assert.deepEqual(builtDomeForm(look, 6.6, 1.6), { rise: 1, drum: 1.6, laid: 'tile', lantern: false });
  assert.deepEqual(builtDomeForm(look, 9.5, 3.2), { rise: 1, drum: 3.2, laid: 'tile', lantern: true });
  // a saucer that names no material takes the look's
  assert.equal(builtDomeForm({ laid: 'stone', saucer: { under: 5, rise: 0.6, drum: 0 } }, 2).laid, 'stone');
  // a town of blue tile and cream plaster domes lays each by its hue, however light or dark its colour was made
  const town = {
      laid: 'tile',
      laidBy: [
        [0x2f6f80, 'tile'],
        [0xd8d0bc, 'plaster'],
        [0x8fa39c, 'sheet'],
      ],
    },
    linear = (hex, k = 1) => C(hex).map(v => v * k);
  assert.equal(builtDomeForm(town, 3, 0.75, linear(0x3a7a8a, 0.92)).laid, 'tile');
  assert.equal(builtDomeForm(town, 3, 0.75, linear(0xc8b898, 1.08)).laid, 'plaster');
  assert.equal(builtDomeForm(town, 3, 0.75, linear(0x8fa39c, 0.9)).laid, 'sheet');
  // with no colour, or no list, the look's own
  assert.equal(builtDomeForm(town, 3, 0.75).laid, 'tile');
  assert.equal(builtDomeForm({ laid: 'plaster' }, 3, 0.75, linear(0x2f6f80)).laid, 'plaster');
  // a saucer that names its material keeps it whatever the colour
  assert.equal(builtDomeForm({ ...town, saucer: { under: 5, rise: 0.6, drum: 0, laid: 'stone' } }, 2, 0, linear(0xd8d0bc)).laid, 'stone');
});

test("a courtyard house's roof dome in its town's look is built: laid as the look says, a low saucer, a lantern on a great one", () => {
  const kit = createHouseKit({ shapes });
  const count = (built, kind) => built.kits[KIT_KEYS.indexOf(kind)].position.length / 3;
  const top = (built, kind) => {
    const p = built.kits[KIT_KEYS.indexOf(kind)].position;
    let high = -Infinity;
    for (let i = 1; i < p.length; i += 3) high = Math.max(high, p[i]);
    return high;
  };
  const house = (r, drum, domeLook) =>
    kit.housesFromSpecs([
      spec('courtyard', {
        w: 26,
        d: 26,
        h: 8,
        n: 2,
        rot: 0,
        x: 0,
        z: 0,
        dome: [0, 0, r, 0.15, drum],
        party: [0, 0, 0],
        ...(domeLook && { domeLook }),
      }),
    ]);
  const saucer = { under: 4.5, rise: 0.5, drum: 0.4 },
    ribbed = house(3, undefined),
    sheet = house(3, undefined, { laid: 'sheet', saucer }),
    tile = house(3, undefined, { laid: 'tile', saucer }),
    stone = house(3, undefined, { laid: 'stone', saucer }),
    plaster = house(3, undefined, { laid: 'plaster', saucer });
  for (const built of [sheet, tile, stone, plaster]) assertSound(built.kits);
  // its ribs gone: a built dome puts far less in the walls than the ribbed one's 72 boxes
  assert.ok(count(sheet, 'wall') < count(ribbed, 'wall'));
  // sheet in gores and tile in one shell, both in the roof; stone in the stone; limewashed plaster in the walls, nothing in the roof
  assert.ok(count(sheet, 'roof') > 0 && count(tile, 'roof') > 0 && count(sheet, 'roof') !== count(tile, 'roof'));
  assert.equal(count(stone, 'roof'), 0);
  assert.ok(count(stone, 'stone') > count(sheet, 'stone'));
  assert.equal(count(plaster, 'roof'), 0);
  assert.ok(count(plaster, 'wall') > count(sheet, 'wall'));
  // a saucer on a low drum stands lower than the ribbed half sphere on its 0.75 m drum
  assert.ok(top(sheet, 'roof') < top(ribbed, 'roof') - 1, `${top(sheet, 'roof').toFixed(2)} against ${top(ribbed, 'roof').toFixed(2)}`);
  // a drum too low for lights has none: the saucer's house has fewer windows than the ribbed one's
  assert.ok(count(sheet, 'glass') < count(ribbed, 'glass'));
  // a great dome on its builder's drum takes a lantern from the look's radius for one: its little drum's dark openings
  const great = { rise: 1, lantern: 9, laid: 'tile', saucer },
    hall = house(9.5, 3.2, great),
    temple = house(9.5, 3.2, { ...great, lantern: 12 });
  assertSound(hall.kits);
  assert.ok(count(hall, 'glass') > count(temple, 'glass'));
  assert.ok(top(hall, 'roof') > top(temple, 'roof'), 'the lantern caps the dome');
});

test('a gored dome is a half sphere of radius 0.5 in flat gores, round in plan, its normals facing out', () => {
  const g = shapes.domeGored,
    p = g.attributes.position.array,
    n = g.attributes.normal.array;
  assert.equal(p.length / 9, 16 * (2 * 7 - 1));
  for (let i = 0; i < p.length; i += 3) {
    const r = Math.hypot(p[i], p[i + 1], p[i + 2]);
    assert.ok(Math.abs(r - 0.5) < 1e-6 && p[i + 1] >= -1e-9 && p[i + 1] <= 0.5 + 1e-9);
    assert.ok(p[i] * n[i] + p[i + 1] * n[i + 1] + p[i + 2] * n[i + 2] > 0, 'outward');
  }
});

test('a direct house spec gives its wind tower a default height', () => {
  const kit = createHouseKit({ shapes });
  const direct = spec('courtyard', {
    brick: [0.6, 0.45, 0.35],
    party: [0, 0, 0],
    up: [1, -2, 3, 2.5, 2.4],
    wind: [-3, 2, 0],
  });
  const { kits } = kit.housesFromSpecs([direct]);
  assertSound(kits);
  assert.deepEqual(kits, kit.housesFromSpecs([{ ...direct, windH: 3.6 }]).kits, 'the default is the planner’s 3.6 m base height');
});

test('a house is the same house built twice, and lean only by its finer parts', () => {
  const kit = createHouseKit({ shapes });
  const one = kit.housesFromSpecs([spec('courtyard', { brick: [0.6, 0.45, 0.35], party: [0, 0, 0] })]);
  const again = kit.housesFromSpecs([spec('courtyard', { brick: [0.6, 0.45, 0.35], party: [0, 0, 0] })]);
  assert.deepEqual(
    one.kits.map(p => p.position.length),
    again.kits.map(p => p.position.length),
  );
  assert.deepEqual(one.lit, again.lit);
  const lean = kit.housesFromSpecs([spec('courtyard', { brick: [0.6, 0.45, 0.35], party: [0, 0, 0] })], [], { lean: true });
  assert.ok(vertexCount(lean.kits) < vertexCount(one.kits));
  assert.deepEqual(lean.lit, one.lit);
});

test("a world's own forms, builds, extras, styles and palette are used", () => {
  let built = 0;
  const kinds = createKindList(),
    farm = createKindList();
  defineKind('house', 'hut', { title: 'Hut', form: (k, house, s) => k.wood.box(0, 0, 0, s.w, s.h, s.d, s.col) }, { list: kinds });
  defineKind('house', 'cottage', { title: 'Cottage', form: 'gable' }, { list: kinds });
  defineKind('house', 'hut', { title: 'Round hut', form: 'round' }, { list: farm });
  const kit = createHouseKit({
    shapes,
    kinds,
    styles: {
      bare: {
        material: 'stone',
        storey: 3,
        timber: 0,
        jetty: 0,
        shutters: 0,
        shops: 0,
        balconies: 0,
        windowW: 1,
        windowH: 1.5,
        frame: 0x333333,
        door: 0x222222,
        trim: 0x999999,
        bareRoof: true,
        litShare: 0,
      },
    },
    palette: {
      windowLight: [
        [1, 1, 1],
        [1, 1, 1],
        [1, 1, 1],
      ],
    },
    builds: { pole: k => k.wood.box(0, 0, 0, 0.2, 4, 0.2, [0.3, 0.2, 0.1]) },
    extras: { counted: () => built++ },
  });
  const { kits } = kit.housesFromSpecs([
    spec('hut', { extra: 'counted' }),
    spec('cottage', { style: 'bare' }),
    { x: 0, y: 0, z: 0, seed: 1, build: 'pole' },
  ]);
  assert.equal(built, 1);
  assert.ok(kits[KIT_KEYS.indexOf('wood')].position.length > 0);
  assert.deepEqual(kit.palette.windowLight[0], [1, 1, 1]);
  assert.deepEqual(kit.palette.black, [0, 0, 0]);

  // the same name is another house in the world beside it on the page
  const hut = [spec('hut')],
    round = createHouseKit({ shapes, kinds: farm }).housesFromSpecs(hut).kits;
  assertSound(round);
  assert.notDeepEqual(round, kit.housesFromSpecs(hut).kits);
});

test('a house of a kind that nobody told of is left out and said, and its neighbours stand', t => {
  const said = t.mock.method(console, 'error', () => {}),
    kit = createHouseKit({ shapes }),
    { ends, kits } = kit.housesFromSpecs([spec('gable'), spec('gabel'), spec('gable')]);
  assert.equal(ends.length, 3);
  assert.deepEqual(ends[1], ends[0]);
  assertSound(kits);
  assert.equal(said.mock.callCount(), 1);
  assert.match(said.mock.calls[0].arguments[0], /1 left out \(row 1\).*no house "gabel"\. Did you mean "gable"/);
  assert.equal(kit.farDress(spec('gabel')), null);
});

test('a kit is cut into cells that hold all its parts', () => {
  const kit = createHouseKit({ shapes });
  const B = kit.kitNew();
  for (const k of KIT_KEYS) B[k].pb = []; // each part's start noted, so the kit can be cut
  for (let i = 0; i < 4; i++) kit.genHouse(B, spec(i % 2 ? 'flat' : 'gable', { x: i * 30, seed: 20 + i }));
  const whole = KIT_KEYS.reduce((sum, k) => sum + B[k].count / 3, 0); // a builder counts its position floats
  const cells = cutKit(B, 16);
  assert.equal(cells.length, KIT_KEYS.length);
  // every corner of every triangle, whether they are shared or not
  const drawn = ({ index, position }) => index ?? Uint32Array.from({ length: position.length / 3 }, (_, i) => i),
    apart = (parts, key) => {
      const size = parts[key].length / (parts.position.length / 3);
      return Array.from(drawn(parts), corner => parts[key].slice(corner * size, corner * size + size));
    };
  assert.equal(
    cells.flat().reduce((sum, c) => sum + drawn(c.parts).length, 0),
    whole,
  );
  const indexed = cutKit(B, 16, true, true).flat();
  assert.ok(vertexCount(indexed.map(c => c.parts)) < whole);
  const original = cells.flat();
  assert.equal(indexed.length, original.length);
  for (const [i, { parts, small, sphere }] of indexed.entries()) {
    assert.equal(small, original[i].small);
    assert.deepEqual(sphere, original[i].sphere);
    for (const key of Object.keys(original[i].parts))
      if (key !== 'index') assert.deepEqual(apart(parts, key), apart(original[i].parts, key));
  }
});

test("a courtyard house's door stands in one of its front's bays", () => {
  for (const w of [3, 6.5, 11, 19]) {
    const bays = baysOf(w);
    assert.ok(bays >= 1);
    assert.ok(Math.abs(doorAlong(w, middleDoor(w))) <= w / 2);
    for (let k = 0; k < bays; k++) assert.ok(Math.abs(doorAlong(w, k)) < w / 2);
  }
});

test('a pooled kit with no workers builds its houses on the page, in their places', async () => {
  const kit = createHouseKit({ shapes });
  const here = kit.housesFromSpecs([spec('gable')]).kits;
  const PooledKit = createPooledKit({
    houseKit: kit,
    pool: { pooled: () => false, ready() {}, runOrHere: () => assert.fail() },
    kitMeshes: (parts, parent) => parts.map(p => (parent.add(new Group()), p)),
  });
  const pooledKit = new PooledKit();
  kit.genHouse(pooledKit.kit, spec('gable'));
  const parts = await pooledKit.parts();
  assert.deepEqual(
    parts.map(p => p.position.length),
    here.map(p => p.position.length),
  );
});

test('houses from the workers join a kit whose things share corners, just as the page alone builds it', async () => {
  const kit = createHouseKit({ shapes }),
    build = async workers => {
      const PooledKit = createPooledKit({
          houseKit: kit,
          pool: { pooled: () => workers, ready() {}, runOrHere: async (job, args, here) => here() },
          kitMeshes: () => assert.fail(),
        }),
        pooledKit = new PooledKit(),
        thing = (kind, x, seed) => buildThing(pooledKit.kit, kind, { at: new Matrix4().makeTranslation(x, 0, 9), seed });
      thing('basket', 0, 3);
      kit.genHouse(pooledKit.kit, spec('gable'));
      thing('barrel', 2, 4);
      thing('basket', 4, 5);
      kit.genHouse(pooledKit.kit, spec('hip', { x: 30 }));
      return pooledKit.parts();
    },
    alone = await build(false);
  assert.ok(
    alone.some(parts => parts.index),
    'its things share corners',
  );
  assert.deepEqual(await build(true), alone);
});

test('a pooled kit yields between kinds when given a breather and calls kitMeshesPaced', async () => {
  const kit = createHouseKit({ shapes });
  let breaths = 0,
    usedPaced = false;
  const breathe = async () => {
    breaths++;
  };
  const PooledKit = createPooledKit({
    houseKit: kit,
    pool: { pooled: () => false, ready() {}, runOrHere: () => assert.fail() },
    kitMeshes: () => assert.fail('should use kitMeshesPaced when breathe is given'),
    kitMeshesPaced: async (parts, parent, b) => {
      usedPaced = true;
      await b();
      return parts.map(p => (parent.add(new Group()), p));
    },
  });
  const pooledKit = new PooledKit();
  kit.genHouse(pooledKit.kit, spec('gable'));
  await pooledKit.mesh(new Group(), breathe);
  assert.equal(usedPaced, true);
  assert.ok(breaths >= 10, `expected breaths across kit kinds, got ${breaths}`);
});

test('the hide of a beast put into a pooled kit is drawn, with and without houses for the workers, at once and in breaths', async () => {
  const kit = createHouseKit({ shapes }),
    hide = new MeshStandardMaterial(),
    { kitMeshes, kitMeshesPaced } = createHouseKitMeshes({ materials: { ...createHouseKitMaterials(), hide } });
  for (const workers of [false, true])
    for (const breathe of [null, async () => {}]) {
      const PooledKit = createPooledKit({
          houseKit: kit,
          pool: { pooled: () => workers, ready() {}, runOrHere: async (job, args, here) => here() },
          kitMeshes,
          kitMeshesPaced,
        }),
        pooledKit = new PooledKit(),
        parent = new Group();
      kit.genHouse(pooledKit.kit, spec('gable'));
      pooledKit.kit.hide.box(1, 1, 1, 0, 0, 0, [0.4, 0.3, 0.2]);
      const meshes = await pooledKit.mesh(parent, breathe),
        hides = meshes.filter(mesh => mesh.material === hide);
      assert.equal(hides.length, 1, `workers ${workers}, in breaths ${!!breathe}: one mesh of hides`);
      assert.ok(hides[0].geometry.attributes.position.count > 0);
      assert.equal(hides[0].parent, parent);
    }
});

test('a house takes every option its builders read, and each one alone makes it another house or notes something more of it', () => {
  const kit = createHouseKit({ shapes });
  const col = (r, g, b) => [r, g, b];
  const town = { x: 0, y: 0, z: 0, w: 7, d: 8, h: 9, rise: 2.6, rot: 0.4, col: col(0.7, 0.62, 0.5), rc: col(0.45, 0.2, 0.15) };
  const walled = {
    x: 0,
    y: 0,
    z: 0,
    form: 'courtyard',
    col: col(0.78, 0.68, 0.52),
    brick: col(0.5, 0.36, 0.22),
    rc: col(0.2, 0.42, 0.5),
    bare: 0.2,
    screens: 0.5,
    buttress: 0.5,
    crenel: false,
    awning: 0.6,
    shop: false,
    doorK: 1,
    stair: -1,
    rot: 0.3,
    party: [0, 0, 0],
    found: 1.4,
    n: 2,
    w: 9,
    d: 8,
    h: 6.2,
  };
  // [the house, the options that are its own]: the second is the first without them
  const cases = [
    [{ ...town, turn: true, chim: true, chimAt: [1.2, 0.8], rise: 3.2, w: 9, d: 6 }, 'turn'],
    [{ ...town, turn: true, chim: true, chimAt: [1.2, 0.8], rise: 3.2, w: 9, d: 6 }, 'chim'],
    [{ ...town, turn: true, chim: true, chimAt: [1.2, 0.8], rise: 3.2, w: 9, d: 6 }, 'chimAt'],
    [{ ...town, arch: true, w: 8, n: 3, shop: true, rise: 2.4 }, 'arch'],
    [{ ...town, w: 8, n: 3, shop: true, rise: 2.4 }, 'shop'], // (a carriage arch takes the ground floor of its fronts: no shop there)
    [{ ...town, form: 'body', party: [6, 3, 0], streetLit: true }, 'streetLit'],
    [{ ...town, form: 'body', party: [6, 3, 0], streetLit: true }, 'party'],
    [{ ...town, form: 'flat', col2: col(0.8, 0.7, 0.6), h: 6.2 }, 'col2'],
    [{ ...town, form: 'tower', h: 14, rise: 3.5, found: 1.2 }, 'found'],
    [{ ...town, form: 'tower', h: 14, rise: 3.5, skip: 0.7 }, 'skip'],
    [{ ...town, form: 'flat', n: 4, w: 16, h: 12.2, skip: 0.6 }, 'skip'],
    [{ ...town, form: 'hip', n: 3, w: 8, d: 14, h: 9.2, rise: 2.4, sideSkip: 0.9 }, 'sideSkip'],
    [{ ...town, h: 11, lean: 0.03, doorCol: 1, lite: true }, 'doorCol'], // (this house's own roll puts its door in column 2)
    [{ ...town, h: 11, lean: 0.03, doorCol: 2, lite: true }, 'lite'],
    [{ ...town, rubble: true, timber: false, n: 2, litP: 0.9 }, 'litP'],
    [{ ...town, rubble: true, timber: false, n: 2, litP: 0.9 }, 'timber'],
    [{ ...town, w: 12, d: 6, h: 4.2, stalls: { aisle: 2.4, depth: 2.6, bays: 3 }, extra: 'stalls' }, 'stalls'],
    [{ ...town, spikes: { face: 0, n: 5, down: 1.2, out: 0.5 }, extra: 'spikes' }, 'spikes'],
    [{ ...town, occupied: { board: true, mark: true, canopy: true }, extra: 'occupied' }, 'occupied'],
    [{ ...walled, up: [-1.5, -1.5, 3.2, 3, 2.4], wind: [2.5, 2, 0.2], windH: 3.4 }, 'windH'],
    [{ ...walled, w: 16, d: 14, court: [7, 6], dome: [3, -4, 1.6, 0.3, 0.75], crenel: true }, 'dome'],
    [{ ...walled, w: 16, d: 14, court: [7, 6], dome: [3, -4, 1.6, 0.3, 0.75], domeLook: { laid: 'plaster' } }, 'domeLook'],
    [{ ...walled, bare: 0.8, stair: 2, shop: true, loadingBay: true, n: 3, h: 9 }, 'loadingBay'],
    // a stair of 0.27 m risers must fit its face: a house low enough for one
    [{ ...walled, bare: 0.8, stair: 2, shop: true, n: 3, h: 5 }, 'stair'],
    [{ ...walled, party: [4, 6.2, 0], stair: 3, shade: { w: 3, d: 2.4, x: 0.5, z: -1, col: col(0.6, 0.2, 0.15) } }, 'shade'],
    [{ ...walled, gallery: { x: 0, z: -2, w: 4, h: 2.4, d: 2.6, cap: col(0.5, 0.45, 0.4) } }, 'gallery'],
    [{ ...walled, watchTower: true, shop: true }, 'watchTower'],
    [walled, 'buttress'],
    [walled, 'doorK'],
  ];
  // an extra is asked for by name, and reads its own record: without the record the extra is not asked for either
  const extras = ['stalls', 'spikes', 'occupied'];
  // two extras of a world's own, each drawing from the record the spec gives it
  const own = createHouseKit({
    shapes,
    extras: {
      spikes: (k, _house, s) => {
        for (let i = 0; i < s.spikes.n; i++)
          k.wood.box(-s.w / 2 + ((i + 0.5) * s.w) / s.spikes.n, s.h, s.d / 2 + s.spikes.out, 0.1, s.spikes.down, 0.1, [0.2, 0.2, 0.2]);
      },
      occupied: (k, _house, s) => {
        if (s.occupied.board) k.wood.box(0, 0, s.d / 2, s.w, 1, 0.05, [0.3, 0.25, 0.2]);
      },
    },
  });
  const kitOf = option => (extras.includes(option) && option !== 'stalls' ? own : kit);
  const build = (house, option) => kitOf(option).housesFromSpecs([{ ...house, seed: 11 }]);
  // every number a house put in the kit, and the windows it noted as lit
  const numbers = built =>
    built.kits
      .flatMap(parts => Object.values(parts).flatMap(value => (ArrayBuffer.isView(value) ? [...value] : [])))
      .concat(JSON.stringify(built.lit));
  const differs = (one, other) => {
    const a = numbers(one),
      b = numbers(other);
    return a.length !== b.length || a.some((v, i) => v !== b[i]);
  };
  for (const [house, option] of cases) {
    // an option with no plain default is compared with its "none": -1 is no stair, false no shop (left out, a body house rolls
    // for one, and this one's roll gives it a shop)
    const bare = Object.fromEntries(
      Object.entries(house).filter(([key]) => key !== option && !(extras.includes(option) && key === 'extra')),
    );
    if (option === 'stair') bare.stair = -1;
    if (option === 'shop') bare.shop = false;
    const withIt = build(house, option),
      without = build(bare, option);
    for (const [i, parts] of withIt.kits.entries())
      for (const name of ['position', 'normal', 'color'])
        assert.ok((parts[name] ?? []).every(Number.isFinite), `${option}: finite ${name} in part ${i} (${KIT_KEYS[i]})`);
    assert.ok(differs(withIt, without), `${option} alone makes another house`);
  }
});

test('the marks a house wears are placed on their own: soot climbing from an opening, a stain, wear along a wall, a tilled strip and a decal', () => {
  const kit = createHouseKit({ shapes });
  const K = kit.kitNew();
  const front = facePut(0, 4, 3);
  const marks = () => {
    const parts = K.stain.parts(false);
    assert.ok(parts.position.every(Number.isFinite) && parts.normal.length === parts.position.length, 'finite marks with a normal each');
    return parts.position;
  };
  const heights = (position, from) => {
    const ys = [];
    for (let i = from + 1; i < position.length; i += 3) ys.push(position[i]);
    return [Math.min(...ys), Math.max(...ys)];
  };
  const none = marks().length;
  kitSoot(K, front, { u: -1, bottom: 2.2, width: 1, height: 1.4, seed: 0.81 });
  const soot = marks();
  assert.ok(soot.length > none, 'soot is drawn');
  const [low, high] = heights(soot, none);
  assert.ok(Math.abs(low - 2.2) < 1e-6 && Math.abs(high - 3.6) < 1e-6, `it climbs from the opening's head by its height (${low}, ${high})`);
  kitSmudge(K, front, { u: -1, bottom: 2.1, width: 1.6, height: 1.5 });
  const smudged = marks();
  assert.ok(smudged.length > soot.length, 'a smudge is drawn');
  const [foot, head] = heights(smudged, soot.length);
  assert.ok(Math.abs(foot - 2.1) < 1e-6 && Math.abs(head - 3.6) < 1e-6, `a smudge stands from its foot by its height (${foot}, ${head})`);
  kitStain(K, front, { u: 1, top: 4, width: 0.8, height: 1.2, seed: 0.37 });
  assert.ok(marks().length > smudged.length, 'a stain is drawn');
  const stained = marks().length;
  kitWear(K, 3, 2);
  assert.ok(marks().length > stained, 'wear runs along a wall');
  const worn = marks().length;
  kitTilled(K, 1, 0.05, 2, 6, 1.05);
  assert.ok(marks().length > worn, 'and a tilled strip lies on the ground');
  const tilled = marks().length;
  kitDecal(K.stain, [0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], 0.3);
  const decal = marks().length - tilled;
  assert.ok(decal > 0 && decal % 9 === 0, 'and a decal is whole triangles on a wall');
});

test('a minaret or a spire tower is built in place of a house, from its foot at the spec to its tip, in the kit stone', () => {
  const kit = createHouseKit({ shapes });
  for (const tower of [
    { height: 24, balconies: [0.5, 0.7] },
    { form: 'spire', shaft: 12, needle: 8 },
  ]) {
    const at = { x: 30, y: 4, z: -12 };
    const { kits } = kit.housesFromSpecs([{ ...at, rot: 0.4, seed: 9, build: 'minaret', tower }]);
    assertSound(kits);
    const stone = kits[KIT_KEYS.indexOf('stone')];
    let low = Infinity,
      high = -Infinity,
      reach = 0;
    for (let i = 0; i < stone.position.length; i += 3) {
      low = Math.min(low, stone.position[i + 1]);
      high = Math.max(high, stone.position[i + 1]);
      reach = Math.max(reach, Math.hypot(stone.position[i] - at.x, stone.position[i + 2] - at.z));
    }
    const tall = tower.form === 'spire' ? tower.shaft + tower.needle : tower.height;
    assert.ok(Math.abs(low - at.y) < 1e-3, `foot at ${low}`);
    assert.ok(Math.abs(high - (at.y + tall)) < 1e-3, `tip at ${high}, not ${at.y + tall}`);
    assert.ok(reach < 4, `a slender tower, ${reach} m from its middle at most`);
    assert.equal(
      kits.filter((k, i) => i !== KIT_KEYS.indexOf('stone')).every(k => k.position.length === 0),
      true,
      'all stone',
    );
  }
});

test("a tower's `skip` leaves out that share of its windows on every face, and without it the tower is built as before", () => {
  const kit = createHouseKit({ shapes });
  const glass = KIT_KEYS.indexOf('glass');
  const tower = extra => kit.housesFromSpecs([spec('tower', { h: 30, n: 10, w: 12, d: 12, ...extra })]);
  const panes = built => built.kits[glass].position.length;
  const all = tower({}),
    few = tower({ skip: 0.75 });
  assert.ok(panes(few) < panes(all) * 0.5, `${panes(few)} of ${panes(all)}`);
  assert.ok(panes(few) > 0);
  assert.deepEqual([...tower({ skip: 0 }).kits[glass].position], [...all.kits[glass].position]);
});

test('a keep stands on a battered base under a crenellated parapet, its walls pierced by few deep openings', () => {
  const kit = createHouseKit({ shapes, kinds: landKinds });
  const keep = (extra = {}) => spec('keep', { x: 0, z: 0, rot: 0, w: 30, d: 30, h: 18, found: 1, ...extra });
  const glass = built => built.kits[KIT_KEYS.indexOf('glass')].position.length / 3;
  const flat = kit.housesFromSpecs([keep()]),
    domed = kit.housesFromSpecs([keep({ keep: { roof: 'dome' } })]),
    plain = kit.housesFromSpecs([keep({ keep: { door: null } })]),
    block = kit.housesFromSpecs([spec('dome', { x: 0, z: 0, rot: 0, w: 30, d: 30, h: 18, n: 5 })]);
  for (const built of [flat, domed, plain]) assertSound(built.kits);
  // every opening is one dark (or lit) quad of glass, six vertices: a few a face, against a house's rows of windows
  const openings = glass(flat) / 6;
  assert.ok(openings >= 8 && openings <= 32, `${openings} openings`);
  assert.ok(glass(block) / 6 > openings * 4, 'far fewer than a domed house of its size has windows');
  // the base leans out past the walls' faces, the parapet stands over the wall head, and the walls go below the ground
  let reach = 0,
    lowest = 0,
    highest = 0;
  for (const p of plain.kits)
    for (let i = 0; i < p.position.length; i += 3) {
      reach = Math.max(reach, Math.abs(p.position[i]));
      lowest = Math.min(lowest, p.position[i + 1]);
      highest = Math.max(highest, p.position[i + 1]);
    }
  assert.ok(reach > 15.8 && reach < 17.5, `the batter reaches ${reach.toFixed(2)} m from the middle`);
  assert.ok(lowest < -2, 'its base goes below the ground under its front');
  assert.ok(Math.abs(highest - 18 - crenellatedHead.takes.high[0]) < 0.01, `the merlons top out at ${highest.toFixed(2)} m`);
  // a domed keep raises its dome behind the parapet; the door's leaves are in the kit's trim
  const roofOf = built => built.kits[KIT_KEYS.indexOf('roof')].position.length;
  assert.ok(roofOf(domed) > roofOf(flat) * 4, 'a dome of lead over the walk');
  const trimOf = built => built.kits[KIT_KEYS.indexOf('trim')].position.length;
  assert.ok(trimOf(flat) > 0 && trimOf(plain) === 0, 'leaves only where there is a door');
  // the same spec builds the same keep
  assert.deepEqual(kit.housesFromSpecs([keep()]).kits, flat.kits);
  // an old keep's parapet has lost some of its merlons, the same ones each time
  const stoneOf = built => built.kits[KIT_KEYS.indexOf('stone')].position.length;
  const broken = kit.housesFromSpecs([keep({ keep: { broken: 0.35 } })]);
  assert.ok(stoneOf(broken) < stoneOf(flat), 'fewer merlons stand');
  assert.deepEqual(kit.housesFromSpecs([keep({ keep: { broken: 0.35 } })]).kits, broken.kits);
});

test('TOWN_HOUSE_METRICS exposes frozen storey and tower dimensions', () => {
  assert.ok(Object.isFrozen(TOWN_HOUSE_METRICS));
  assert.equal(TOWN_HOUSE_METRICS.storey, 3.05);
  assert.equal(TOWN_HOUSE_METRICS.parapet, 0.85);
  assert.equal(TOWN_HOUSE_METRICS.towerShare, 0.8);
  assert.equal(TOWN_HOUSE_METRICS.towerLift, 3);
  assert.equal(TOWN_HOUSE_METRICS.towerCorbels, 1.15);
});

test("a style's flower boxes: every house with one at `flowers` 1, none at 0, and the house's other draws unchanged", () => {
  const style = flowers => ({
    material: 'stone',
    storey: 3,
    timber: 0,
    jetty: 0,
    shutters: 0,
    shops: 0,
    balconies: 0,
    windowW: 0.8,
    windowH: 1.3,
    frame: 0x333333,
    door: 0x222222,
    trim: 0x999999,
    flowers,
  });
  const kit = createHouseKit({ shapes, styles: { tended: style(1), bare: style(0) } });
  const total = built => built.kits.reduce((sum, p) => sum + p.position.length / 3, 0);
  for (const seed of [3, 7, 11]) {
    const build = name => kit.housesFromSpecs([spec('gable', { style: name, seed, party: [0, 0, 0] })]);
    const tended = build('tended'),
      bare = build('bare');
    assertSound(tended.kits);
    assert.ok(total(tended) > total(bare), `seed ${seed}: the boxes add parts`);
    assert.deepEqual(tended.lit, bare.lit, `seed ${seed}: the same windows lit`);
  }
});

test('turf roundhouses retain their stone footing after the roof is lost', () => {
  const kit = createHouseKit({ shapes, kinds: landKinds });
  const parts = form => kit.housesFromSpecs([spec(form)]).kits;
  const occupied = parts('turfHouse'),
    ruin = parts('turfFooting');
  assertSound(occupied);
  assertSound(ruin);
  const count = (p, kind) => p[KIT_KEYS.indexOf(kind)].position.length;
  assert.ok(count(occupied, 'roof') > 0);
  assert.equal(count(ruin, 'roof'), 0);
  assert.ok(count(ruin, 'rubble') > 0);
});

test('unfinished dome option builds exposed ribs, partial shell and timber scaffold without altering finished domes', () => {
  const kit = createHouseKit({
    shapes,
    styles: {
      domed: {
        material: 'stone',
        storey: 3.2,
        timber: 0,
        jetty: 0,
        shutters: 0,
        shops: 0,
        balconies: 0,
        windowW: 0.9,
        windowH: 1.4,
        frame: 0x3b2c1e,
        door: 0x2c2016,
        trim: 0xa89c86,
        dome: { rise: 0.9, laid: 'stone' },
      },
    },
  });
  const count = (p, kind) => p[KIT_KEYS.indexOf(kind)].position.length;
  const finishedA = kit.housesFromSpecs([spec('dome', { style: 'domed', w: 12, d: 12, h: 7, seed: 5 })]).kits;
  const finishedB = kit.housesFromSpecs([spec('dome', { style: 'domed', w: 12, d: 12, h: 7, seed: 5 })]).kits;
  assert.deepEqual(finishedA[0].position, finishedB[0].position);

  const unfinished = kit.housesFromSpecs([
    spec('dome', { style: 'domed', w: 12, d: 12, h: 7, seed: 5, domeUnfinished: { share: 0.48, ribs: 12, scaffold: true } }),
  ]).kits;
  assertSound(unfinished);
  assert.ok(count(unfinished, 'wood') > count(finishedA, 'wood'), 'mason scaffold adds timber around the dome');
  assert.ok(count(unfinished, 'stone') > count(finishedA, 'stone'), 'exposed ribs add stone geometry');
});

test('a reed hut builds walls and thatch roof in wood with no stone, rubble, slate or glass', () => {
  const kit = createHouseKit({ shapes, kinds: landKinds });
  const { kits } = kit.housesFromSpecs([
    spec('reedHut', { w: 3.9, d: 3.2, h: 2.59, rise: 1.24, n: 1, rubble: true, col: [0.55, 0.45, 0.3], rc: [0.6, 0.52, 0.36] }),
  ]);
  assertSound(kits);
  const count = kind => kits[KIT_KEYS.indexOf(kind)].position.length;
  assert.ok(count('wood') > 900, 'it builds bundled reed walls, withies, doorway and layered thatch roof');
  for (const kind of ['stone', 'rubble', 'roof', 'glass', 'wall']) {
    assert.equal(count(kind), 0, `a hut must not emit ${kind} masonry or roof geometry`);
  }
});

test('a style that names only what it is made of still has windows, a door and storeys', () => {
  const built = styles =>
    createHouseKit({ shapes, styles })
      .housesFromSpecs([spec('gable', { style: 'farm' })])
      .kits.flat();
  const plain = built({}),
    farm = built({ farm: { material: 'wall' } });
  assertSound(farm);
  assert.ok(vertexCount(farm) > vertexCount(plain) / 2, 'as much of a house as the plain one, its shares aside');
});

test('a board that lies is tagged by the way it runs, so that its grain runs along it whichever way the thing is turned', () => {
  const { kitNew, kitAt } = createKitFrame(),
    tagOf = (long, turn) => {
      const kit = kitNew();
      kitAt(kit, 3, 0, 5, turn, true, ({ wood }) => wood.box(0, 1, 0, ...long, [1, 1, 1]));
      return new Set(kit.wood.tg.map(tag => Math.round(-tag / LEVEL_GRAIN)));
    };
  assert.deepEqual([...tagOf([2, 0.05, 0.3], 0)], [2], 'along x');
  assert.deepEqual([...tagOf([0.3, 0.05, 2], 0)], [1], 'along z');
  assert.deepEqual([...tagOf([2, 0.05, 0.3], Math.PI / 2)], [1], 'along x of a frame turned a quarter');
  assert.deepEqual([...tagOf([0.1, 2, 0.1], 0)], [0], 'a post stands');
});

test('near mouldings keep the opening and the joint at the wall, with a rounded lip on the street side', () => {
  const houses = createHouseKit({ shapes });
  const lay = (lean, lite = false) => {
    const kit = houses.kitNew(lean);
    const colour = [0.3, 0.2, 0.1];
    const put = facePut(0, 2, 2);
    houses.kitWindow(kit, put, 0, 1, 1, 1.2, { frame: colour, sill: colour, lintel: colour, dry: true, bare: true, lite });
    houses.kitDoor(kit, { st: { material: 'stone' }, trim: colour, plinth: colour }, put, 1.5, { w: 1, colour, canopy: false });
    return kit;
  };
  const near = lay(false),
    middle = lay(true);
  assert.deepEqual(near.glass.parts(true), middle.glass.parts(true));
  for (const built of [near, middle, lay(false, true)]) {
    const points = built.wood.parts(true).position,
      glass = built.glass.parts(true).position,
      bottom = Array.from(points.slice(0, 18)).filter((_, i) => i % 3 === 1);
    for (let i = 2; i < 18; i += 3) assert.equal(points[i], glass[2], 'a slanting view sees no plaster through the joint');
    assert.ok(Math.abs(Math.min(...bottom) - 0.92) < 1e-6 && Math.max(...bottom) === 1, 'bottom rail joins the sill to the glass');
  }
  for (const [kind, members] of [
    ['stone', 5],
    ['trim', 3],
  ]) {
    assert.equal(near[kind].count - middle[kind].count, members * 4 * 6 * 3);
  }
  for (const shape of [shapes.jamb, shapes.lintel, shapes.sill]) {
    const { position, normal } = shape.attributes;
    const rim = new Set();
    for (let i = 0; i < position.count; i++) {
      const x = Math.abs(position.getX(i)),
        y = position.getY(i),
        z = position.getZ(i);
      if (z === -0.5) assert.ok(x === 0.5 && (y === 0 || y === 1));
      else if (z === 0.5) assert.ok(x < 0.5 && y > 0 && y < 1 && normal.getZ(i) === 1);
      rim.add(z);
    }
    assert.equal(rim.size, 3);
  }
});
