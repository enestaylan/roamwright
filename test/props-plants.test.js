import assert from 'node:assert/strict';
import { createHash as digestOf } from 'node:crypto';
import test from 'node:test';
import { BoxGeometry, Group, Matrix4, MeshBasicMaterial, Uniform } from 'three';
import { GB, geometryOf } from '../geometry/builder.js';
import { createHouseKit } from '../geometry/house-kit.js';
import { createBroadleaf } from '../geometry/plant-broadleaf.js';
import { createShrubs } from '../geometry/plant-shrub.js';
import { createPlantTints } from '../geometry/plant-tints.js';
import { createTrees } from '../geometry/plant-trees.js';
import { PLAIN_GRASS, tussockGeometry } from '../geometry/plant-tussock.js';
import { C, createUnitShapes } from '../geometry/primitives.js';
import { SIEGE_ENGINE } from '../geometry/prop-siege.js';
import { createProps } from '../geometry/props.js';
import { createNoise } from '../math/noise.js';
import { createHash, mulberry32 } from '../math/random.js';
import { meshBoulders, meshCoverCells, meshTreeBins } from '../rendering/plant-cells.js';
import { createReeds } from '../rendering/plant-reeds.js';

// Every array of numbers a value holds, in a fixed order, as typed arrays: what a builder made, as it reads back.
function arraysOf(value, out = [], seen = new Set()) {
  if (!value || typeof value !== 'object' || seen.has(value)) return out;
  seen.add(value);
  if (ArrayBuffer.isView(value)) return (out.push(value), out);
  if (Array.isArray(value) && typeof value[0] === 'number') return (out.push(Float64Array.from(value)), out);
  if (value.isBufferGeometry) {
    for (const name of Object.keys(value.attributes).sort()) out.push(value.attributes[name].array);
    if (value.index) out.push(value.index.array);
    return out;
  }
  for (const key of Object.keys(value).sort()) arraysOf(value[key], out, seen);
  return out;
}
const digest = value => {
  const hash = digestOf('sha256');
  for (const array of arraysOf(value)) hash.update(new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
  return hash.digest('hex');
};
const floats = value => arraysOf(value).reduce((sum, array) => sum + array.length, 0);
function assertFinite(value, name) {
  for (const array of arraysOf(value)) for (const v of array) assert.ok(Number.isFinite(v), name);
}

function world(seed, options = {}) {
  const { fbm, vnoise } = createNoise(seed),
    hash = createHash(seed),
    shapes = createUnitShapes(fbm),
    houseKit = createHouseKit({ shapes });
  const props = createProps({
    houseKit,
    shapes,
    vnoise,
    hash,
    horse: (B, x, y, z) => B.wood.box(x, y + 0.8, z, 0.5, 1.2, 1.8, C(0x5a4030)),
    ...options,
  });
  const tints = createPlantTints({ vnoise, hash });
  return {
    houseKit,
    props,
    tints,
    shrubs: createShrubs({ hash, ...tints }),
    broadleaf: createBroadleaf(tints),
    trees: createTrees({ hash, ...tints, seed }),
  };
}

// A prop built into a fresh kit at a placement, from a fixed stream, read back as the kit's arrays.
function placed({ houseKit }, build) {
  const kit = houseKit.kitNew();
  houseKit.kitAt(kit, 3, 0.5, -2, 0.7, false, build, mulberry32(7));
  return houseKit.KIT_KEYS.map(key => kit[key].parts(true));
}

const PROPS = {
  tent: (P, B, R) => P.propTent(B, R, C(0xb8ab8c)),
  pavilion: (P, B, R) => P.propPavilion(B, R),
  crates: (P, B, R) => P.propCrates(B, R),
  stall: (P, B, R) => P.propStall(B, R),
  cart: (P, B, R) => P.propCart(B, R),
  wagon: (P, B, R) => P.propWagon(B, R),
  well: (P, B, R) => P.propWell(B, R),
  crane: (P, B, R) => P.propCrane(B, R),
  tomb: (P, B, R) => P.houseTomb(B, R, 0, 0, 0, 1, 0),
  trebuchet: (P, B, R) => P.propTrebuchet(B, R),
  'trebuchet at rest': (P, B, R) => P.propTrebuchet(B, R, false, 0.8),
  mangonel: (P, B, R) => P.propMangonel(B, R),
  'mangonel cocked': (P, B, R) => P.propMangonel(B, R, true),
  shot: (P, B, R) => P.propShotPile(B, R),
  'siege tower': (P, B, R) => P.propSiegeTower(B, R),
  'siege tower neglected': (P, B, R) => P.propSiegeTower(B, R, true, 0.9),
};

test('every prop builds sound, finite parts, the same from the same seed', () => {
  const one = world(5),
    again = world(5);
  for (const [name, build] of Object.entries(PROPS)) {
    const parts = placed(one, (B, R) => build(one.props, B, R));
    assert.ok(floats(parts) > 0, `${name} makes something`);
    assertFinite(parts, name);
    assert.equal(digest(parts), digest(placed(again, (B, R) => build(again.props, B, R))), `${name} is repeatable`);
  }
});

// What the camp's canvas made before a pavilion could have other than four walls and a standard other than a flag; the defaults
// keep these bytes.
const CANVAS_BYTES = {
  pavilion: [(P, B, R) => P.propPavilion(B, R), '210c7c0bb62a65a0e319397861c12449b133beeb3fa159603e38388a35fcb00c'],
  'pavilion of a world': [
    (P, B, R) => P.propPavilion(B, R, 9, 2.6, 5.4, { open: true, roof: 0xb0703f, wall: 0xbf8656 }),
    '5c1ac19e568ef8cf301366e8d024357a4207d39619526edb727763933729519b',
  ],
  standard: [(P, B, R) => P.propStandard(B, R), 'c4b3e03874781204e4fced0fb7b36693ccb9df37448c17fa6f7ae9b44c286b86'],
  'standard carried': [
    (P, B, R) => P.propStandard(B, R, 2.48, 0.92, 0.72, C(0x5e1f2a), C(0x5f5d58), 0.038),
    'bc18517e45f18b1c9e70eb64295fbb78eaab2be9e359c75004b293cb719e5626',
  ],
};

test('a square pavilion and a flag keep the bytes they had before other shapes were added', () => {
  const one = world(5);
  for (const [name, [build, bytes]] of Object.entries(CANVAS_BYTES))
    assert.equal(digest(placed(one, (B, R) => build(one.props, B, R))), bytes, name);
});

test('a pavilion of eight walls is built whole, and a standard can be a pennon or a bare pole', () => {
  const one = world(5),
    make = build => placed(one, (B, R) => build(one.props, B, R)),
    square = make((P, B, R) => P.propPavilion(B, R, 9, 2.6, 5.4)),
    eight = make((P, B, R) => P.propPavilion(B, R, 9, 2.6, 5.4, { sides: 8 }));
  assertFinite(eight, 'eight walls');
  assert.ok(floats(eight) > floats(square), 'more walls, more canvas and more posts');
  const flag = make((P, B, R) => P.propStandard(B, R, 2.4, 1.2, 0.3, C(0x5e1f2a), C(0x5f5d58), 0.038)),
    pennon = make((P, B, R) => P.propStandard(B, R, 2.4, 1.2, 0.3, C(0x5e1f2a), C(0x5f5d58), 0.038, 'pennon')),
    bare = make((P, B, R) => P.propStandard(B, R, 2.4, 1.2, 0.3, C(0x5e1f2a), C(0x5f5d58), 0.038, 'bare'));
  assertFinite(pennon, 'pennon');
  assert.equal(floats(pennon), floats(flag), 'the same cloth, cut to a point');
  assert.notEqual(digest(pennon), digest(flag));
  assert.ok(floats(bare) > 0 && floats(bare) < floats(flag), 'a pole and its finial, no cloth');
});

test('a market stall reports itself to the caller, and other trade props do not', () => {
  let stalls = 0;
  const one = world(5, { onStall: () => stalls++ });
  placed(one, (B, R) => one.props.propStall(B, R));
  assert.equal(stalls, 1);
  placed(one, (B, R) => one.props.propCrates(B, R));
  assert.equal(stalls, 1);
});

test('the props drawn into a builder of their own make whole triangles', () => {
  const { props } = world(3);
  for (const [name, build] of Object.entries({
    sheaf: (gb, R) => props.sheaf(gb, R, C(0xcdb97c), C(0xc29a45), 0.4, 12, false),
    haycock: gb => props.haycock(gb, false),
    sacks: gb => props.sackStanding(gb, C(0x9a8a66), 0, 0, 0, 0.3, 0.8, 0.5),
    skeleton: (gb, R) => props.skeleton(gb, R, 0, 0, 0, 0.6, 0.02),
  })) {
    const gb = new GB();
    build(gb, mulberry32(11));
    const parts = gb.parts(false);
    assert.ok(parts.position.length > 0 && parts.position.length % 9 === 0, `${name} is whole triangles`);
    assertFinite(parts, name);
  }
});

test('standing and lying sacks keep distinct geometry even though lying clones standing', () => {
  const { props } = world(3);
  const standing = new GB();
  props.sackStanding(standing, C(0x9a8a66), 0, 0, 0, 0, 1, 1);
  const lying = new GB();
  // Unit scale (long=1, wide=0.72, high=0.78) makes the transform identity so the raw cached shape decides the bounds.
  props.sackLying(lying, C(0x9a8a66), 0, 0, 0, 0, 1, 0.72, 0.78);
  let standMaxY = -Infinity,
    lieMaxY = -Infinity;
  for (let i = 1; i < standing.p.length; i += 3) standMaxY = Math.max(standMaxY, standing.p[i]);
  for (let i = 1; i < lying.p.length; i += 3) lieMaxY = Math.max(lieMaxY, lying.p[i]);
  assert.ok(Math.abs(standMaxY - 1) < 0.02, `standing sack should reach y=1, got ${standMaxY}`);
  assert.ok(Math.abs(lieMaxY - 0.78) < 0.02, `lying sack should reach y=0.78, got ${lieMaxY}`);
  assert.notDeepEqual([...standing.p], [...lying.p], 'lying sack must not reuse standing sack non-indexed geometry');
});

test('the plants grow the same from one seed and differently from another', () => {
  const one = world(1),
    again = world(1),
    other = world(2);
  const grown = w => ({
    conifer: w.trees.conifer(),
    burnt: w.trees.burntTree(),
    thorn: w.trees.thornTree(),
    acacia: w.trees.acacia(),
    cedar: w.trees.cedar(1),
    broadleaf: w.broadleaf.broadleaf(),
  });
  const a = grown(one),
    b = grown(again),
    c = grown(other);
  for (const name of Object.keys(a)) {
    assert.ok(floats(a[name].near) > 0 && floats(a[name].far) > 0, `${name} grows near and far`);
    assert.ok(floats(a[name].far) < floats(a[name].near), `${name} far is lighter than near`);
    assertFinite(a[name], name);
    assert.equal(digest(a[name]), digest(b[name]), `${name} is repeatable`);
  }
  for (const name of ['burnt', 'thorn', 'acacia', 'cedar'])
    assert.notEqual(digest(a[name]), digest(c[name]), `${name} grows from the world's seed`);
});

// How far a tree's parts reach along an axis, in metres.
const extent = (parts, axis) => {
  let least = Infinity,
    most = -Infinity;
  for (let i = axis; i < parts.p.length; i += 3) {
    least = Math.min(least, parts.p[i]);
    most = Math.max(most, parts.p[i]);
  }
  return most - least;
};
// how far a tree reaches out from its trunk's axis, whichever way (a crown of sprays at random headings is wide every way): the
// distance nine in ten of its points lie within, so no one loose needle card decides it
const reach = parts => {
  const out = [];
  for (let i = 0; i < parts.p.length; i += 3) out.push(Math.hypot(parts.p[i], parts.p[i + 2]));
  out.sort((a, b) => a - b);
  return out[Math.floor(out.length * 0.9)];
};
// how high a tree stands: its highest point (its lowest boughs droop to the ground, and below it where the ground falls away)
const top = parts => {
  let most = -Infinity;
  for (let i = 1; i < parts.p.length; i += 3) most = Math.max(most, parts.p[i]);
  return most;
};

// Where a tree's trunk stands at a height: the mean x of its vertices in a band round it, in metres.
const trunkX = (parts, [low, high]) => {
  let sum = 0,
    count = 0;
  for (let i = 1; i < parts.p.length; i += 3)
    if (parts.p[i] > low && parts.p[i] < high) {
      sum += parts.p[i - 1];
      count++;
    }
  return sum / count;
};

test('every tree grows variants of its own: each repeats, is lighter far than near, and is no other variant', () => {
  const w = world(3),
    again = world(3),
    kinds = [
      ['conifer', w.trees.conifer, again.trees.conifer],
      ['burnt', w.trees.burntTree, again.trees.burntTree],
      ['thorn', w.trees.thornTree, again.trees.thornTree],
      ['acacia', w.trees.acacia, again.trees.acacia],
      ['cedar', w.trees.cedar, again.trees.cedar],
      ['broadleaf', w.broadleaf.broadleaf, again.broadleaf.broadleaf],
    ];
  for (const [name, grow, regrow] of kinds) {
    const digests = [];
    for (let variant = 0; variant < 4; variant++) {
      const tree = grow(variant);
      assertFinite(tree, `${name} ${variant}`);
      assert.ok(floats(tree.far) < floats(tree.near), `${name} ${variant} far is lighter than near`);
      const once = digest(tree);
      assert.equal(once, digest(regrow(variant)), `${name} ${variant} is repeatable`);
      assert.ok(!digests.includes(once), `${name} ${variant} is no earlier variant`);
      digests.push(once);
    }
  }
  // a conifer's variants differ in proportion, as a wood's conifers do: the second a slender spire, the third low and broad
  const [first, slender, broad] = [0, 1, 2].map(variant => w.trees.conifer(variant));
  assert.ok(top(slender.near) > top(first.near) && top(first.near) > top(broad.near), 'the second stands tallest');
  assert.ok(reach(broad.near) > reach(first.near) && reach(first.near) > reach(slender.near), 'the third is widest');
  assert.ok(top(slender.far) > top(broad.far) && reach(slender.far) < reach(broad.far), 'their far trees agree');
  const [bent, leaning, straight] = [0, 1, 2].map(variant => w.trees.burntTree(variant));
  const KNEE = [1.6, 1.8]; // the burnt tree's first knot is at 1.7 m, where only its trunk stands
  assert.ok(
    trunkX(leaning.near, KNEE) > trunkX(bent.near, KNEE) && trunkX(bent.near, KNEE) > trunkX(straight.near, KNEE),
    'a burnt tree bends by its form',
  );
  assert.ok(
    extent(straight.near, 1) > extent(bent.near, 1) && extent(bent.near, 1) > extent(leaning.near, 1),
    'and broke where its form says',
  );
});

test('a shrub and a tussock have a near and a lighter far form', () => {
  const { shrubs } = world(4);
  const form = {
    stems: 5,
    lengths: [0.4, 0.7],
    leans: [0.5, 1],
    root: 0.04,
    wood: 3,
    leaf: 0.13,
    leaves: 4,
    splay: 1,
    cluster: 2,
    crown: 9,
    heart: 1,
    bark: 0x6b5a44,
    greens: [0x6a7448, 0x5c6640],
    dead: 0,
    stalks: 0,
    far: 4,
  };
  const { near, far } = shrubs.shrubParts(form, mulberry32(9));
  assertFinite({ near, far }, 'shrub');
  assert.ok(floats(far) > 0 && floats(far) < floats(near));
  const tuft = tussockGeometry(mulberry32(2), false, PLAIN_GRASS),
    tuftFar = tussockGeometry(mulberry32(2), true, PLAIN_GRASS),
    dryForm = { tones: PLAIN_GRASS.tones, blades: 24, wide: 0.03, mound: null, tall: [0.3, 0.6], lean: [0.1, 0.35], outward: 0.12 },
    dryFar = tussockGeometry(mulberry32(2), true, dryForm);
  for (const name of ['position', 'normal', 'color']) assert.ok(tuft.attributes[name], name);
  assert.ok(tuftFar.attributes.position.count < tuft.attributes.position.count);
  assert.equal(dryFar.attributes.position.count, 18, 'moundless far tussock emits 6 blade triangles without reading thatch');
});

test("a shrub's dry-stalk leaves take their own straw palette without moving the plant", () => {
  const { shrubs } = world(4);
  const form = {
    stems: 3,
    lengths: [0.4, 0.7],
    leans: [0.5, 1],
    root: 0.04,
    wood: 3,
    leaf: 0.13,
    leaves: 4,
    splay: 1,
    cluster: 2,
    crown: 3,
    heart: 1,
    bark: 0x6b5a44,
    greens: [0x6a7448],
    straw: 0xa89a7c,
    stalks: 2,
    far: 4,
  };
  const green = shrubs.shrubParts(form, mulberry32(9));
  const straw = shrubs.shrubParts({ ...form, strawLeaves: [0xa39462, 0x8f8154] }, mulberry32(9));
  assert.equal(digest(straw.near.p), digest(green.near.p));
  assert.notEqual(digest(straw.near.c), digest(green.near.c));
  assert.equal(digest(straw.far), digest(green.far));
});

test('a world tints its bark and crowns where it stands', () => {
  const { tints } = world(6);
  const bark = tints.barkTint(0x6a5d4f),
    a = [0, 0, 0],
    b = [0, 0, 0];
  bark(0, 1, 0, a);
  bark(40, 1, -30, b);
  for (const v of [...a, ...b]) assert.ok(v >= 0 && v <= 1);
  const drift = [0, 0, 0];
  tints.standColourDrift(120, -80, 0.5, drift);
  for (const v of drift) assert.ok(Number.isFinite(v));
});

test('broadleaf and tree builders use the caller’s crown tint', () => {
  const { tints } = world(1);
  let broadleafCalls = 0,
    treeCalls = 0;
  const broadleaf = createBroadleaf({
    ...tints,
    crownTint: hex => {
      broadleafCalls++;
      return tints.crownTint(hex);
    },
  });
  broadleaf.broadleaf();
  assert.ok(broadleafCalls > 0);
  const trees = createTrees({
    hash: createHash(1),
    ...tints,
    crownTint: hex => {
      treeCalls++;
      return tints.crownTint(hex);
    },
    seed: 1,
  });
  trees.acacia();
  assert.ok(treeCalls > 0);
});

test('reeds sway on the uniforms they are given and mesh into beds', () => {
  const { reedModels, meshReedBeds } = createReeds({ uTime: new Uniform(0), uWind: new Uniform(0) }),
    reeds = reedModels(mulberry32(5)),
    group = new Group();
  assert.ok(reeds.geo.attributes.position.count > reeds.far.attributes.position.count);
  const cells = meshReedBeds(group, [[[0, 0, 0, 1, 0.3, 0.9]], [[40, 0, 30, 1.2, 2, 0.8]]], reeds);
  assert.equal(cells.length, 2);
  assert.equal(group.children.length, 4, 'a near and a far mesh to each bed');
  assert.ok(Math.abs(cells[1].cx - 40) < 2 && Math.abs(cells[1].cz - 30) < 2 && cells[1].full === 1, "a bed's cell is where it grows");
});

test("a reed material made alone shares the clumps' program, so a land can warm it before any bed is raised", () => {
  const { reedMaterial, reedModels } = createReeds({ uTime: new Uniform(0), uWind: new Uniform(0) }),
    alone = reedMaterial(),
    clump = reedModels(mulberry32(5)).mat;
  assert.notEqual(alone, clump, 'each call makes a material');
  assert.equal(alone.customProgramCacheKey(), clump.customProgramCacheKey());
  assert.equal(alone.roughness, clump.roughness);
  assert.equal(alone.side, clump.side);
  assert.equal(alone.vertexColors, true);
});

test('tree bins, boulders and cover cells mesh into cells with their far twins', () => {
  const group = new Group(),
    material = new MeshBasicMaterial(),
    shape = () => {
      const gb = new GB();
      gb.box(0, 0.5, 0, 1, 1, 1, C(0x808080));
      return geometryOf(gb.parts(false));
    };
  const matrices = new Float32Array(32),
    colours = new Float32Array(6).fill(0.5);
  new Matrix4().makeTranslation(10, 0, 4).toArray(matrices, 0);
  new Matrix4().makeTranslation(14, 0, 4).toArray(matrices, 16);
  const seen = [];
  const trees = meshTreeBins(
    [
      { kind: 0, matrices, colours },
      { kind: 2, sparse: true, matrices, colours },
    ],
    { near: [shape(), null], far: [shape(), null], impostor: [{ size: 1 }, null] },
    { material, group, drawnAs: { 2: { form: 0, near: 55 } }, sight: (mesh, form) => seen.push(form) },
  );
  assert.equal(trees.length, 2);
  assert.equal(trees[0].full, 2);
  assert.equal(trees[1].full, undefined, 'a sparse bin keeps no count to restore');
  assert.equal(trees[1].near, 55);
  assert.ok(trees[0].lo && !trees[0].lo.visible);
  assert.ok(Math.abs(trees[0].cx - 12) < 1e-6 && trees[0].r >= 2);
  assert.deepEqual(seen, [0, 0]);

  const boulders = meshBoulders({ matrices, colours }, { rock: new BoxGeometry().toNonIndexed(), material, group });
  assert.equal(boulders.count, 2);

  const cover = meshCoverCells([{ form: 1, matrices, colours }], [null, [shape(), shape()]], {
    group,
    materialOf: () => material,
    forms: [{}, { sight: true, layer: 1, near: 30 }],
    sight: mesh => seen.push(mesh),
  });
  assert.equal(cover.length, 1);
  assert.equal(cover[0].near, 30);
  assert.ok(cover[0].mesh.layers.isEnabled(1) && !cover[0].mesh.layers.isEnabled(0));
  assert.equal(seen.length, 3);
});

test('a kind with several models makes a mesh to a model, each with its far twin and impostor; a sparse bin keeps one model', () => {
  const group = new Group(),
    material = new MeshBasicMaterial(),
    shape = size => {
      const gb = new GB();
      gb.box(0, 0.5 * size, 0, size, size, size, C(0x808080));
      return geometryOf(gb.parts(false));
    },
    models = [shape(1), shape(2), shape(3)],
    farModels = [shape(0.5), shape(1), shape(1.5)],
    impostors = models.map(geometry => ({ geometry, silhouette: 'round' })),
    shapes = { near: [models], far: [farModels], impostor: [impostors] };
  // sixty trees over a grid: every model has some
  const matrices = new Float32Array(60 * 16),
    colours = new Float32Array(60 * 3).fill(0.5);
  for (let i = 0; i < 60; i++) new Matrix4().makeTranslation((i % 10) * 7, 0, Math.floor(i / 10) * 9).toArray(matrices, i * 16);
  const sight = [];
  const cells = meshTreeBins([{ kind: 0, matrices, colours }], shapes, { material, group, sight: mesh => sight.push(mesh) });
  assert.ok(cells.length === 3, `a mesh to each of the three models (${cells.length})`);
  assert.equal(
    cells.reduce((sum, cell) => sum + cell.mesh.count, 0),
    60,
    'every tree is drawn once',
  );
  for (const cell of cells) {
    const variant = models.indexOf(cell.mesh.geometry);
    assert.ok(variant >= 0 && cell.mesh.count > 0);
    assert.equal(cell.lo.geometry, farModels[variant], "a mesh's far twin is its model's");
    assert.equal(cell.impostor, impostors[variant], 'and so is its impostor');
    assert.equal(cell.full, cell.mesh.count);
    assert.ok(!cell.lo.visible && cell.lo.count === cell.mesh.count);
    assert.ok(group.children.includes(cell.mesh) && group.children.includes(cell.lo));
  }
  assert.deepEqual(
    sight,
    cells.map(cell => cell.mesh),
    'every mesh is told of, in its order',
  );

  const gathered = meshTreeBins([{ kind: 0, sparse: true, matrices, colours }], shapes, { material, group });
  assert.equal(gathered.length, 1, 'a gathered cell keeps one model');
  assert.equal(gathered[0].mesh.count, 60);
  assert.equal(gathered[0].full, undefined);
  assert.ok(models.includes(gathered[0].mesh.geometry));
});

// The highest and lowest point a prop reaches, and its reach along +z and -z, read from a kit built at the origin.
function reachOf({ houseKit }, build) {
  const kit = houseKit.kitNew();
  houseKit.kitAt(kit, 0, 0, 0, 0, false, build, mulberry32(3));
  let top = -Infinity,
    bottom = Infinity,
    front = -Infinity,
    back = Infinity;
  for (const key of houseKit.KIT_KEYS) {
    const p = kit[key].parts(true).position;
    for (let i = 0; i < p.length; i += 3) {
      top = Math.max(top, p[i + 1]);
      bottom = Math.min(bottom, p[i + 1]);
      front = Math.max(front, p[i + 2]);
      back = Math.min(back, p[i + 2]);
    }
  }
  return { top, bottom, front, back };
}

test('a trebuchet stands on its sills, its arm cocked down behind it or hanging up at rest, and scales whole', () => {
  const one = world(5),
    { trebuchet: T } = SIEGE_ENGINE;
  const cocked = reachOf(one, (B, R) => one.props.propTrebuchet(B, R, true)),
    rest = reachOf(one, (B, R) => one.props.propTrebuchet(B, R, false)),
    small = reachOf(one, (B, R) => one.props.propTrebuchet(B, R, true, 0.5));
  assert.ok(cocked.bottom > -0.5 && cocked.bottom <= 0.01, 'nothing sinks far into the ground');
  // cocked, the counterweight is raised over the axle and the arm's tip lies past the back of the frame
  assert.ok(cocked.top > T.axleHeight && cocked.top < T.axleHeight + T.armLength * T.shortShare + 0.5);
  assert.ok(cocked.back < -T.baseLength / 2);
  // at rest the long arm stands up over the frame
  assert.ok(rest.top > T.axleHeight + T.armLength * (1 - T.shortShare) * 0.9);
  assert.ok(Math.abs(small.top - cocked.top * 0.5) < 0.1, 'a scale scales the whole engine');
});

test('a siege tower stands on its wheels to its storeys, a sound one hung with hides, a neglected one bare', () => {
  const one = world(5),
    { tower: T } = SIEGE_ENGINE;
  const sound = reachOf(one, (B, R) => one.props.propSiegeTower(B, R, false)),
    bare = reachOf(one, (B, R) => one.props.propSiegeTower(B, R, true)),
    small = reachOf(one, (B, R) => one.props.propSiegeTower(B, R, false, 0.5)),
    floors = T.storey * T.storeys + T.wheel;
  assert.ok(sound.bottom > -0.2 && sound.bottom <= 0.01, 'its wheels stand on the ground');
  assert.ok(sound.top > floors && sound.top < floors + T.bridge + 1.5, 'its posts and drawn-up bridge stand over the top floor');
  assert.ok(bare.top < sound.top, "a neglected tower's bridge hangs down");
  assert.ok(Math.abs(small.top - sound.top * 0.5) < 0.2, 'a scale scales the whole tower');
  const hides = neglected => {
    const kit = one.houseKit.kitNew();
    one.houseKit.kitAt(kit, 0, 0, 0, 0, false, (B, R) => one.props.propSiegeTower(B, R, neglected), mulberry32(3));
    return kit.cloth.parts(true).position.length;
  };
  assert.ok(hides(true) < hides(false) / 3, 'a neglected tower has lost most of its hides');
});

test('a mangonel loosed leans its arm on the stop; cocked, the arm lies back along the frame', () => {
  const one = world(5),
    { mangonel: M } = SIEGE_ENGINE;
  const loosed = reachOf(one, (B, R) => one.props.propMangonel(B, R, false)),
    cocked = reachOf(one, (B, R) => one.props.propMangonel(B, R, true));
  assert.ok(loosed.top > M.stopHeight && loosed.top < M.skeinHeight + M.armLength + 0.3);
  assert.ok(cocked.top < loosed.top, 'a cocked arm lies lower than a loosed one');
  assert.ok(cocked.back > -M.length / 2 - 0.5, 'a cocked arm stays over its frame');
});
