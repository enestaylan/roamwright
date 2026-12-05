import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import {
  CALM_DOME_DEFAULTS,
  GROUND_CRACK_DEFAULTS,
  GROUND_CRACK_SHAPE,
  GeometryBuilder,
  QUARRY_FACE_DEFAULTS,
  buildQuarryFace,
  createCalmDome,
  createHarbourKit,
  createHangingChain,
  createMineProps,
  MINE_PROPS_DEFAULTS,
  createGroundCrackMaterial,
  createGroundCracks,
  createStormSilhouetteMaterial,
  groundCrackArrays,
  groundCrackGeometry,
} from '../index.js';
import { createNoise } from '../math/noise.js';
import { createHash, mulberry32 } from '../math/random.js';
import { C, createUnitShapes } from '../geometry/primitives.js';

const flatGround = () => 0;
const LIME = [0xd9d1b9, 0xcfc6ab, 0xe2dcc8, 0xc6bca0];
const wallPoints = (count, step = 5) =>
  Array.from({ length: count + 1 }, (_, i) => ({ x: i * step, z: 0, nx: 0, nz: -1, y0: 2, top: 14, dust: [0.62, 0.57, 0.47] }));
const LOOK = { floor: 0, bed: 3.7, cap: 2, tones: LIME, capTone: 0xcdc5ae, seed: 301 };

// The builder's vertices as plain triples, in the order they were written.
function vertices(builder) {
  const parts = builder.parts(false);
  const out = [];
  for (let i = 0; i < parts.position.length; i += 3) out.push([parts.position[i], parts.position[i + 1], parts.position[i + 2]]);
  return out;
}

test('buildQuarryFace lays rows at bed heights, breaks each bed into blocks and runs its top back into the rock', () => {
  const face = new GeometryBuilder();
  buildQuarryFace(face, wallPoints(12), { ...LOOK, ground: flatGround });
  const verts = vertices(face);
  // one column holds every row: the foot, three rows in each bed the wall spans, the lip and four over the top
  const bedRows = [];
  for (let k = 0; k * 3.7 < 14; k++) for (const f of QUARRY_FACE_DEFAULTS.rows) bedRows.push((k + f) * 3.7);
  const levels = [2, ...bedRows.filter(y => y > 2.05 && y < 13.7), 14];
  const column = verts.slice(0, levels.length + QUARRY_FACE_DEFAULTS.capRows.length);
  for (let j = 0; j < levels.length; j++) assert.ok(Math.abs(column[j][1] - levels[j]) < 1e-5, `no row at ${levels[j]}`);
  assert.equal(verts.length, 13 * column.length);
  // the face leans back as it rises: its lip further into the rock (+z, behind the normal's -z) than its foot
  assert.ok(column[levels.length - 1][2] > column[0][2] + 0.5, 'the face leans back');
  // the top runs back into the rock, and its last row comes down to meet the ground
  const capRows = column.slice(levels.length);
  assert.ok(capRows[0][2] > column[levels.length - 1][2] && capRows[3][2] > capRows[0][2], 'the top runs back');
  assert.ok(capRows[3][1] < capRows[2][1] && capRows[3][1] > -0.35 - 1e-6, 'the last row of the top meets the ground');
  // blocks: along one row the vertices stand at different depths, each block a little proud of or behind its neighbours
  const aRow = verts.filter((_, i) => i % column.length === 4).map(v => v[2]);
  assert.ok(Math.max(...aRow) - Math.min(...aRow) > 0.3, 'the blocks of a bed stand proud and behind');
  // every colour is a lit tone
  const colours = face.parts(false).color;
  for (let i = 0; i < colours.length; i += 3) assert.ok(colours[i] > 0.05 && colours[i] < 1.2 && colours[i + 1] > 0.05);
});

