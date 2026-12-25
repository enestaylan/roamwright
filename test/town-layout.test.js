import { BRAZIER_COALS } from '../geometry/props/brazier-fire.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARCADE_BAY,
  ARCADE_WALK,
  createCityFortification,
  createCourtyardInn,
  createHouseKit,
  createNoise,
  createSpaces,
  createTownHouses,
  createTownLights,
  createTownWorks,
  createUnitShapes,
  districtAt,
  distantTownLights,
  layTown,
  mulberry32,
  paintTown,
  TOWN_CELL,
  townFacing,
  townLots,
} from '../index.js';
import { townFrame } from '../geometry/towns/land-town-ground.js';
import { rectanglePenetration } from '../math/plane/rectangles.js';
import { alignmentGap, alignmentOf, townBlocks } from '../geometry/towns/town-blocks.js';

const shapes = createUnitShapes();
const houseKit = createHouseKit({ shapes });

const SAMPLE_PLAN = {
  yaw: 0.15,
  half: 110,
  depth: 180,
  wall: 0xc8b28c,
  round: true,
  inland: true,
  keep: { u: 50, v: 130, w: 40, d: 34, col: 0x55524e, form: 'keep', wallLamps: true },
  gates: [
    { side: 'front', u: 0 },
    { side: 'back', u: 0 },
  ],
  town: {
    margin: 7,
    hearths: 12,
    compactHousing: true,
    kept: [
      { id: 'keep', u: 50, v: 130, w: 46, d: 40, paved: true },
      { id: 'inn', u: -55, v: 125, w: 46, d: 46, inn: true },
      { id: 'yard', u: -55, v: 55, w: 24, d: 24, lit: true },
    ],
    squares: [
      { id: 'main', u: 0, v: 90, w: 28, d: 24, fountain: true },
      { id: 'round', u: 45, v: 60, r: 16, stone: true },
      { id: 'well', u: -35, v: 90, w: 18, d: 16, well: true },
    ],
    streets: [
      {
        id: 'avenue',
        w: 11,
        porch: true,
        trees: true,
        pts: [
          [0, 6],
          [0, 174],
        ],
      },
      {
        id: 'market',
        w: 6,
        souk: true,
        coffins: true,
        pts: [
          [-95, 90],
          [95, 90],
        ],
      },
    ],
    districts: [
      { id: 'default', u0: -105, u1: 105, v0: 6, v1: 174, lanes: 28, alleys: 32, crook: 2.2, lane: 4, lamps: 26, cobbled: false },
    ],
  },
};

