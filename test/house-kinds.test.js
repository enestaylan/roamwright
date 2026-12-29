/**
 * Houses made of parts: a kind of a world's own stands near, far, on the ground and in the wind as the kit's own do, and each part works alone.
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { Group, Matrix4, Vector3 } from 'three';
import { definePart, inFrame } from '../geometry/builder/assemble.js';
import { createUnitShapes } from '../geometry/builder/primitives.js';
import { KIT_KEYS } from '../geometry/builder/house-kit-palette.js';
import { GeometryBuilder } from '../geometry/builder/builder.js';
import { buildGroup } from '../geometry/props/thing-group.js';
import { wallMass } from '../geometry/towns/stonework-parts.js';
import * as court from '../geometry/towns/courtyard-parts.js';
import { HOUSES } from '../geometry/towns/house-kinds.js';
import * as keeps from '../geometry/towns/keep-parts.js';
import { LAND_HOUSES, tellLandHouses } from '../geometry/towns/land-houses.js';
import * as halls from '../geometry/towns/longhouse-parts.js';
import * as turf from '../geometry/towns/turf-parts.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import * as parts from '../geometry/towns/house-parts.js';
import * as reeds from '../geometry/towns/reed-parts.js';
import * as roofs from '../geometry/towns/roof-parts.js';
import { MILLS, tellMills } from '../geometry/towns/mill-kinds.js';
import { millSail, waterWheel, wheelBearing, windTurned } from '../geometry/towns/mill-parts.js';
import { createTownHouses } from '../geometry/towns/town-houses.js';
import { towerOpenings } from '../geometry/towns/drum-openings.js';
import { DRUM_WINDOW_LIGHT, unpackDrumDress } from '../geometry/towns/window-dress.js';
import { distantRoofs } from '../geometry/towns/town-quarter.js';
import { farPitched } from '../geometry/towns/town-pitched.js';
import { createWind } from '../motion/weather/wind.js';
import { createHouseMovers } from '../rendering/towns/house-movers.js';
import { createHouseKitMeshes } from '../rendering/towns/house-kit-meshes.js';
import { createKindList, defineKind, kindOf } from '../runtime/kinds/kinds.js';
import '../examples/small-world-mill.js';

const shapes = createUnitShapes(),
  COLORS = { col: [0.6, 0.55, 0.5], rc: [0.4, 0.2, 0.15] },
  at = { x: 12, y: 2, z: -7, rot: 0.8, seed: 5 },
  mill = { ...at, form: 'windmill' };

// The box round all that a kit holds, and how much there is.
function boxOf(kits) {
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity];
  let count = 0;
  for (const { position } of kits)
    for (let i = 0; i < position.length; i++) {
      assert.ok(Number.isFinite(position[i]));
      low[i % 3] = Math.min(low[i % 3], position[i]);
      high[i % 3] = Math.max(high[i % 3], position[i]);
      count++;
    }
  return { low, high, count };
}
function blocksOf(spec, kit) {
  const blocks = [];
  farPitched(
    { add: (type, x, y, z, wide, high, deep, rot, color) => blocks.push({ type, x, y, z, wide, high, deep, rot, color }) },
    spec,
    spec,
    kit,
  );
  return blocks;
}

test('a windmill from our walls, roof and sails stands near as high and as far away', () => {
  const kit = createHouseKit({ shapes }),
    { kits } = kit.housesFromSpecs([mill]),
    { high, count } = boxOf(kits),
    blocks = blocksOf(mill, kit);
  assert.ok(count > 9000);
  assert.ok(high[1] > at.y + 15 && high[1] < at.y + 18, `its sails reach ${high[1]} m`);
  assert.deepEqual([...new Set(blocks.map(({ type }) => type))], ['cyl16', 'cone', 'box']);
  const cone = blocks.find(({ type }) => type === 'cone'),
    roof = boxOf([kits[KIT_KEYS.indexOf('roof')]]);
  assert.ok(Math.abs(cone.y + cone.high - roof.high[1]) < 0.2, 'its roof is as high far away as near');
  assert.ok(Math.abs(cone.wide - (roof.high[0] - roof.low[0])) < 0.3);
});

test('its windows are the same near and far: both are drawn from the part’s own chance', () => {
  let near = null;
  const list = createKindList(),
    { recipe } = kindOf('house', 'windmill'),
    walls = { ...recipe.walls, openings: (...told) => (near = towerOpenings(...told)) };
  defineKind('house', 'windmill', { recipe: { ...recipe, walls } }, { list });
  createHouseKit({ shapes, kinds: list }).housesFromSpecs([mill]);

  const drums = [];
  createHouseKit({ shapes }).farShape({ add: (type, ...told) => type === 'cyl16' && drums.push(told[11]) }, mill, mill);
  assert.equal(drums.length, 3, 'a drum for each storey of a wall that narrows');
  for (const dress of drums) {
    const { first, lights } = unpackDrumDress(dress.slice(-3));
    assert.equal(((first + 0.5) * Math.PI) / 8, near[0].turn, 'its door');
    const lit = near.filter(({ lit }) => lit).length;
    assert.equal(lights.filter(light => light >= DRUM_WINDOW_LIGHT.dark + 1).length, lit, 'its lit windows');
  }
});

test('it is solid as wide as it is built, whatever the place says', () => {
  const kit = createHouseKit({ shapes }),
    boxes = [],
    { raiseHouse } = createTownHouses({ houseKit: kit, addBox: (space, x, z, halfX, halfZ) => boxes.push([halfX, halfZ]) });
  raiseHouse({ sp: 'town' }, { add: () => 1 }, { add() {} }, { ...mill, w: 30, d: 30 });
  assert.ok(boxes[0][0] > 3 && boxes[0][0] < 3.6, `half as wide as ${boxes[0][0]} m`);
  assert.ok(kit.footprint(mill).round);
  assert.deepEqual(kit.footprint({ ...at, form: 'gable', w: 8, d: 6, h: 5, rise: 3 }), { wide: 8, deep: 6, high: 8, round: false });
});

test('sails that something else turns are left out of the house, near and far, and turn with the wind that has gone by', () => {
  const still = createHouseKit({ shapes }),
    kit = createHouseKit({ shapes, movingApart: true }),
    more = boxOf(still.housesFromSpecs([mill]).kits),
    less = boxOf(kit.housesFromSpecs([mill]).kits);
  assert.ok(less.high[1] < more.high[1] - 1 && less.count < more.count);
  assert.equal(blocksOf(mill, kit).some(({ type }) => type === 'box'), false); // prettier-ignore

  const parent = new Group(),
    houses = [mill, { ...mill, x: 60, seed: 9 }, { ...at, ...COLORS, form: 'gable', w: 8, d: 6, h: 5, rise: 3 }],
    movers = createHouseMovers({ houseKit: kit, houses, parent, meshes: createHouseKitMeshes() }),
    [mesh] = movers.group.children,
    tip = () => new Vector3(0, 5, 0).applyMatrix4(mesh.matrixWorld.clone().fromArray(mesh.instanceMatrix.array)),
    breeze = createWind({ speed: 4 });
  assert.equal(movers.count, 2);
  assert.equal(mesh.count, 2, 'all sails of one shape are one mesh');
  let before = tip(),
    most = 0;
  for (let i = 1; i < 400; i++) {
    breeze.update(i / 60, i > 200 ? 1 : 0); // a squall comes up
    movers.update(i / 60, breeze);
    const now = tip();
    most = Math.max(most, now.distanceTo(before));
    before = now;
  }
  assert.ok(most > 0.005 && most < 0.2, `the tip never leaps: ${most} m in a frame`);
  movers.dispose();
  assert.equal(parent.children.length, 0);
});

test('a world that tells the mills has them: the stream turns the wheel by its rim, beside the wall and dipping in', () => {
  const kinds = createKindList();
  tellMills(['waterMill'], { list: kinds });
  assert.throws(() => kindOf('house', 'towerMill', { list: kinds }), /towerMill/);
  const spec = { ...at, ...COLORS, rot: 0, form: 'waterMill', w: 7, d: 9, h: 5, rise: 3, parts: { bearing: { high: 5, dips: 0.6 } } },
    whole = createHouseKit({ shapes, kinds }),
    kit = createHouseKit({ shapes, kinds, movingApart: true }),
    { high } = boxOf(whole.housesFromSpecs([spec]).kits);
  assert.ok(high[0] > at.x + 3.5 + 1, `it stands out from the wall to ${high[0]}`);
  assert.ok(blocksOf(spec, whole).length > blocksOf(spec, kit).length, 'far away it has its wheel too');
  const movers = createHouseMovers({ houseKit: kit, houses: [spec], parent: new Group(), meshes: createHouseKitMeshes() }),
    [mesh] = movers.group.children,
    rim = () => new Vector3(2.5, 0, 0).applyMatrix4(new Matrix4().fromArray(mesh.instanceMatrix.array)),
    middle = () => new Vector3().applyMatrix4(new Matrix4().fromArray(mesh.instanceMatrix.array));
  movers.update(0);
  const from = rim();
  assert.ok(Math.abs(middle().y - (at.y + 2.5 - 0.6)) < 0.01, `its axle: ${middle().y}`);
  movers.update(0.5);
  assert.ok(Math.abs(rim().distanceTo(from) - 0.6) < 0.03, 'its rim goes as fast as the water, 1.2 m/s');
  movers.dispose();
  assert.ok(Object.values(MILLS).every(({ title, moves }) => title && moves));
});

test('one part changes for one house, and a wrong word is refused with the nearest right one', t => {
  const kit = createHouseKit({ shapes }),
    build = more => kit.housesFromSpecs([{ ...mill, ...more }]).kits;
  assert.ok(boxOf(build({ parts: { roof: { rise: 6 }, sails: null } })).high[1] > at.y + 15.5);
  const said = t.mock.method(console, 'error', () => {});
  build({ parts: { roof: { ris: 6 } } });
  assert.match(said.mock.calls[0].arguments[0], /no "ris"\. Did you mean "rise"/);
  const list = createKindList();
  defineKind('house', 'vane', { recipe: HOUSES.tower.recipe, moves: { rof: windTurned() } }, { list });
  assert.throws(
    () => createHouseKit({ shapes, kinds: list }).genHouse(kit.kitNew(), { ...at, form: 'vane' }),
    /no part "rof" to move.*"roof"/,
  );
});

test('a part of a world’s own that knows nothing of houses stands in one, and is a block of its size far away', () => {
  const list = createKindList(),
    beacon = definePart('beacon', { wide: [1, 0.2, 4, 'm'] }, (into, own) =>
      inFrame(into, own, () => into.stone.box(0, 0, 0, own.wide, 2.5, own.wide, [0.5, 0.2, 0.1])),
    );
  defineKind('house', 'lighthouse', { recipe: { walls: { ...HOUSES.round.recipe.walls, high: 14 }, beacon: { part: beacon, on: 'walls.eaves' } } }, { list }); // prettier-ignore
  const kit = createHouseKit({ shapes, kinds: list }),
    house = { ...at, ...COLORS, form: 'lighthouse', w: 5, d: 5, h: 6 };
  assert.ok(Math.abs(boxOf(kit.housesFromSpecs([house]).kits).high[1] - (at.y + 16.5)) < 0.01);
  const block = blocksOf(house, kit).at(-1);
  for (const [found, right] of [
    [block.y, at.y + 14],
    [block.high, 2.5],
    [block.wide, 1],
    [block.x, at.x],
    [block.color[0], 0.5],
  ])
    // prettier-ignore
    assert.ok(Math.abs(found - right) < 0.02, `${found} for ${right}`);
});

test('each of the kit’s recipes, told as a kind of its own, is as high and as broad far away as near', () => {
  for (const [name, row] of Object.entries({ ...HOUSES, ...LAND_HOUSES })) {
    const list = createKindList();
    defineKind('house', 'mine', row, { list });
    const kit = createHouseKit({ shapes, kinds: list, styles: { bare: { bareRoof: true } } }),
      house = { ...COLORS, x: 0, y: 0, z: 0, rot: 0, seed: 5, form: 'mine', style: 'bare', w: 8, d: 7, h: 6, rise: 3 },
      near = boxOf(kit.housesFromSpecs([house]).kits),
      blocks = blocksOf(house, kit),
      top = Math.max(...blocks.map(({ type, y, high }) => y + (type === 'dome' ? high / 2 : high))),
      broad = Math.max(...blocks.map(({ x, wide }) => x + wide / 2));
    assert.ok(Math.abs(top - near.high[1]) < 2.1, `${name}: ${top} m far, ${near.high[1]} m near`); // (a finial and pots are left out)
    assert.ok(Math.abs(broad - near.high[0]) < 1.2, `${name}: ${broad} m far, ${near.high[0]} m near`);
  }
});

test('a kind that is one of the kit’s by another name has its shape far away too', () => {
  const list = createKindList();
  defineKind('house', 'keepTower', { form: 'round' }, { list });
  const kit = createHouseKit({ shapes, kinds: list }),
    house = { ...at, ...COLORS, w: 8, d: 8, h: 9, rise: 3 };
  assert.deepEqual(blocksOf({ ...house, form: 'keepTower' }, kit), blocksOf({ ...house, form: 'round' }, kit));
});

test('every part builds by itself, near, in the middle and far, with a word or with none', () => {
  const kit = createHouseKit({ shapes });
  for (const [name, part] of Object.entries({
    ...parts,
    ...reeds,
    ...roofs,
    ...court,
    ...halls,
    ...keeps,
    ...turf,
    millSail,
    waterWheel,
    wheelBearing,
  })) {
    if (!part.takes) continue;
    const into = kit.kitNew();
    part(kit.site(into, { seed: 3 }));
    const { count } = boxOf(KIT_KEYS.map(kind => into[kind].parts(true)));
    assert.ok(count > 100, `${name} draws something`);
  }
});

test('a kit says whether it knows a form, so that a worker can fetch the module that tells it', () => {
  const list = createKindList(),
    { knowsForm, housesFromSpecs } = createHouseKit({ shapes, kinds: list });
  assert.deepEqual([undefined, 'courtyard', 'keep'].map(knowsForm), [true, true, false]);
  tellLandHouses(['keep'], { list });
  tellLandHouses(['keep'], { list }); // two lands may both tell it
  assert.equal(knowsForm('keep'), true);
  assert.ok(boxOf(housesFromSpecs([{ ...at, ...COLORS, form: 'keep', w: 20, d: 18, h: 16 }]).kits).count > 100);
});

test('a courtyard house can be changed by the part, and is the same height and breadth far away', () => {
  const list = createKindList(),
    { courtyard } = HOUSES;
  defineKind('house', 'khan', { ...courtyard, title: 'Khan', recipe: { ...courtyard.recipe, terrace: null } }, { list });
  const kit = createHouseKit({ shapes, kinds: list }),
    house = {
      ...COLORS,
      x: 0,
      y: 0,
      z: 0,
      rot: 0,
      seed: 8,
      form: 'khan',
      w: 20,
      d: 18,
      h: 6.4,
      n: 2,
      bare: 0.2,
      court: [7, 6],
      up: [-7, 0, 4, 3.4, 2.4],
    },
    near = boxOf(kit.housesFromSpecs([{ ...house, wind: [6, 7, 0] }]).kits),
    blocks = blocksOf({ ...house, wind: [6, 7, 0] }, kit);
  assert.equal(blocks.length, 6, 'four wings, a room and a wind tower');
  const top = Math.max(...blocks.map(({ y, high }) => y + high));
  assert.ok(Math.abs(top - near.high[1]) < 0.4, `${top} m far, ${near.high[1]} m near`);
  const told = kit.housesFromSpecs([{ ...house, parts: { wind: { x: 6, z: 7, high: 9 } } }]).kits;
  assert.ok(boxOf(told).high[1] > near.high[1] + 4, 'what its spec does not say can be said of the part by its name');
});

test('a flat roof and a built dome stand as high far away as near, so the near house dissolves in over its own shape', () => {
  const kit = createHouseKit({ shapes, styles: { hall: { dome: { rise: 0.9, drum: 0.06, lantern: 99 }, bareRoof: true } } }),
    plain = { ...at, ...COLORS, w: 11, d: 9, h: 6, n: 2, rise: 3, style: 'hall' };
  for (const [form, slack] of [
    ['flat', 0.05],
    ['dome', 1.6], // its finial
  ]) {
    const spec = { ...plain, form },
      near = boxOf(kit.housesFromSpecs([spec]).kits).high[1],
      far = Math.max(...blocksOf(spec, kit).map(({ type, y, high }) => y + (type === 'dome' ? high / 2 : high)));
    assert.ok(near - far > -0.1 && near - far < slack, `${form}: ${near} m near, ${far} m far`);
  }
});

test('a domed hall is as wide as its near one at every height of its ledge, its drum and its dome', () => {
  const kit = createHouseKit({ shapes, styles: { hall: { dome: { rise: 0.9, drum: 0.06, lantern: 99 }, bareRoof: true } } }),
    spec = { x: 0, y: 0, z: 0, rot: 0, seed: 7, ...COLORS, w: 11, d: 9, h: 6, n: 2, rise: 3, style: 'hall', form: 'dome' },
    halfAt = (kits, from, to) => {
      let half = 0;
      for (const { position } of kits)
        for (let i = 0; i < position?.length; i += 3)
          if (position[i + 1] > from && position[i + 1] < to) half = Math.max(half, Math.abs(position[i]));
      return half;
    },
    { kits } = kit.housesFromSpecs([spec]),
    near = kits.filter(Boolean),
    ledge = blocksOf(spec, kit).filter(({ type, y }) => type === 'box' && y > 5);
  assert.equal(ledge.length, 2, 'the ledge and the step on it');
  assert.ok(Math.abs(halfAt(near, 6.1, 6.27) - ledge[0].wide / 2) < 0.02);
  assert.ok(Math.abs(halfAt(near, 6.6, 6.67) - ledge[1].wide / 2) < 0.02);
});

test('a round tower and a body without a roof are told to a town that keeps its own blocks', () => {
  class Town {
    blocks = [];
    add(type) {
      return this.blocks.push(type);
    }
  }
  const told = form => {
    const town = new Town(),
      spec = { ...at, ...COLORS, w: 9, d: 9, h: 8, n: 2, rise: 3, style: 'stone', form };
    farPitched(town, spec, { x: 0, y: 0, z: 0, rot: 0 }, createHouseKit({ shapes }));
    return town.blocks;
  };
  assert.deepEqual(told('round'), ['cyl16', 'cone']);
  assert.deepEqual(told('body'), ['box'], "its roof is the world's own");
});

test("the one mesh of a town's distant roofs leaves out the ledge, the collar and the parapet, and draws a plainer drum", () => {
  const kit = createHouseKit({ shapes, styles: { hall: { dome: { rise: 0.9, drum: 0.06, lantern: 99 }, bareRoof: true } } }),
    told = form => {
      const items = {},
        add = (type, x, y, z, sx, sy, sz, ry, col, rx, rz, wall, dress, afar = type) =>
          (items[type] ??= []).push({ x, y, z, sx, sy, sz, ry, col, ...(afar !== type && { afar }) });
      farPitched({ add }, { ...at, ...COLORS, w: 11, d: 9, h: 6, n: 2, rise: 3, style: 'hall', form }, at, kit);
      return items;
    },
    count = items => distantRoofs({ items }, { shapes }).index.length / 3,
    hall = told('dome'),
    bare = count({ box: hall.box.slice(0, 1), dome: hall.dome });
  assert.ok(count(hall) - bare <= 24, `${count(hall) - bare} triangles for its drum`);
  assert.equal(count(told('flat')), count({ box: hall.box.slice(0, 1) }));
});

test('a kind goes into one builder, where that stands, for a prop drawn in one piece', () => {
  const kinds = createKindList(),
    houses = createHouseKit({ shapes, kinds }),
    built = (told, stands) => {
      const builder = new GeometryBuilder();
      if (stands) builder.M = new Matrix4().makeTranslation(...stands);
      houses.buildInto(builder, 'dais', told);
      builder.M = null;
      const geometry = builder.build();
      geometry.computeBoundingBox();
      return geometry.boundingBox;
    };
  defineKind('house', 'dais', { usual: { wide: 3 }, recipe: { floor: { part: wallMass, deep: 2, high: 0.4, sunk: 0 } } }, { list: kinds });
  assert.deepEqual(built().max.toArray().map(Math.fround), [1.5, 0.4, 1].map(Math.fround));
  assert.ok(Math.abs(built({ wide: 5 }).max.x - 2.5) < 1e-6, 'its own words are over what is usual');
  assert.ok(Math.abs(built({ parts: { floor: { high: 1 } } }).max.y - 1) < 1e-6, 'and a part is told by its name');
  assert.ok(Math.abs(built({}, [10, 0, 0]).min.x - 8.5) < 1e-6, 'it stands where the builder does');
  assert.ok(Math.abs(built().min.x + 1.5) < 1e-6, 'and leaves the kit as it was');
  const among = (row, given = { houses }) => {
    const builder = new GeometryBuilder();
    buildGroup(builder, [row], given);
    const geometry = builder.build();
    geometry.computeBoundingBox();
    return geometry.boundingBox;
  };
  assert.ok(
    Math.abs(among({ house: 'dais', at: [0, 1, 0], size: 0.5 }).max.y - 1.2) < 1e-6,
    'a row of a group among things, at half its size',
  );
  assert.throws(() => among({ house: 'dais' }, {}), /give the kit/);
});
