import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  BEDDED_BUTTE_DEFAULTS,
  CAMP_DEFAULTS,
  CAVERN_ROCK_PALETTE,
  CRYSTAL_PALETTE,
  DUST_CURTAIN_DEFAULTS,
  DUST_CURTAIN_SHAPE,
  ESCARPMENT_CLIFF_DEFAULTS,
  FALLEN_BEAST_DEFAULTS,
  FALLING_WATER_DEFAULTS,
  FLAME_DEFAULTS,
  GeometryBuilder,
  ICE_CLIFF_DEFAULTS,
  ICE_SHADER_PARTS,
  OUTCROP_DUST,
  OUTCROP_SANDSTONE,
  ROOT_TIP_SHARE,
  VALUE_NOISE_3D_GLSL,
  addFireSites,
  addFlame,
  addStillPool,
  angleDiff,
  buildBurstIceBlocks,
  buildCavernCrystal,
  buildCrystalCluster,
  buildFallenIceBlocks,
  buildFrozenFigure,
  buildFrozenFigures,
  buildIceBlock,
  buildIceCliffSheet,
  buildIceCliffSheetPaced,
  buildIceHollow,
  buildOutcrop,
  buildPuddleIce,
  buildRockDome,
  buildRockRoof,
  buildRockWall,
  buildRootTube,
  buildCampRampart,
  buildTentLines,
  buildWagonLine,
  createBeddedButte,
  createCrystalMaterial,
  createDustCurtain,
  createDustCurtainMaterial,
  createEscarpmentCliff,
  createFallingWaterMaterial,
  createFallingWaterSheets,
  createFireSite,
  createIceCliffField,
  createIceMaterial,
  createIceSheetTexture,
  createSmokeSite,
  createSpotFrame,
  domeReach,
  dustCurtainArrays,
  dustCurtainGeometry,
  growRootBranch,
  jointed,
  mulberry32,
  outcropReach,
  placeFallenBeasts,
  placeInstances,
  rootRadius,
  sampleRockSheet,
} from '../index.js';
import { createNoise } from '../math/numbers/noise.js';
import { createHash } from '../math/numbers/random.js';
import { TRS } from '../geometry/builder/primitives.js';

const flatGround = (x, z) => 0.4 * Math.sin(x * 0.05) * Math.cos(z * 0.05);

test('angleDiff wraps signed shortest angular differences into [-PI, PI)', () => {
  assert.ok(Math.abs(angleDiff(0, 0)) < 1e-12);
  assert.ok(Math.abs(angleDiff(0.5, -0.5) - 1) < 1e-12);
  assert.ok(angleDiff(Math.PI * 0.9, -Math.PI * 0.9) < 0);
  assert.ok(Math.abs(angleDiff(Math.PI * 0.9, -Math.PI * 0.9) + Math.PI * 0.2) < 1e-12);
  assert.ok(Math.abs(angleDiff(-Math.PI * 0.9, Math.PI * 0.9) - Math.PI * 0.2) < 1e-12);
  for (let a = -10; a <= 10; a += 0.7) {
    const d = angleDiff(a, 1.3);
    assert.ok(d >= -Math.PI && d < Math.PI, `out of range: ${d}`);
  }
});

test('jointed supports custom ramp threshold and sampleRockSheet builds creased geometry', () => {
  assert.equal(jointed(0, 3), 0);
  assert.ok(jointed(0.5, 4, 0.72) >= 0 && jointed(0.5, 4, 0.72) <= 1);
  assert.notEqual(jointed(0.24, 3, 0.7), jointed(0.24, 3, 0.72));
  const gb = new GeometryBuilder();
  sampleRockSheet(
    gb,
    4,
    3,
    (u, v) => [u * 6, v * 4, Math.sin(u * 2)],
    () => [0.5, 0.4, 0.3],
    { inside: true },
  );
  assert.ok(gb.parts(false).position.length > 0);
});

test('buildOutcrop and outcropReach produce deterministic bedded outcrops with optional gap and talus', () => {
  assert.equal(OUTCROP_SANDSTONE.length, 5);
  assert.equal(typeof OUTCROP_DUST, 'number');
  const reach = outcropReach(7, 1.2);
  assert.ok(reach > 0.4 && reach < 1.6);
  const gb = new GeometryBuilder();
  buildOutcrop(gb, flatGround, { x: 4, z: -6, rx: 8, rz: 7, h: 12, seed: 7 });
  const withTalus = gb.parts(false).position.length;
  const gbNoTalus = new GeometryBuilder();
  buildOutcrop(gbNoTalus, flatGround, {
    x: 4,
    z: -6,
    rx: 8,
    rz: 7,
    h: 12,
    seed: 7,
    talus: 0,
    gap: (a, up) => (Math.abs(a - 1.5) < 0.3 && up < 0.4 ? 3 : 0),
  });
  const withoutTalus = gbNoTalus.parts(false).position.length;
  assert.ok(withTalus > withoutTalus && withoutTalus > 1000);
});