test('buildQuarryFace: fewer rows for a far face, no top where the cap is 0, nothing for one point, and a soffit closes the brow', () => {
  const plain = new GeometryBuilder();
  buildQuarryFace(plain, wallPoints(12), { ...LOOK, cap: 0, ground: flatGround });
  const plainVerts = vertices(plain).length;
  const far = new GeometryBuilder();
  buildQuarryFace(far, wallPoints(12), { ...LOOK, cap: 0, rows: [0, 0.55], ground: flatGround });
  assert.ok(vertices(far).length < plainVerts, 'a far face has fewer rows');
  const capped = new GeometryBuilder();
  buildQuarryFace(capped, wallPoints(12), { ...LOOK, ground: flatGround });
  assert.equal(vertices(capped).length, plainVerts + 13 * QUARRY_FACE_DEFAULTS.capRows.length, 'the top adds its rows a column');
  const none = new GeometryBuilder();
  buildQuarryFace(none, wallPoints(0), LOOK);
  assert.equal(none.count, 0, 'one point builds nothing');

  const soffits = wallPoints(12);
  for (let i = 3; i <= 7; i++) soffits[i].soffit = [i * 5, 13.2, 2.5];
  const brow = new GeometryBuilder();
  buildQuarryFace(brow, soffits, { ...LOOK, ground: flatGround });
  const quads = 4; // points 3-4, 4-5, 5-6 and 6-7: each closes its gap with four vertices and two triangles
  assert.equal(vertices(brow).length, vertices(capped).length + quads * 4);
  assert.equal(brow.parts(false).index.length, capped.parts(false).index.length + quads * 6);
});

test('buildQuarryFace runs a bench cap back along each point’s own direction', () => {
  const points = wallPoints(1);
  for (const point of points) {
    point.backX = 1;
    point.backZ = 0;
  }
  const face = new GeometryBuilder();
  buildQuarryFace(face, points, LOOK);
  const verts = vertices(face);
  const column = verts.slice(0, verts.length / points.length);
  const lip = column.at(-1 - QUARRY_FACE_DEFAULTS.capRows.length);
  const firstCap = column.at(-QUARRY_FACE_DEFAULTS.capRows.length);
  assert.ok(firstCap[0] > lip[0] + 0.25, 'the cap follows +x rather than the wall normal');
  assert.ok(Math.abs(firstCap[2] - lip[2]) < 1e-6);
});

test("buildQuarryFace works with its own defaults and with a world's noise, hash and colour", () => {
  const own = new GeometryBuilder();
  buildQuarryFace(own, wallPoints(6), LOOK);
  const bound = new GeometryBuilder();
  buildQuarryFace(bound, wallPoints(6), { ...LOOK, noise: createNoise(5).fbm, hash: createHash(5), color: C });
  assert.ok(own.count > 0 && bound.count > 0);
  assert.notEqual(Buffer.from(own.parts(false).position.buffer).toString(), Buffer.from(bound.parts(false).position.buffer).toString());
});

test('groundCrackArrays walks cracks outward from a point, forking now and then, between two lips', () => {
  const roll = (x, z) => 0.5 * Math.sin(x * 0.1) * Math.cos(z * 0.08);
  const a = groundCrackArrays({ centre: { x: 10, z: -4 }, ground: roll, random: mulberry32(3) });
  const b = groundCrackArrays({ centre: { x: 10, z: -4 }, ground: roll, random: mulberry32(3) });
  assert.equal(a.position.length, a.color.length);
  assert.equal(a.position.length / 3, a.crack.length / 2);
  assert.deepEqual([...a.position], [...b.position], 'the same random source lays the same cracks');
  assert.equal(a.position.length % 18, 0, 'every piece is three quads of two triangles');
  assert.ok(a.position.length > 3 * 6 * GROUND_CRACK_SHAPE.cracks * 10, 'the cracks run out a good way');
  const far = Math.max(...a.crack.filter((_, i) => i % 2 === 0));
  assert.ok(
    far > GROUND_CRACK_SHAPE.reach[0] && far < GROUND_CRACK_SHAPE.reach[1] + GROUND_CRACK_SHAPE.step,
    'no crack runs past its reach',
  );
  // across a crack: a lip is 1, the gash 0; the lips stand proud of the gash by the crust's heave
  let lips = 0;
  for (let v = 0; v < a.crack.length / 2; v++) {
    const across = a.crack[v * 2 + 1];
    assert.ok(across === 0 || across === 1);
    if (across === 1) {
      lips++;
      const x = a.position[v * 3],
        z = a.position[v * 3 + 2];
      const proud = a.position[v * 3 + 1] - roll(x, z) - 0.06;
      assert.ok(proud >= 0 && proud < 0.03, 'a lip stands on the ground, a little proud');
    } else assert.ok(a.color[v * 3] < 0.1, 'the gash is dark');
  }
  assert.ok(lips > 0 && lips < a.crack.length / 2, 'both lips and gash are laid');
  const other = groundCrackArrays({ centre: { x: 0, z: 0 }, random: mulberry32(4) });
  assert.notEqual(other.position.length, a.position.length, 'another seed forks elsewhere');
  const flat = groundCrackArrays();
  assert.ok(flat.position.length > 0, 'the defaults stand alone');
});