test('planned town pipeline lays streets, lots, houses, works, night lights, courtyard inn and ground atlas', () => {
  const ground = (x, z) => 3 + 0.4 * Math.sin(x * 0.02) * Math.cos(z * 0.02);
  const { addBox } = createSpaces({ ground });
  const fort = createCityFortification({ ground, addBox, shapes, kitNew: houseKit.kitNew });
  const frame = townFrame({ id: 'sample', plan: SAMPLE_PLAN, x: 0, z: 0, water: 0 });
  const decks = [];
  const space = { id: 'sample', decks, grid: new Map(), ground };
  const K = fort.cityKit(space, frame);
  const townItems = [];
  const quarterSpecs = [];
  const town = {
    add: (kind, x, y, z, sx, sy, sz, rot, col) => {
      townItems.push({ kind, x, y, z, sx, sy, sz, rot, col });
      return townItems.length - 1;
    },
  };
  const quarter = { add: (spec, ids) => quarterSpecs.push([spec, ids]) };
  K.town = town;
  K.quarter = quarter;

  const rng = mulberry32(1337);
  const plan = layTown(SAMPLE_PLAN, rng);
  assert.equal(plan.nu, 220);
  assert.equal(plan.nv, 180);
  assert.equal(districtAt(plan, 0, 90).id, 'default');
  assert.equal(plan.at(0, 90), TOWN_CELL.STREET);
  assert.equal(plan.at(10, 100), TOWN_CELL.SQUARE);

  const lots = townLots(plan, rng);
  assert.ok(lots.length > 30, 'lots placed along streets, market, lanes and interior');
  assert.ok(
    lots.some(l => l.open),
    'compactHousing leaves outer ordinary lots open',
  );
  // A world's own rules for its lots: a frontage by street and by district, the street's before the district's.
  const first = lots[0].district;
  const street = lots.find(lot => lot.street !== undefined && lot.district === first)?.street;
  const ruled = townLots(plan, mulberry32(1337), {
    frontages: { districts: { [first]: 'tower' }, ...(street === undefined ? {} : { streets: { [street]: 'pavilion' } }) },
  });
  const inFirst = ruled.filter(lot => lot.district === first && lot.faces !== 'souk');
  assert.ok(inFirst.length > 0);
  if (street === undefined)
    assert.ok(
      inFirst.every(lot => lot.frontage === 'tower'),
      "a district's frontage is given to each of its lots",
    );
  else {
    assert.ok(
      inFirst.filter(lot => lot.street === street).every(lot => lot.frontage === 'pavilion'),
      "a street's frontage comes before its district's",
    );
    assert.ok(
      inFirst.filter(lot => lot.street !== street).every(lot => lot.frontage === 'tower'),
      "and the district's to the rest",
    );
  }

  const townHouses = createTownHouses({ addBox });
  const { houses, courts } = townHouses.raiseHouses(K, rng, lots, town, quarter);
  assert.ok(houses.length > 20 && quarterSpecs.length === houses.length);
  assert.ok(townItems.length >= houses.length);
  townHouses.placeHouse(K, rng, -10, 20, { w: 9, d: 10, n: 2, frontage: 'bazaar' });
  assert.equal(quarterSpecs.length, houses.length + 1);

  const works = createTownWorks({
    shapes,
    archOpening: houseKit.archOpening,
    facePut: houseKit.facePut,
    waterJar: houseKit.waterJar,
    kitAt: houseKit.kitAt,
  });
  const palms = works.townWorks(K, rng, plan, courts);
  works.palmGrove(K, rng, palms);
  assert.ok(palms.length > 0);
  assert.ok(K.orders.some(o => o.palms instanceof Float32Array));
  assert.ok(K.orders.some(o => o.glow));
  assert.equal(works.BAY, ARCADE_BAY);
  assert.equal(works.WALK, ARCADE_WALK);
  assert.ok(Number.isFinite(townFacing(1, -1)));

  const inn = createCourtyardInn({
    shapes,
    archRing: houseKit.archRing,
    kitPush: houseKit.kitPush,
    kitPop: houseKit.kitPop,
    kitAt: houseKit.kitAt,
    litAt: houseKit.litAt,
    arcadeBay: works.arcadeBay,
    levelFloor: works.levelFloor,
  });
  inn.buildCourtyardInn(K, rng, -55, 125, 44);
  assert.ok(K.doors.length >= 2 && decks.length >= 2);

  const fx = [];
  const lights = createTownLights({
    lantern: houseKit.lantern,
    facePut: houseKit.facePut,
    kitAt: houseKit.kitAt,
    addSite: site => fx.push(site),
  });
  // a fire a builder raised onto a structure stands at its height and pools no light on the street below
  K.doors.push({ lamps: [], fires: [[-40, 60, 31.5]] });
  const lamps = lights.townNight(K, rng, plan, houses);
  assert.ok(lamps.length > 10);
  const raised = fx.find(s => s.kind === 'brazier' && Math.abs(s.y - 31.5 - BRAZIER_COALS.top) < 1e-9);
  assert.ok(raised && !raised.pool, 'the raised brazier burns on its coals, over its floor');
  assert.ok(!lamps.some(([u, v]) => u === -40 && v === 60), 'and adds no pool of light on the ground');
  assert.ok(fx.some(s => s.kind === 'lantern') && fx.some(s => s.kind === 'brazier') && fx.some(s => s.type === 'smoke'));
  assert.ok(K.orders.some(o => o.wash));

  const distant = distantTownLights({ fx, houses: quarterSpecs });
  assert.ok(distant instanceof Float32Array && distant.length > 0 && distant.length % 3 === 0);

  const atlas = paintTown(plan, frame, lamps);
  assert.equal(atlas.data.length, plan.nu * plan.nv * 4);
  assert.ok(
    atlas.data.some((v, i) => i % 4 === 0 && v > 0),
    'paved street pixels written',
  );
  assert.ok(
    atlas.data.some((v, i) => i % 4 === 2 && v > 0),
    'lantern light pools written',
  );
  assert.ok(atlas.paving.bits instanceof Uint8Array && atlas.paving.bits.length > 0);
});

