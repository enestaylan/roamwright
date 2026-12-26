import assert from 'node:assert/strict';
import { createHash as digestOf } from 'node:crypto';
import test from 'node:test';
import { BoxGeometry, Group, Matrix4, MeshBasicMaterial, Uniform } from 'three';
import { GB } from '../geometry/builder/builder.js';
import { geometryOf } from '../geometry/meshes/geometry-view.js';
import { createHouseKit } from '../geometry/towns/house-kit.js';
import { createBroadleaf } from '../geometry/plants/plant-broadleaf.js';
import { LEAF_CARD_BASE } from '../geometry/plants/leaf-cards.js';
import { createPlantTints } from '../geometry/plants/plant-tints.js';
import { createTrees } from '../geometry/plants/plant-trees.js';
import { C, createUnitShapes } from '../geometry/builder/primitives.js';
import { createProps } from '../geometry/props/props.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash, mulberry32 } from '../math/numbers/random.js';
import { cragRock } from '../geometry/land/strata-rocks.js';
import { meshBoulders, meshCoverCells, meshTreeBins } from '../rendering/plants/plant-cells.js';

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
    shapes = createUnitShapes(),
    houseKit = createHouseKit({ shapes });
  const props = createProps({
    houseKit,
    shapes,
    vnoise,
    hash,
    ...options,
  });
  const tints = createPlantTints({ vnoise, hash });
  return {
    houseKit,
    props,
    tints,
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
  tomb: (P, B, R) => P.houseTomb(B, R, 0, 0, 0, 1, 0),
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
// keep these bytes. Recorded anew when canvas and flags were cut and tagged to move in the wind.
const CANVAS_BYTES = {
  pavilion: [(P, B, R) => P.propPavilion(B, R), '77b9de10b95616790aad2669700736f909096e5d58788aa9be19cd43e55d6481'],
  'pavilion of a world': [
    (P, B, R) => P.propPavilion(B, R, 9, 2.6, 5.4, { open: true, roof: 0xb0703f, wall: 0xbf8656 }),
    'cf4d9c34a40d8f809fe4a061b2b491ee74a2453b27e0be32cd7adfca2e1502d7',
  ],
  standard: [(P, B, R) => P.propStandard(B, R), '79ea19eb2f34e149faf100dd55fd9841153813cadd9ffa75b3f4e6234f00fcfd'],
  'standard carried': [
    (P, B, R) => P.propStandard(B, R, 2.48, 0.92, 0.72, C(0x5e1f2a), C(0x5f5d58), 0.038),
    '57f2735e9dd488ca929f0c565a074ba9793cc54569125162ad78532b3f2da27b',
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
    sacks: gb => props.sackStanding(gb, C(0x9a8a66), { x: 0, y: 0, z: 0, ry: 0.3, tall: 0.8, wide: 0.5 }),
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
  props.sackStanding(standing, C(0x9a8a66), { x: 0, y: 0, z: 0, ry: 0, tall: 1, wide: 1 });
  const lying = new GB();
  // Unit scale (long=1, wide=0.72, high=0.78) makes the transform identity so the raw cached shape decides the bounds.
  props.sackLying(lying, C(0x9a8a66), { x: 0, y: 0, z: 0, ry: 0, long: 1, wide: 0.72, high: 0.78 });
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
  assert.ok(top(straight.near) > top(bent.near) && top(bent.near) > top(leaning.near), 'a burnt tree broke where its form says');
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

  const boulders = meshBoulders({ matrices, colours }, { rock: cragRock(1), material, group });
  assert.equal(
    boulders.reduce((sum, { count }) => sum + count, 0),
    2,
  );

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