test('cavern rock walls, roof, dome, crystals and crystal material build valid geometry', () => {
  assert.equal(CAVERN_ROCK_PALETTE.length, 4);
  assert.equal(CRYSTAL_PALETTE.length, 4);
  const gb = new GeometryBuilder();
  buildRockWall(gb, { from: [0, 0], to: [10, 0], y0: 0, y1: 5, normal: [0, 1], doors: [[0.3, 0.5, 2.5]] });
  buildRockRoof(gb, { x0: 0, z0: 0, x1: 10, z1: 8, y: 5, sag: 0.8 });
  assert.ok(domeReach(10, [0.5, 1.2], 0.8) > domeReach(10, [0.5, 1.2], 3.0) + 5);
  buildRockDome(gb, { cx: 20, cz: 10, floor: -4, radius: 10, height: 9, hole: 2, through: 2.5, gap: [0.5, 1.2] });
  assert.ok(gb.parts(false).position.length > 1000);

  const cb = new GeometryBuilder();
  buildCrystalCluster(cb, 0, 0, 0, { size: 1.8, random: mulberry32(11), lean: 0.4 });
  assert.ok(cb.parts(false).position.length > 0);
  const cavern = buildCavernCrystal(0, 0, flatGround, { radius: 8, column: { x: 2, z: 1, h: 6 }, random: mulberry32(12), clusters: 10 });
  assert.ok(cavern.parts(false).position.length > 500);
  const mat = createCrystalMaterial();
  assert.equal(mat.flatShading, true);
  assert.equal(mat.vertexColors, true);
  mat.dispose();
});

test('createBeddedButte and createEscarpmentCliff compute heights, ledges, sheets and stairs', async () => {
  assert.ok(BEDDED_BUTTE_DEFAULTS.height > 0 && ESCARPMENT_CLIFF_DEFAULTS.top > 0);
  const noise = createNoise(5).vnoise;
  const hash = createHash(5);
  const butte = createBeddedButte({ half: 40, ends: 12, height: 20, noise, hash, stacks: [[-4, 12, 4, 0.4, 3]] });
  const stand = butte.stand(flatGround, { x: 0, z: 0 });
  assert.ok(stand.top > stand.shelf && stand.shelf > stand.foot);
  assert.equal(stand.ledge(0, 1).length, 3);
  let breaths = 0;
  const butteGb = await butte.build({ x: 0, z: 0 }, flatGround, async () => {
    breaths++;
  });
  assert.ok(breaths > 0 && butteGb.parts(false).position.length > 5000);

  // runnels: none by default; when asked for, channels worn into the face (deeper into the rock, +x) at some places along it
  // and nowhere out of it, alike through every bed
  const runnelled = createBeddedButte({ half: 40, ends: 12, height: 20, noise, hash, runnels: 1.5, stacks: [] });
  const plain = createBeddedButte({ half: 40, ends: 12, height: 20, noise, hash, stacks: [] });
  let cut = 0;
  for (let z = -30; z <= 30; z += 0.5) {
    const d0 = runnelled.faceX(z, 0) - plain.faceX(z, 0),
      d3 = runnelled.faceX(z, 3) - plain.faceX(z, 3);
    assert.ok(d0 >= 0 && d0 <= 1.5 + 1e-9 && Math.abs(d0 - d3) < 1e-9);
    if (d0 > 1) cut++;
  }
  assert.ok(cut > 4 && cut < 110, `${cut} samples cut deep`);

  const cliff = createEscarpmentCliff({ noise, hash });
  assert.equal(cliff.floorHeight(400, -200, 1), 1);
  assert.ok(cliff.floorHeight(0, -280, 1) > 10);
  const sheetGb = cliff.buildSheet({ x: 0, z: 0 }, flatGround);
  assert.ok(sheetGb.parts(false).position.length > 5000);
  const stairGb = new GeometryBuilder();
  cliff.buildStair(flatGround, stairGb, mulberry32(9), { x0: 4, x1: 24, legs: 2, steps: 10 });
  assert.ok(stairGb.parts(false).position.length > 0);
});