test('paving follows a bend across a reserved yard without changing the street plan', () => {
  const plan = layTown(SAMPLE_PLAN, mulberry32(1234));
  const cells = plan.cells.slice();
  const yard = plan.index(-55, 55);
  assert.equal(paintTown(plan, {}, []).data[4 * yard], 0);
  plan.town = {
    ...plan.town,
    paving: [
      {
        pts: [
          [-62, 48],
          [-55, 55],
          [-47, 51],
        ],
        w: 6,
      },
    ],
  };
  const { data, paving } = paintTown(plan, {}, []);
  for (const [x, z] of [
    [-59, 51],
    [-55, 55],
    [-49, 52],
  ]) {
    const i = plan.index(x, z);
    assert.equal(data[4 * i], 255);
    assert.ok(paving.bits[i >> 3] & (1 << (i & 7)));
  }
  assert.equal(data[4 * plan.index(-55, 64)], 0);
  plan.p = {
    ...plan.p,
    canals: [
      {
        pts: [
          [-55, 45],
          [-55, 65],
        ],
        width: 4,
        cutY: 0,
      },
    ],
  };
  const cut = paintTown(plan, {}, []);
  assert.equal(cut.data[4 * yard], 0);
  assert.equal(cut.data[4 * plan.index(-49, 52)], 255);
  assert.deepEqual(plan.cells, cells);
});

test('district styles choose courtyard lots and house specifications', () => {
  const fewCourts = townLots(layTown(SAMPLE_PLAN, mulberry32(1337)), mulberry32(1337), {
    styles: { default: { court: 0 } },
  }).filter(lot => lot.court).length;
  const manyCourts = townLots(layTown(SAMPLE_PLAN, mulberry32(1337)), mulberry32(1337), {
    styles: { default: { court: 1 } },
  }).filter(lot => lot.court).length;
  assert.ok(manyCourts > fewCourts, 'the district’s courtyard probability reaches the lots');

  const base = {
    style: 'courtyard',
    render: [0xd8c7a2],
    storeys: [2, 2],
    bare: 0,
    wind: 0,
    dome: 0,
    screens: 0.45,
    buttress: 0.15,
    awning: 0.45,
    crenel: 0,
    shops: 0,
    lit: 0.3,
  };
  const houses = createTownHouses({
    styles: {
      default: base,
      terrace: { ...base, style: 'terrace', storeys: [4, 4], screens: 0.8, lit: 0.7 },
    },
  });
  const spec = houses.shapeHouse({ w: 10, d: 12, faces: 'street', district: 'terrace' }, mulberry32(9));
  assert.equal(spec.style, 'terrace');
  assert.equal(spec.n, 4);
  assert.equal(spec.screens, 0.8);
  assert.equal(spec.litP, 0.7);
});