test('groundCrackGeometry, createGroundCrackMaterial and createGroundCracks bind the cracks with their handles', () => {
  const geo = groundCrackGeometry({ centre: { x: 2, z: 3 }, random: mulberry32(5) });
  assert.deepEqual(Object.keys(geo.attributes).sort(), ['aCrack', 'color', 'normal', 'position']);
  assert.equal(geo.attributes.aCrack.itemSize, 2);
  assert.equal(geo.attributes.position.count, geo.attributes.normal.count);
  for (let i = 0; i < geo.attributes.normal.count; i++) {
    const normal = geo.attributes.normal;
    assert.ok(Math.abs(Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < 1e-5, 'unit normals');
    assert.ok(normal.getY(i) > 0, 'every face looks upward: a lip stands steep, but never down');
  }
  geo.dispose();

  const front = { value: 12 },
    heat = { value: 0.7 };
  const material = createGroundCrackMaterial({ front, heat });
  assert.equal(material.customProgramCacheKey(), GROUND_CRACK_DEFAULTS.cacheKey);
  assert.equal(createGroundCrackMaterial({ cacheKey: 'other-cracks' }).customProgramCacheKey(), 'other-cracks');
  const sh = {
    uniforms: {},
    vertexShader: '#include <common>\nvoid main(){\n#include <begin_vertex>\n}',
    fragmentShader:
      '#include <common>\nvoid main(){\n#include <clipping_planes_fragment>\n#include <color_fragment>\n#include <emissivemap_fragment>\n}',
  };
  material.onBeforeCompile(sh);
  assert.equal(sh.uniforms.uFront, front);
  assert.equal(sh.uniforms.uHeat, heat);
  assert.ok(sh.fragmentShader.includes('if (vCrack.x > uFront) discard;'), 'a crack is drawn only as far as it has run');
  assert.ok(sh.fragmentShader.includes('uHeat * pow(core, 6.0)'), 'the gash glows by the heat');
  assert.ok(sh.vertexShader.includes('vCrack = aCrack;'));
  material.dispose();

  const group = new THREE.Group();
  const cracks = createGroundCracks({ parent: group, centre: { x: 0, z: 0 }, random: mulberry32(6) });
  assert.equal(group.children.length, 1);
  assert.equal(cracks.mesh.visible, false, 'hidden until it is shown');
  assert.equal(cracks.mesh.receiveShadow, true);
  assert.equal(cracks.front.value, 0);
  assert.equal(cracks.heat.value, 0);
  const seen = { uniforms: {}, vertexShader: '#include <common>', fragmentShader: '#include <common>' };
  cracks.material.onBeforeCompile(seen);
  assert.equal(seen.uniforms.uFront, cracks.front, "the mesh's material reads the handle it handed out");
  cracks.dispose();
  assert.equal(group.children.length, 0);
});

test('createStormSilhouetteMaterial takes any geometry and reads the handles it was given', () => {
  const show = { value: 0.4 },
    time = { value: 2 },
    light = { value: new THREE.Color(0.5, 0.4, 0.3) };
  const material = createStormSilhouetteMaterial({ show, time, light });
  assert.equal(material.uniforms.uShow, show);
  assert.equal(material.uniforms.uTime, time);
  assert.equal(material.uniforms.uLight, light);
  assert.equal(material.fog, true);
  assert.equal(material.depthWrite, false);
  assert.ok(material.fragmentShader.includes('ffbm('), "the dust tears the shape with the curtain's noise");
  assert.ok(material.fragmentShader.includes('uShow *'), 'nothing shows at show 0');
  const own = createStormSilhouetteMaterial();
  assert.equal(own.uniforms.uShow.value, 1);
  assert.equal(own.uniforms.uTime.value, 0);
  material.dispose();
  own.dispose();
});

test('createCalmDome makes a hidden half sphere of still air, added to the picture and fading in haze when asked', () => {
  const group = new THREE.Group();
  const dome = createCalmDome({ parent: group, at: { x: 3, y: 1.5, z: -2 }, radius: 8 });
  assert.equal(group.children.length, 1);
  assert.equal(dome.visible, false, 'hidden until its keeper shows it');
  assert.deepEqual(dome.position.toArray(), [3, 1.5, -2]);
  const material = dome.material;
  assert.equal(material.type, 'MeshBasicMaterial');
  assert.equal(material.transparent, true);
  assert.equal(material.opacity, CALM_DOME_DEFAULTS.opacity);
  assert.equal(material.blending, THREE.AdditiveBlending);
  assert.equal(material.depthWrite, false);
  assert.equal(material.side, THREE.DoubleSide);
  assert.equal(material.color.getHex(), CALM_DOME_DEFAULTS.color);
  assert.equal(material.defines, undefined, 'no haze define unless asked');
  assert.equal(dome.geometry.type, 'SphereGeometry');
  assert.equal(dome.geometry.parameters.radius, 8);
  assert.equal(dome.geometry.parameters.thetaStart, 0);
  assert.ok(Math.abs(dome.geometry.parameters.thetaLength - Math.PI / 2) < 1e-12, 'a half sphere');
  const fading = createCalmDome({ fogFades: true, segments: [12, 6], color: 0xffffff, opacity: 0.2 });
  assert.deepEqual(fading.material.defines, { FOG_FADES: '' });
  assert.equal(fading.material.color.getHex(), 0xffffff);
  assert.equal(fading.material.opacity, 0.2);
  assert.equal(fading.geometry.parameters.widthSegments, 12);
  const own = createCalmDome();
  assert.equal(own.geometry.parameters.radius, CALM_DOME_DEFAULTS.radius);
  assert.equal(own.geometry.parameters.heightSegments, CALM_DOME_DEFAULTS.segments[1]);
  for (const d of [dome, fading, own]) {
    d.geometry.dispose();
    d.material.dispose();
  }
});

test('createHangingChain hangs links along a sagging span, alternating a quarter round, and allocates nothing per span', () => {
  const group = new THREE.Group();
  const chain = createHangingChain({ parent: group, spans: 3, links: 8 });
  assert.equal(group.children.length, 1);
  assert.equal(chain.mesh.count, 0, 'nothing drawn before the first finish');
  assert.equal(chain.mesh.castShadow, true);
  assert.equal(chain.mesh.frustumCulled, false);
  assert.equal(chain.mesh.instanceMatrix.array.length, 8 * 3 * 16);
  const place = (from, to) => {
    chain.begin();
    chain.from.set(...from);
    chain.to.set(...to);
    chain.addSpan();
    chain.finish();
  };
  place([0, 1, 0], [2, 1, 0]);
  assert.equal(chain.mesh.count, 8);
  const matrices = chain.mesh.instanceMatrix.array.slice(); // a copy: the next span is written into the same buffer
  // the links run from the first end to the second, each a little lower in the middle (the sag) and none above the ends
  let lowest = Infinity;
  for (let k = 0; k < 8; k++) {
    const x = matrices[k * 16 + 12],
      y = matrices[k * 16 + 13];
    assert.ok(x > (k / 8) * 2 - 1e-6 && x < ((k + 1) / 8) * 2 + 1e-6, `link ${k} lies along the span`);
    assert.ok(y <= 1 && y >= 1 - 0.7, 'the span sags and never rises above its ends');
    lowest = Math.min(lowest, y);
  }
  assert.ok(lowest < 0.65, 'the middle links hang low');
  // alternate links are a quarter round from each other: their stretched axes differ
  const axis = k => [matrices[k * 16 + 4], matrices[k * 16 + 5], matrices[k * 16 + 6]];
  assert.notDeepEqual(
    axis(0).map(v => v.toFixed(3)),
    axis(1).map(v => v.toFixed(3)),
  );
  // the matrix is stored column by column: each column is a link's axis in the world, its length the link's size along it
  const columnLength = (k, c) => Math.hypot(matrices[k * 16 + 4 * c], matrices[k * 16 + 4 * c + 1], matrices[k * 16 + 4 * c + 2]);
  assert.ok(Math.abs(columnLength(0, 0) - 1) < 1e-6 && Math.abs(columnLength(0, 2) - 1) < 1e-6, 'a link is one wide across');
  assert.ok(Math.abs(Math.hypot(...axis(0)) - 2.2) < 1e-6, 'and stretched along its axis');
  // a long span sags no less than the least; a short one more
  place([0, 1, 0], [0.4, 1, 0]);
  const short = chain.mesh.instanceMatrix.array;
  assert.ok(short[4 * 16 + 13] < matrices[4 * 16 + 13], 'a short span sags more');
  // three spans fit, a fourth is left out
  chain.begin();
  for (let s = 0; s < 5; s++) {
    chain.from.set(s, 1, 0);
    chain.to.set(s + 0.5, 1, 0);
    chain.addSpan();
  }
  chain.finish();
  assert.equal(chain.mesh.count, 24, 'a span past the capacity is left out');
  assert.equal(chain.mesh.instanceMatrix.version > 0, true);
  chain.dispose();
  assert.equal(group.children.length, 0);
  const own = createHangingChain();
  assert.equal(own.mesh.count, 0);
  assert.equal(own.mesh.geometry.parameters.radialSegments, 4);
  own.dispose();
});

test("createHarbourKit().quayWall builds a wall from its foot past the quay's level, with bollards following the ground", () => {
  const shapes = createUnitShapes();
  const { quayWall } = createHarbourKit({ shapes });
  const gb = new GeometryBuilder();
  const rng = mulberry32(31);
  const level = x => 3 - 0.01 * x;
  quayWall(gb, rng, { width: 120, level, stone: 0xb7ae98, bollards: { half: 50, step: 10, at: 3.5 } });
  const parts = gb.parts(false);
  // the wall (36 vertices) and eleven bollards (72 each)
  assert.equal(parts.position.length / 3, 36 + 11 * 72);
  const top = Math.max(...Array.from({ length: 36 }, (_, i) => parts.position[i * 3 + 1]));
  const bottom = Math.min(...Array.from({ length: 36 }, (_, i) => parts.position[i * 3 + 1]));
  assert.ok(Math.abs(top - 3.05) < 1e-6 && bottom === -3, 'the wall stands from its foot to its coping, 5 cm over the level');
  // a bollard at x = -50 stands with its foot on the level there (3.5), one at +50 on 2.5
  const bollard = n => parts.position.slice(36 * 3 + n * 72 * 3, 36 * 3 + (n + 1) * 72 * 3);
  const ofBollard = (n, c) => Array.from({ length: 72 }, (_, v) => bollard(n)[v * 3 + c]);
  const foot = n => Math.min(...ofBollard(n, 1));
  const middle = n => (Math.min(...ofBollard(n, 0)) + Math.max(...ofBollard(n, 0))) / 2;
  assert.ok(Math.abs(middle(0) + 50) < 1e-5 && Math.abs(foot(0) - 3.5) < 1e-6, 'the first bollard at -half, its foot on the level');
  assert.ok(Math.abs(middle(10) - 50) < 1e-5 && Math.abs(foot(10) - 2.5) < 1e-6, 'the last at +half, on its own');
  // the wall is lighter than its bollards (0.8 against 0.7 of the stone)
  assert.ok(parts.color[0] > parts.color[36 * 3]);
  const defaults = new GeometryBuilder();
  quayWall(defaults, mulberry32(32), { width: 40, level: () => 2, stone: 0xb7ae98 });
  // bollards from -(20 - 10) to (20 - 10) every 9: three
  assert.equal(defaults.parts(false).position.length / 3, 36 + 3 * 72);
});

const extent = (parts, from, count, c) => {
  const values = Array.from({ length: count }, (_, v) => parts.position[(from + v) * 3 + c]);
  return [Math.min(...values), Math.max(...values)];
};

test('createMineProps frames a drift and builds its timbering, track, tub, head-frame and a watch-tower', () => {
  const shapes = createUnitShapes();
  const mine = createMineProps({ shapes });
  const drift = mine.frame({ x: 10, y: 2, z: -3, ahead: [0, 1] });
  assert.deepEqual(drift.at(0, 0, 0), [10, 2, -3]);
  assert.deepEqual(drift.at(2, 1, 0.5), [10.5, 3, -1]); // u out of the mouth along +z, w across along +x
  assert.equal(drift.yaw, 0);
  const turned = mine.frame({ x: 0, y: 0, z: 0, ahead: [1, 0], yaw: 0.4 });
  assert.equal(turned.yaw, 0.4, "a yaw given is the frame's own");
  assert.deepEqual(turned.at(1, 0, 0), [1, 0, 0]);

  const wd = new GeometryBuilder();
  const gb = new GeometryBuilder();
  const rng = mulberry32(41);
  mine.propTimbering(wd, drift, rng, { half: 3 });
  // five sets of two legs, a cap and two boards: twenty-five boxes of 36 vertices
  assert.equal(wd.count / 3, 25 * 36);
  let parts = wd.parts(false);
  // the first leg: 0.4 m inside the mouth, 0.9 m in from the wall (2.1 m from the middle), standing on the floor
  const legX = extent(parts, 0, 36, 0),
    legY = extent(parts, 0, 36, 1),
    legZ = extent(parts, 0, 36, 2);
  // the leg leans 0.05 radians, so its extent runs a little past its section
  assert.ok(Math.abs((legX[0] + legX[1]) / 2 - (10 - 2.1)) < 0.13 && legX[1] - legX[0] < 0.6, 'the leg stands in from the wall');
  assert.ok(Math.abs(legY[0] - 2) < 0.02 && Math.abs(legY[1] - (2 + 4.1)) < 0.02, 'from the floor to its height');
  assert.ok(Math.abs(legZ[0] - (-3.4 - 0.18)) < 1e-6, 'inside the mouth');
  const cap = extent(parts, 72, 36, 0);
  assert.ok(Math.abs(cap[0] - (10 - 2.5)) < 0.02 && Math.abs(cap[1] - (10 + 2.5)) < 0.02, 'the cap spans the drift short of its walls');

  mine.propTrack(gb, wd, drift, rng, { run: 12, lift: () => 0 });
  // sleepers from 8 m inside to 12 m out, every 1.1 m: nineteen; straps every 4.4 m: five pairs
  assert.equal(wd.count / 3, 25 * 36 + 19 * 36);
  assert.equal(gb.count / 3, 10 * 36);
  parts = wd.parts(false);
  const sleeperX = extent(parts, 25 * 36, 36, 0),
    sleeperZ = extent(parts, 25 * 36, 36, 2);
  assert.ok(sleeperX[1] - sleeperX[0] > sleeperZ[1] - sleeperZ[0], 'a sleeper lies across the track, under both straps');
  assert.ok(sleeperX[0] < 9.5 && sleeperX[1] > 10.5, 'and spans them');
  const turnedWd = new GeometryBuilder();
  mine.propTrack(new GeometryBuilder(), turnedWd, drift, rng, { run: 3, lift: () => 0, turn: Math.PI / 2 });
  const turnedParts = turnedWd.parts(false);
  assert.ok(
    extent(turnedParts, 0, 36, 0)[1] - extent(turnedParts, 0, 36, 0)[0] < 0.3,
    'a sleeper turned a quarter round lies along the track',
  );
  const iron = gb.parts(false);
  const strap = extent(iron, 0, 36, 2);
  assert.ok(
    Math.abs(strap[1] - strap[0] - (MINE_PROPS_DEFAULTS.track.railLength + MINE_PROPS_DEFAULTS.track.railOver)) < 1e-6,
    'a strap runs along the track',
  );
  const lifted = new GeometryBuilder();
  mine.propTrack(new GeometryBuilder(), lifted, drift, rng, { run: 3, lift: u => 0.5 * u });
  assert.ok(extent(lifted.parts(false), 0, 36, 1)[0] > 2 - 8 * 0.5, 'the sleepers follow the ground');

  const tub = new GeometryBuilder();
  const load = [];
  mine.propOreTub(tub, mine.frame({ x: 0, y: 0, z: 0, ahead: [1, 0] }), mulberry32(42), {
    heap: (x, y, z, size) => load.push([x, y, z, size]),
  });
  assert.equal(load.length, 15, 'a heap of five by three lumps');
  assert.ok(load.every(([x, y, z, size]) => Math.abs(x) < 0.8 && y > 0.8 && y < 1.1 && Math.abs(z) < 0.4 && size >= 0.17 && size <= 0.26));
  const tubParts = tub.parts(false);
  assert.ok(tubParts.position.length / 3 > 4 * 72, 'four wheels among its planks');

  const frameWd = new GeometryBuilder();
  const frameGb = new GeometryBuilder();
  mine.propHeadFrame(frameGb, frameWd, drift, mulberry32(43));
  const frameParts = frameWd.parts(false);
  const frameTop = Math.max(...Array.from({ length: frameParts.position.length / 3 }, (_, i) => frameParts.position[i * 3 + 1]));
  assert.ok(Math.abs(frameTop - (2 + 9.2 + 0.2)) < 0.05, "the legs meet over the crown beam, a stick's radius round its head");
  const drumVertices = shapes.cyl16.index.count;
  const drum = extent(frameParts, frameWd.count / 3 - drumVertices, drumVertices, 0);
  assert.ok(Math.abs(drum[0] - 13.6) < 1e-6 && Math.abs(drum[1] - 15.4) < 1e-6, 'the drum spans the two windlass trestles');
  assert.ok(frameGb.count / 3 > 72, 'the wheel and its spokes in iron');
  const frameIron = frameGb.parts(false).position;
  const wheelTop = Math.max(...Array.from({ length: frameIron.length / 3 }, (_, i) => frameIron[i * 3 + 1]));
  assert.ok(
    Math.abs(
      wheelTop -
        (2 +
          MINE_PROPS_DEFAULTS.headFrame.wheel[1] +
          MINE_PROPS_DEFAULTS.headFrame.wheelSize[0] +
          MINE_PROPS_DEFAULTS.headFrame.wheelSize[1]),
    ) < 0.03,
    'the wheel hangs under the crown, its ring drawn in facets',
  );

  const tower = new GeometryBuilder();
  mine.propWatchTower(tower, { x: 0, y: 0, z: 0 }, mulberry32(44));
  const tp = tower.parts(false).position;
  const lows = Array.from({ length: tp.length / 3 }, (_, i) => tp[i * 3 + 1]);
  // the roof: a plank 2.3 m over the platform, tilted, so its high edge stands a little past that
  const roofTop = Math.max(...lows),
    roofBase = MINE_PROPS_DEFAULTS.tower.height + MINE_PROPS_DEFAULTS.tower.head[1];
  assert.ok(roofTop > roofBase + 0.1 && roofTop < roofBase + 0.4, 'the roof over the platform');
  assert.ok(Math.min(...lows) < -0.3 && Math.min(...lows) > -0.32, 'the legs buried 0.3 m, their feet rims a hair lower');
  const tall = new GeometryBuilder();
  mine.propWatchTower(tall, { x: 0, y: 0, z: 0 }, mulberry32(44), { height: 12 });
  const tallY = tall.parts(false).position;
  assert.ok(Math.max(...Array.from({ length: tallY.length / 3 }, (_, i) => tallY[i * 3 + 1])) > 14, 'a taller tower stands taller');
});