test('ice cliff field, builders, puddle ice and procedural ice material work standalone', async () => {
  assert.ok(ICE_CLIFF_DEFAULTS.tall > 0 && ICE_SHADER_PARTS.surface.includes('uIceSheet'));
  const field = createIceCliffField({ half: 16, ends: 5, tall: 12, step: 1, bodies: 4 });
  const origin = { x: 0, z: 0 };
  const rng = mulberry32(42);
  const make = () => new GeometryBuilder();
  const into = { solid: make(), pane: make(), plug: make(), teeth: make(), deep: make(), socket: make(), veils: [make(), make()] };
  buildIceCliffSheet(field, origin, flatGround, rng, into);
  const paced = { solid: make(), pane: make(), plug: make(), teeth: make() };
  let breaths = 0;
  await buildIceCliffSheetPaced(field, origin, flatGround, {
    random: mulberry32(42),
    into: paced,
    breathe: async () => {
      breaths++;
    },
  });
  assert.ok(breaths > 1);
  for (const layer of Object.keys(paced)) assert.deepEqual(paced[layer].parts(false), into[layer].parts(false));
  buildIceHollow(field, origin, flatGround, into);
  buildFallenIceBlocks(field, into.solid, origin, { ground: flatGround, random: rng, count: 12 });
  buildBurstIceBlocks(field, into.solid, origin, { ground: flatGround, random: rng, count: 8 });
  buildIceBlock(into.solid, origin, rng, { x: 0, y: 1, z: 2, width: 1, height: 1, depth: 1, tone: [0.5, 0.1, 0.1] });
  buildPuddleIce(into.pane, origin, flatGround, rng, { x: 0, z: 4, radius: 1.2 });
  const bodies = make();
  buildFrozenFigure(bodies, rng, { x: 0, y: 2, z: 0, flesh: [0.1, 0.1, 0.12] });
  buildFrozenFigures(field, bodies, origin, { ground: flatGround, random: rng });
  for (const b of [into.solid, into.pane, into.plug, into.teeth, into.deep, into.socket, bodies]) {
    assert.ok(b.parts(false).position.length > 0);
  }
  const tex = createIceSheetTexture({ size: 32, seed: 3 });
  assert.equal(tex.image.width, 32);
  const mat = createIceMaterial({ sheet: tex, clear: true, glow: 0.2 });
  assert.equal(mat.transparent, true);
  assert.equal(mat.depthWrite, false);
  const sh = {
    uniforms: {},
    vertexShader: '#include <common>\n#include <begin_vertex>',
    fragmentShader:
      '#include <common>\n#include <color_fragment>\n#include <roughnessmap_fragment>\n#include <normal_fragment_maps>\n#include <emissivemap_fragment>\n#include <fog_fragment>',
  };
  mat.onBeforeCompile(sh);
  assert.equal(sh.uniforms.uIceSheet.value, tex);
  assert.ok(sh.fragmentShader.includes('icePlane'));
  // thawing ice in a dim place: less frost, and less light given back
  const wet = createIceMaterial({ sheet: tex, rime: 0.25, shade: 0.5, sky: 0.1, gleam: 0.4, close: 6 }),
    thawed = {
      uniforms: {},
      vertexShader: sh.vertexShader,
      fragmentShader: '#include <common>\n#include <color_fragment>\n#include <lights_fragment_end>',
    };
  wet.onBeforeCompile(thawed);
  assert.ok(thawed.fragmentShader.includes('rime * 0.200') && thawed.fragmentShader.includes('ice * 0.500'));
  assert.ok(thawed.fragmentShader.includes('indirectSpecular *= 0.100') && thawed.fragmentShader.includes('directSpecular *= 0.400'));
  assert.ok(thawed.fragmentShader.includes('* 6.000'));
  assert.notEqual(wet.customProgramCacheKey(), createIceMaterial({ sheet: tex }).customProgramCacheKey());
  mat.dispose();
  tex.dispose();
});