test('a far house gives a wind tower its default height too', () => {
  const calls = [];
  const town = { add: (...args) => (calls.push(args), calls.length) };
  const houses = createTownHouses();
  const direct = { w: 9, d: 8, h: 6, col: [0.6, 0.5, 0.4], wind: [1, 2, 0] };
  houses.farHouse(town, direct, 0, 0, 0, 0);
  for (const args of calls) for (const value of args) if (typeof value === 'number') assert.ok(Number.isFinite(value));
  const explicit = [];
  houses.farHouse({ add: (...args) => (explicit.push(args), explicit.length) }, { ...direct, windH: 3.6 }, 0, 0, 0, 0);
  assert.deepEqual(calls, explicit);
});

test("a town's dome look reaches its domed houses, and their far drum and dome stand at the near build's height", () => {
  const houses = createTownHouses();
  const look = { rise: 1, lantern: 9, saucer: { under: 4.5, rise: 0.5, drum: 0.4 } };
  const K = { domeLook: look, sp: {} };
  const collect = s => {
    const calls = [];
    houses.raiseHouse(K, { add: (...args) => (calls.push(args), calls.length) }, { add: () => {} }, s);
    return calls;
  };
  const house = dome => ({ x: 0, y: 0, z: 0, rot: 0, w: 12, d: 12, h: 6, col: [0.6, 0.5, 0.4], rc: [0.3, 0.4, 0.5], dome });
  const saucer = house([0, 0, 3, 0.15]),
    hall = house([0, 0, 9.5, 0.15, 3.2]),
    flat = house(null);
  const [saucerDrum, saucerDome] = collect(saucer).slice(-2),
    [hallDrum, hallDome] = collect(hall).slice(-2);
  collect(flat);
  assert.equal(saucer.domeLook, look, 'a domed house takes its town look');
  assert.ok(!('domeLook' in flat), 'a house with no dome is left as it was');
  // [kind, x, y, z, sx, sy, sz, ...]: the saucer on its 0.4 m drum at half rise; the hall on its own drum at full rise
  assert.equal(saucerDrum[0], 'cyl');
  assert.ok(Math.abs(saucerDrum[5] - 0.55) < 1e-9 && Math.abs(saucerDome[5] - 3) < 1e-9);
  assert.ok(Math.abs(saucerDome[2] - (6 + 0.15 + 0.4 + 0.12)) < 1e-9);
  assert.ok(Math.abs(hallDrum[5] - 3.35) < 1e-9 && Math.abs(hallDome[5] - 19) < 1e-9);
  // a town without a look keeps its full half sphere on the 0.75 m drum
  const plain = house([0, 0, 3, 0.15]),
    calls = [];
  houses.raiseHouse({ sp: {} }, { add: (...args) => (calls.push(args), calls.length) }, { add: () => {} }, plain);
  assert.ok(Math.abs(calls.at(-1)[5] - 6) < 1e-9 && !('domeLook' in plain));
  // a house with a look of its own (a palace tower's, with no saucer) keeps it: a full dome on its own drum
  const full = { ...look, saucer: null },
    tower = { ...house([0, 0, 3, 0.15]), domeLook: full },
    [towerDrum, towerDome] = collect(tower).slice(-2);
  assert.equal(tower.domeLook, full);
  assert.ok(Math.abs(towerDrum[5] - 0.9) < 1e-9 && Math.abs(towerDome[5] - 6) < 1e-9);
});

test('a pitched district lays gabled, hipped and domed houses whose far roofs match their near forms', () => {
  const pitched = {
    style: 'stone',
    render: [0x8a8478, 0x958f82],
    storeys: [1, 3],
    shops: 0.2,
    lit: 0.3,
    pitched: { hip: 0.3, dome: 0.1, chimney: 1, timber: 0.5 },
  };
  const houses = createTownHouses({ styles: { default: pitched } });
  const rng = mulberry32(31);
  const forms = new Set();
  for (let i = 0; i < 60; i++) {
    const w = 6 + (i % 7);
    const d = 7 + (i % 5);
    const spec = houses.shapeHouse({ w, d, faces: i % 2 ? 'street' : 'lane', district: 'default' }, rng);
    forms.add(spec.form);
    assert.ok(spec.pitched && spec.style === 'stone' && !spec.court && !spec.wind && !spec.up, 'no courtyard house parts');
    assert.ok(spec.n >= 1 && spec.n <= 3 && spec.rise > 1.8 && spec.rise < 5.3, 'storeys and pitch in range');
    if (spec.form === 'gable') assert.ok(spec.chim && spec.chimAt.every(Number.isFinite), 'every gabled house has its chimney');
    const parts = [];
    houses.farHouse({ add: kind => (parts.push(kind), parts.length) }, spec, 0, 0, 0, 0.4);
    const roof = { gable: ['eaves', 'gable'], hip: ['pyr'], dome: ['dome'] }[spec.form];
    assert.equal(parts[0], 'box', 'walls first');
    assert.deepEqual(parts.slice(1, 1 + roof.length), roof, `${spec.form}'s far roof`);
  }
  assert.deepEqual([...forms].sort(), ['dome', 'gable', 'hip'], 'all three forms are laid');
  const tower = [];
  houses.farHouse(
    { add: kind => (tower.push(kind), tower.length) },
    { pitched: true, form: 'tower', w: 8, d: 8, h: 12, rise: 3 },
    0,
    0,
    0,
    0,
  );
  assert.deepEqual(tower, ['box', 'pyr'], "a tower's far body and roof");
  const flat = [];
  houses.farHouse(
    { add: kind => (flat.push(kind), flat.length) },
    { pitched: true, form: 'flat', w: 8, d: 10, h: 6, rise: 3, chim: true, chimAt: [1, 1] },
    0,
    0,
    0,
    0,
  );
  assert.deepEqual(flat, ['box', 'box'], 'a placed flat-roofed house among pitched ones is its walls and its parapet far');
  // A lot wider than `hipOver` both ways is always hipped.
  assert.equal(houses.shapeHouse({ w: 14, d: 15, faces: 'lane', district: 'default' }, mulberry32(4)).form, 'hip');
});