test('plant-roots tapers radii and grows branching tubes', () => {
  assert.equal(ROOT_TIP_SHARE, 0.08);
  assert.ok(rootRadius(1, 0) === 1 && Math.abs(rootRadius(1, 1) - ROOT_TIP_SHARE) < 1e-12);
  const gb = new GeometryBuilder();
  const tips = [];
  const path = growRootBranch(gb, mulberry32(77), [0, 0.2, 0], {
    direction: [1, 0.1, 0],
    length: 6,
    radius: 0.3,
    color: [0.3, 0.2, 0.1],
    step: 0.8,
    branches: 2,
    depth: 2,
    ground: flatGround,
    tips,
  });
  buildRootTube(gb, path, { baseRadius: 0.2, color: [0.3, 0.2, 0.1], sides: 5, random: mulberry32(78), ground: flatGround });
  assert.ok(tips.length >= 2 && gb.parts(false).position.length > 0);
});

test('dust and falling-water curtains build geometries, materials and updaters', () => {
  assert.ok(DUST_CURTAIN_SHAPE.rings.length === 2 && DUST_CURTAIN_DEFAULTS.beforeOpacity > 0);
  assert.ok(VALUE_NOISE_3D_GLSL.includes('ffbm') && FALLING_WATER_DEFAULTS.glassOpacity > 0);
  const arrays = dustCurtainArrays({ rings: [10, 15], around: 16, up: 4 });
  assert.ok(arrays.position.length > 0 && arrays.index instanceof Uint16Array);
  const geo = dustCurtainGeometry({ rings: [10], around: 12, up: 3 });
  assert.ok(geo.attributes.position.count > 0);
  geo.dispose();
  const group = new THREE.Group();
  const curtain = createDustCurtain({ parent: group, rings: [12], around: 12, up: 3 });
  curtain.update(2.5, 0.8, 0.6);
  assert.equal(curtain.mesh.visible, true);
  curtain.update(2.5, 0, 0.6);
  assert.equal(curtain.mesh.visible, false);
  curtain.dispose();
  const mat = createDustCurtainMaterial();
  assert.ok(mat.fragmentShader.includes('uBefore'));
  mat.dispose();

  const fw = createFallingWaterMaterial();
  assert.equal(fw.customProgramCacheKey(), 'falling-water');
  assert.equal(fw.emissive.getHex(), 0); // it is as dark as the night round it
  fw.dispose();
  const sheets = createFallingWaterSheets(group, {
    cylinders: [{ topRadius: 1, bottomRadius: 1.1, height: 1.2, y: 1 }],
    rings: [{ innerRadius: 1, outerRadius: 1.3, y: 0.4 }],
  });
  sheets.setTime(1.5);
  assert.equal(sheets.meshes.length, 2);
  sheets.dispose();
});