test('a pitched district given flat and round shares lays them from the same draw, low round houses under domes and cones', () => {
  const base = { style: 'stone', render: [0x8a8478], storeys: [1, 3], shops: 0.2, lit: 0.3 };
  const lots = Array.from({ length: 400 }, (_, i) => ({
    w: 7 + (i % 4),
    d: 8 + (i % 3),
    faces: i % 2 ? 'street' : 'lane',
    district: 'default',
  }));
  const lay = pitched => {
    const houses = createTownHouses({ styles: { default: { ...base, pitched } } });
    const rng = mulberry32(5);
    return lots.map(lot => houses.shapeHouse(lot, rng));
  };
  // shares left at 0 lay the very houses a district without them lays
  assert.deepEqual(lay({ hip: 0.3, dome: 0.1, flat: 0, round: 0, domeOver: 7 }), lay({ hip: 0.3, dome: 0.1 }));
  const specs = lay({ dome: 0.2, flat: 0.2, round: 0.2, hip: 0.2, domeOver: 6 });
  const count = form => specs.filter(s => s.form === form).length;
  // a stone share lays the same houses from the same draw, a share of their domes marked stone in the style's stone colours
  const stoned = (() => {
    const houses = createTownHouses({
      styles: {
        default: {
          ...base,
          domes: [0x555555],
          stoneDomes: [0xbbbbbb],
          pitched: { dome: 0.2, flat: 0.2, round: 0.2, hip: 0.2, domeOver: 6, stoneDome: 0.5 },
        },
      },
    });
    const rng = mulberry32(5);
    return lots.map(lot => houses.shapeHouse(lot, rng));
  })();
  assert.deepEqual(
    stoned.map(s => s.form),
    specs.map(s => s.form),
  );
  assert.equal(specs.filter(s => s.domeStone).length, 0, 'no stone dome without the share');
  const domed = stoned.filter(s => s.form === 'dome' || s.cap === 'dome'),
    stone = domed.filter(s => s.domeStone);
  assert.ok(stone.length > domed.length * 0.3 && stone.length < domed.length * 0.7, `${stone.length} of ${domed.length} domes stone`);
  assert.ok(stone.every(s => s.rc[0] > 0.3) && domed.filter(s => !s.domeStone).every(s => s.rc[0] < 0.2), 'each in its own colours');
  for (const form of ['dome', 'flat', 'roundhouse', 'hip', 'gable'])
    assert.ok(Math.abs(count(form) - 80) < 30, `${form}: ${count(form)} of 400`);
  const houses = createTownHouses({ styles: { default: { ...base, pitched: { round: 1 } } } });
  const caps = new Set();
  for (const s of specs.filter(s => s.form === 'roundhouse')) {
    caps.add(s.cap);
    assert.ok(s.n <= 2 && s.r === Math.min(s.w, s.d) * 0.45, 'one or two storeys, the drum inside its lot');
    const parts = [];
    houses.farHouse({ add: kind => (parts.push(kind), parts.length) }, s, 0, 0, 0, 0.4);
    assert.deepEqual(parts, ['cyl', s.cap], "a round house's far drum and cap");
  }
  assert.deepEqual([...caps].sort(), ['cone', 'dome']);
  // a neighbour of a round house builds no party wall against it; a lot too narrow for a drum is hipped instead
  const round = { ...specs.find(s => s.form === 'roundhouse') };
  const gable = { ...specs.find(s => s.form === 'gable') };
  assert.deepEqual(
    houses.covers(
      {
        index: 1,
        around: [
          [TOWN_CELL.HOUSE, 0],
          [TOWN_CELL.HOUSE, 1],
        ],
      },
      [round, gable],
    ),
    [0, gable.h + 0.4],
  );
  // a terrace's lot has a blank back: no window looks out over the wall behind it, whatever stands there
  const back = [TOWN_CELL.FREE ?? 0, -1];
  assert.deepEqual(houses.covers({ index: 0, blankBack: true, around: [back, back, back, back] }, [gable]), [0, gable.h + 0.4, 0, 0]);
  assert.equal(houses.shapeHouse({ w: 5, d: 9, faces: 'lane', district: 'default' }, mulberry32(1)).form, 'hip');
});

test('a pitched district given a steeper pitch lays the same houses under taller roofs', () => {
  const base = { style: 'stone', render: [0x8a8478], storeys: [1, 2], shops: 0.2, lit: 0 };
  const lots = Array.from({ length: 120 }, (_, i) => ({ w: 6 + (i % 5), d: 8 + (i % 4), faces: 'lane', district: 'default' }));
  const lay = pitched => {
    const houses = createTownHouses({ styles: { default: { ...base, pitched } } });
    const rng = mulberry32(21);
    return lots.map(lot => houses.shapeHouse(lot, rng));
  };
  const plain = lay({ hip: 0.3, round: 0.1 });
  assert.deepEqual(lay({ hip: 0.3, round: 0.1, pitch: 1 }), plain, 'a pitch of 1 is the default');
  const steep = lay({ hip: 0.3, round: 0.1, pitch: 1.4 });
  assert.deepEqual(
    steep.map(s => ({ ...s, rise: 0 })),
    plain.map(s => ({ ...s, rise: 0 })),
    'the same houses from the same draws',
  );
  for (let i = 0; i < plain.length; i++) assert.ok(Math.abs(steep[i].rise - plain[i].rise * 1.4) < 1e-9, `house ${i}`);
});

const DEFAULT_LIKE = {
  style: 'courtyard',
  render: [0xd8c7a2, 0xcdb48a, 0xe0d2b4],
  storeys: [2, 3],
  bare: 0.1,
  court: 0.25,
  wind: 0.3,
  dome: 0.1,
  stair: 0.25,
  screens: 0.45,
  buttress: 0.15,
  awning: 0.45,
  crenel: 0.2,
  shops: 0.4,
  lit: 0.3,
};

test('a courtyard district draws the same numbers whether or not a pitched district stands beside it', () => {
  const lot = { w: 10, d: 12, faces: 'street', district: 'default' };
  const plain = createTownHouses().shapeHouse(lot, mulberry32(77));
  const beside = createTownHouses({
    styles: { default: DEFAULT_LIKE, wet: { ...DEFAULT_LIKE, pitched: {} } },
  }).shapeHouse(lot, mulberry32(77));
  assert.deepEqual(beside, plain);
});

test('a town told to keep fewer lots leaves the rest open, back lots first, with its random stream unchanged', () => {
  const all = townLots(layTown(SAMPLE_PLAN, mulberry32(1337)), mulberry32(1337));
  const builtAll = all.filter(lot => !lot.open);
  const keep = Math.round(builtAll.length * 0.8);
  const kept = townLots(layTown(SAMPLE_PLAN, mulberry32(1337)), mulberry32(1337), { keep });
  assert.equal(kept.length, all.length, 'the same lots are laid');
  assert.deepEqual(
    kept.map(lot => [lot.u, lot.v, lot.w, lot.d]),
    all.map(lot => [lot.u, lot.v, lot.w, lot.d]),
    'in the same places, so the stream ran as before',
  );
  assert.equal(kept.filter(lot => !lot.open).length, keep, 'exactly as many built as asked');
  const opened = kept.filter((lot, i) => lot.open && !all[i].open);
  assert.ok(opened.filter(lot => lot.street).length < opened.length / 2, 'back lots are opened before street frontages');
});

test("lots press into no other lot, way, canal reserve, square or kept ground, front their canals and stand to their blocks' grids", () => {
  // the sample town turned off its frame's axes by a diagonal street and a canal, with an older grid among its back lots
  const plan = {
    ...SAMPLE_PLAN,
    canals: [
      {
        id: 'cut',
        width: 8,
        towpath: 3,
        margin: 4,
        pts: [
          [-100, 20],
          [100, 60],
        ],
      },
    ],
    town: {
      ...SAMPLE_PLAN.town,
      oldGrid: { yaw: 0.5, share: 0.5 },
      streets: [
        ...SAMPLE_PLAN.town.streets,
        {
          id: 'slant',
          w: 7,
          pts: [
            [-100, 170],
            [40, 100],
          ],
        },
      ],
      districts: SAMPLE_PLAN.town.districts.map(d => ({ ...d, lanes: 70, alleys: 80 })), // room behind the fronts for back lots
    },
  };
  const laid = layTown(plan, mulberry32(9)),
    lots = townLots(laid, mulberry32(9)),
    rect = ({ u, v, w, d, du, dv }) => ({ u, v, au: -dv, av: du, hw: w / 2, hd: d / 2 }),
    rects = lots.map(rect);
  const leg = ([u0, v0], [u1, v1], half) => {
    const len = Math.hypot(u1 - u0, v1 - v0);
    return { u: (u0 + u1) / 2, v: (v0 + v1) / 2, au: (u1 - u0) / len, av: (v1 - v0) / len, hw: len / 2 + half, hd: half };
  };
  const ways = laid.lines.flatMap(l => l.pts.slice(1).map((b, i) => leg(l.pts[i], b, l.w / 2)));
  ways.push(leg(...plan.canals[0].pts, 4 + 1.15 + 3 + 4));
  const areas = [...laid.squares, ...laid.kept].filter(a => !a.r).map(({ u, v, w, d }) => ({ u, v, au: 1, av: 0, hw: w / 2, hd: d / 2 }));
  rects.forEach((a, i) => {
    for (let j = i + 1; j < rects.length; j++)
      if (!lots[i].ring || !lots[j].ring) assert.ok(rectanglePenetration(a, rects[j]) <= 0.1, `lots ${i} and ${j}`);
    for (const b of [...ways, ...areas]) assert.ok(rectanglePenetration(a, b) <= 0.1, `lot ${i} on a way`);
  });
  assert.ok(lots.filter(lot => lot.street === 'cut').length >= 10, 'houses front the canal');
  // each lot squared to a street's or the canal's leg (the block's alignment), or a lane row to its block's: none to a
  // way of its own between, so neighbours stand square to each other
  const square = (a, b) => {
    const turn = Math.abs(Math.atan2(a.au * b.av - a.av * b.au, a.au * b.au + a.av * b.av)) % (Math.PI / 2);
    return Math.min(turn, Math.PI / 2 - turn) < 1e-9;
  };
  const frontages = laid.lines.filter(l => l.kind === 'street').flatMap(l => l.pts.slice(1).map((b, i) => leg(l.pts[i], b, 1)));
  frontages.push(leg(...plan.canals[0].pts, 1));
  const back = lots.filter(lot => lot.faces === 'court');
  assert.ok(back.length > 20);
  for (const lot of lots.filter(lot => !lot.ring && !lot.older))
    assert.ok(frontages.some(b => square(rect(lot), b)) || square(rect(lot), { au: 1, av: 0 }), 'squared to a frontage');
  const turn = lot => Math.atan2(lot.dv, lot.du);
  let near = 0,
    off = 0;
  const newer = lots.filter(lot => !lot.older);
  newer.forEach((a, i) =>
    newer.slice(i + 1).forEach(b => {
      if (Math.hypot(a.u - b.u, a.v - b.v) >= 15) return;
      const d = Math.abs(turn(a) - turn(b)) % (Math.PI / 2);
      near++;
      off += Math.min(d, Math.PI / 2 - d) > 0.14;
    }),
  );
  assert.ok(off < near * 0.15, `${off} of ${near} neighbouring lots turned to each other`);
  // the older grid keeps whole small blocks: its lots together, all square to it
  const older = lots.filter(lot => lot.older);
  assert.ok(older.length > 5, `${older.length} lots keep the older grid`);
  for (const lot of older) assert.ok(square(rect(lot), { au: Math.cos(-0.5), av: Math.sin(-0.5) }), 'squared to the older grid');
  const lone = older.filter(lot => !older.some(other => other !== lot && Math.hypot(other.u - lot.u, other.v - lot.v) < 15));
  assert.ok(lone.length <= older.length * 0.1, `${lone.length} of ${older.length} older lots stand alone`);
});