test('still pools, flames, fire sites, placeInstances, spot frame and camp layout helpers work', async () => {
  const group = new THREE.Group();
  const shared = new THREE.MeshStandardMaterial({ color: 0x224444 });
  const pool = addStillPool(group, { radius: 3, segments: 24, material: shared, renderOrder: 5 });
  assert.equal(pool.material, shared);
  assert.equal(pool.renderOrder, 5);
  const opaquePool = addStillPool(group, { radius: 2, transparent: false });
  assert.equal(opaquePool.material.transparent, false);
  opaquePool.material.dispose();

  const sites = [];
  addFireSites(sites, { space: 'valley', x: 1, y: 2, z: 3, size: 0.5, smoke: 1 });
  assert.equal(sites.length, 2);
  assert.equal(sites[0].type, 'fire');
  assert.equal(sites[1].type, 'smoke');
  assert.equal(createFireSite({ x: 0, y: 0, z: 0, kind: 'brazier' }).kind, 'brazier');
  const besideWall = [];
  addFireSites(besideWall, { x: 1, y: 2, z: 3, out: [0, 1.2] });
  assert.deepEqual(besideWall[0].out, [0, 1.2]);
  assert.equal(createSmokeSite({ x: 0, y: 0, z: 0, thin: 0.2 }).thin, 0.2);

  assert.equal(FLAME_DEFAULTS.lampSize, 0.2);
  const flameSites = [];
  const lamp = addFlame(group, { x: 1, y: 2, z: 3, size: 0.1, space: 'hall', onSite: s => flameSites.push(s) });
  assert.equal(lamp.site.light, FLAME_DEFAULTS.lampLight.light);
  assert.equal(flameSites.length, 1);

  const box = new THREE.BoxGeometry(1, 1, 1);
  const inst = placeInstances({
    geometry: box,
    material: shared,
    capacity: 4,
    parent: group,
    place(put) {
      put(TRS(0, 0, 0, 1, 1, 1), 0x886644);
      put(TRS(2, 0, 1, 1, 1, 1), [0.5, 0.4, 0.3]);
    },
  });
  assert.equal(inst.count, 2);
  assert.ok(inst.instanceColor && inst.boundingSphere);
  // tinted: white copies unless put tints them, so an untinted mesh shares its material's instance-coloured program
  const white = placeInstances({
    geometry: box,
    material: shared,
    capacity: 3,
    tinted: true,
    place(put) {
      put(TRS(0, 0, 0, 1, 1, 1));
      put(TRS(1, 0, 0, 1, 1, 1), [0.5, 0.4, 0.3]);
    },
  });
  assert.ok(white.instanceColor);
  assert.deepEqual([...white.instanceColor.array.slice(0, 3)], [1, 1, 1]);
  assert.ok(Math.abs(white.instanceColor.array[3] - 0.5) < 1e-6);
  assert.equal(
    placeInstances({ geometry: box, material: shared, capacity: 1, place: put => put(TRS(0, 0, 0, 1, 1, 1)) }).instanceColor,
    null,
  );

  const spot = createSpotFrame({
    ground: flatGround,
    origin: { x: 10, z: 20 },
    offset: [5, -3],
    createBuilder: () => new GeometryBuilder(),
  });
  assert.equal(spot.x0, 15);
  assert.equal(spot.z0, 17);
  assert.equal(spot.make().ox, 15);

  assert.ok(CAMP_DEFAULTS.canvasPalette.length === 4 && FALLEN_BEAST_DEFAULTS.hides.length === 3);
  const solid = [];
  let tents = 0;
  let fires = 0;
  let wagons = 0;
  const rng = mulberry32(99);
  buildTentLines({
    kit: {},
    spot,
    random: rng,
    rows: 2,
    files: 3,
    solid,
    placeKit: (_kit, _x, _y, _z, _yaw, _p, fn, r) => fn({}, r),
    buildTent: () => tents++,
    buildCookfire: () => {},
    onFire: () => fires++,
  });
  await buildWagonLine({
    kit: {},
    spot,
    random: rng,
    count: 3,
    gap: 6,
    solid,
    placeKit: (_kit, _x, _y, _z, _yaw, _p, fn, r) => fn({}, r),
    buildWagon: () => wagons++,
  });
  assert.ok(tents > 0 && fires > 0 && wagons === 3 && solid.length === tents + 3);

  // a fortified camp's rampart: a bank on every side, stakes along it, a gap and two posts at each gate; ground it may not
  // cross (keep) is left bare
  const bank = new GeometryBuilder(),
    stakes = new GeometryBuilder(),
    rampart = { bank, wood: stakes, spot, random: mulberry32(5), width: 40, depth: 30, turn: 0.4 },
    gateways = buildCampRampart({ ...rampart, gates: ['front', 'left'] });
  assert.equal(gateways.length, 2);
  const banked = bank.parts(false).position.length,
    staked = stakes.parts(false).position.length;
  assert.ok(banked > 0 && banked % 9 === 0 && staked > 0);
  // the front gate's middle lies on the front side, the camp's depth along its bearing
  const [fx, fz] = gateways[0];
  assert.ok(Math.abs(fx - (spot.x0 + 15 * Math.sin(0.4))) < 1e-6 && Math.abs(fz - (spot.z0 + 15 * Math.cos(0.4))) < 1e-6);
  // the stakes handed out instead, one by one, leaving only the gates' posts in the wood
  const posts = new GeometryBuilder(),
    handed = [];
  buildCampRampart({
    ...rampart,
    bank: new GeometryBuilder(),
    wood: posts,
    random: mulberry32(5),
    gates: ['front', 'left'],
    stakes: (foot, tip, thickness) => handed.push({ foot, tip, thickness }),
  });
  const postsAlone = posts.parts(false).position.length;
  assert.ok(handed.length > 100 && postsAlone > 0 && postsAlone < staked / 20);
  assert.ok(handed.every(({ foot, tip, thickness }) => tip[1] > foot[1] && thickness === 0.14));
  const none = new GeometryBuilder();
  buildCampRampart({ ...rampart, random: mulberry32(5), bank: none, wood: none, gates: [], keep: () => false });
  assert.equal(none.parts(false).position.length, 0);

  const beasts = placeFallenBeasts({
    geometry: box,
    material: shared,
    parent: group,
    spot,
    spots: [
      [1, 2, 0.4],
      [-2, 3, 1.2],
    ],
  });
  assert.equal(beasts.count, 2);
  box.dispose();
  shared.dispose();
});