test('a town plan is cut into blocks by its streets, each squared to its longest frontages, the town over', () => {
  assert.ok(Math.abs(alignmentGap(0.1, Math.PI / 2 - 0.1) - 0.2) < 1e-12, 'a quarter turn apart is square');
  assert.ok(Math.abs(alignmentOf(-1, 0)) < 1e-12 && Math.abs(alignmentOf(0, 1)) < 1e-12);
  const laid = layTown(SAMPLE_PLAN, mulberry32(1337)),
    blocks = townBlocks(
      laid,
      laid.lines.filter(l => l.kind === 'street'),
    );
  // either side of the avenue, a block of its own, squared to it
  const main = laid.lines.find(l => l.id === 'avenue');
  const left = blocks.sideBlock(main.pts, 0, 1, main.w, 40),
    right = blocks.sideBlock(main.pts, 0, -1, main.w, 40);
  assert.ok(left >= 0 && right >= 0 && left !== right);
  assert.ok(blocks.blockAt(0.5, 46) < 0, 'the street itself is no block');
  const along = alignmentOf(main.pts[1][0] - main.pts[0][0], main.pts[1][1] - main.pts[0][1]);
  for (const block of [left, right]) {
    assert.ok(alignmentGap(blocks.alignment(block, along + 0.1), along) < 1e-12, 'a frontage a little off is squared to it');
    assert.ok(alignmentGap(blocks.alignment(block, along + 0.6), along + 0.6) < 1e-12, 'one far off keeps its own');
    assert.ok(blocks.size(block) > 100);
  }
});
