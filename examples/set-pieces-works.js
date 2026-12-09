/**
 * The works zone of the set-pieces example (`examples/set-pieces.js`): a quarry mound with two tiered faces round a bowl and a
 * timbered cut in its north-east face, with a rail track, loaded tubs, ore tips, a head-frame and a watch-tower on the bench.
 * Ploughs stand on the open floor. Further out are glowing ground cracks, a calm dome over a stone circle, a hanging chain and
 * a quay wall along a pool, a burned pier out from it and fallen beams on its apron. Everything stands beyond the other zones,
 * around {@link WORKS}.
 */

import * as THREE from 'three';
import {
  ContactShadows,
  GeometryBuilder,
  buildPlough,
  buildQuarryBenches,
  buildQuarryDrift,
  createCalmDome,
  createGroundCracks,
  createHarbourKit,
  createHangingChain,
  createMineProps,
  createQuarryDriftRoof,
  createQuarryOre,
  createSimpleWater,
  mulberry32,
} from 'roamwright';
import { burnedPier, quayDebris } from 'roamwright/geometry/burned-quay.js';
import { createHeightfieldMesh } from 'roamwright/geometry/heightfield.js';
import { Copies } from 'roamwright/geometry/instances.js';
import { C, TRS } from 'roamwright/geometry/primitives.js';

/** The quarry bowl's middle, in metres: the works stand within about eighty metres of it. */
export const WORKS = { x: 170, z: 110 };

const LIME = [0xd9d1b9, 0xcfc6ab, 0xe2dcc8, 0xc6bca0]; // the limestone, bed by bed
const BENCH = 0xcdc5ae; // the dust on a bench's top
const FLOOR_SAND = 0xc2a882; // warm canyon floor colour the mound's outer talus blends into
const BOWL = { lower: 28, upper: 40, bench: 6, plateau: 57, reach: 69 }; // metres from the bowl's centre, with 6 m rises
const CUT = { angle: -1.33, half: 3.9, radius: 27.3, depth: 11 }; // bearing from +x, half width, mouth radius and depth in metres
const cutX = Math.cos(CUT.angle);
const cutZ = Math.sin(CUT.angle);
const MOUND_SEGMENTS = 224;
const QUAY = { x: 10, z: 64, width: 68 }; // the quay wall, from the bowl's middle: its middle and its width in metres
const smooth = t => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

// Sample the ground the quarry is cut from. Its own fine mesh supplies the floor of the drift and the lips of the benches.
function quarryMoundHeight(x, z, groundAt, base, fbm) {
  const r = Math.hypot(x, z);
  const roll = 0.18 * (fbm(x * 0.15, z * 0.15, 2, 7) - 0.5);
  const surrounding = groundAt(WORKS.x + x, WORKS.z + z) - 0.35;
  const top = base + BOWL.bench * 2;
  let height;
  if (r < BOWL.lower) height = base;
  else if (r < BOWL.upper) height = base + BOWL.bench * smooth((r - BOWL.lower) / 2);
  else if (r < BOWL.plateau) height = base + BOWL.bench * (1 + smooth((r - BOWL.upper) / 2));
  else height = top + (surrounding - top) * smooth((r - BOWL.plateau) / (BOWL.reach - BOWL.plateau));
  const along = x * cutX + z * cutZ;
  const across = Math.abs(x * cutZ - z * cutX);
  const trench = (1 - smooth((across - CUT.half - 0.55) / 0.6)) * (1 - smooth((along - CUT.radius - CUT.depth + 1) / 1.5));
  // The fine ground stays below the dark lining even at the crest of its surface noise.
  if (along > BOWL.lower - 2) height += (base - 0.12 - height) * trench;
  return height + roll;
}

/**
 * Drop the coarse world floor below the quarry's fine ground mesh.
 * @param {number} x World X in metres.
 * @param {number} z World Z in metres.
 * @param {number} ground The surrounding ground elevation in metres.
 * @returns {number} An underlay that emerges only at the edge of the quarry's mesh.
 */
export function quarryUnderlay(x, z, ground) {
  const distance = Math.hypot(x - WORKS.x, z - WORKS.z);
  return ground - 1.1 * (1 - smooth((distance - BOWL.plateau) / (BOWL.reach - BOWL.plateau - 2)));
}

/**
 * Lower the ground into a basin beyond the quay wall, so the pool lies below the coping. Returns the ground's height at `x, z`.
 *
 * @param {number} x - World X in metres.
 * @param {number} z - World Z in metres.
 * @param {number} ground - The ground's height there before the basin, in metres.
 */
export function quayBasinHeight(x, z, ground) {
  const beyond = z - (WORKS.z + QUAY.z + 2.5),
    within = Math.abs(x - (WORKS.x + QUAY.x)) < QUAY.width / 2 + 26;
  return within && beyond > 0 ? ground - 3.4 * smooth(beyond / 3) : ground;
}

/**
 * Build the works zone.
 *
 * @param {object} parts
 * @param {THREE.Object3D} parts.worldGroup - The world everything is added to.
 * @param {(x: number, z: number) => number} parts.groundAt - The ground's height round the works, in metres.
 * @param {object} parts.shapes - The example's unit shapes.
 * @param {object} parts.noise - The example's noise (`fbm`).
 * @param {object} parts.hash - The example's coordinate hash.
 * @param {number} parts.seed - The example's seed.
 * @param {{ rock: THREE.Material, wood: THREE.Material, stone: THREE.Material }} parts.materials - The example's vertex-coloured materials.
 * @returns {Promise<{ views: object, floorAt: (x: number, z: number) => number, update: (t: number) => void }>} The zone's named viewpoints, the
 *   height a camera must keep clear of over the mound, and the zone's frame update.
 */
export async function buildWorks({ worldGroup, groundAt, shapes, noise, hash, seed, materials }) {
  const X = WORKS.x,
    Z = WORKS.z,
    base = groundAt(X, Z) - 0.5, // the bowl's floor is above the underlay
    rng = mulberry32(seed * 31 + 5);
  const views = {};
  const updateWater = [];

  const ground = (x, z) => quarryMoundHeight(x, z, groundAt, base, noise.fbm);
  const floorTone = new THREE.Color(FLOOR_SAND);
  const mound = createHeightfieldMesh({
    size: 2 * BOWL.reach + 8,
    segs: MOUND_SEGMENTS,
    heightAt: ground,
    colorAt: (x, _y, z, up, out) => {
      const n = noise.fbm(x * 0.2, z * 0.2, 2, 11);
      const r = Math.hypot(x, z);
      const skirt = smooth((r - BOWL.plateau) / (BOWL.reach - BOWL.plateau));
      if (up > 0.75) {
        const grain = noise.fbm(x * 0.8, z * 0.8, 2, 13);
        out.setHex(BENCH).multiplyScalar(0.78 + 0.22 * n + 0.12 * grain);
      } else out.setHex(LIME[Math.floor(n * LIME.length) % LIME.length]).multiplyScalar(0.85 + 0.2 * n);
      out.lerp(floorTone, skirt * 0.92);
    },
    roughness: 0.92,
  });
  mound.position.set(X, 0, Z);
  worldGroup.add(mound);

  const portal = {
    x: cutX * CUT.radius,
    z: cutZ * CUT.radius,
    dx: cutX,
    dz: cutZ,
    floor: base,
    half: CUT.half,
    roof: createQuarryDriftRoof({ half: CUT.half - 0.15, height: 4.65, round: 6, ragged: 0.09, seed: seed + 11, noise: noise.fbm }),
  };
  const face = new GeometryBuilder();
  face.ox = X;
  face.oz = Z;
  const looseRock = Object.assign(new Copies(shapes.rock), { ox: X, oz: Z });
  await buildQuarryBenches(
    {
      cx: 0,
      cz: 0,
      rx: 46,
      rz: 46,
      floor: base,
      bench: BOWL.bench,
      benches: 2,
      points: 192,
      rockCount: 52,
      faceOutset: 2.7,
      cuts: [portal],
      ground,
      dust: () => C(BENCH),
      bed: 2.1,
      tones: LIME,
      capTone: BENCH,
      seed: seed + 7,
      noise: noise.fbm,
      hash,
      rock: shapes.rock,
    },
    face,
    looseRock,
    rng,
    () => Promise.resolve(),
  );
  buildQuarryDrift(face, portal, {
    ground,
    spacing: (2 * BOWL.reach + 8) / MOUND_SEGMENTS,
    tone: 0x827365,
    lip: 0.9,
    depth: CUT.depth,
    sill: [0.015, 0.045],
  });

  // The upper cap runs down through a skirt of broken stone to the surrounding plain.
  for (let k = 0; k < 160; k++) {
    const angle = rng() * Math.PI * 2;
    const radius = BOWL.plateau + rng() * rng() * (BOWL.reach - BOWL.plateau);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    const size = 0.35 + rng() * rng() * 1.4;
    looseRock.add(
      shapes.rock,
      C(LIME[(rng() * LIME.length) | 0], 0.1, rng),
      TRS(x, ground(x, z) - size * 0.24, z, size * 1.4, size * 0.8, size, rng() * 6),
    );
  }
  // ── The cut: timbering, a track out to the tips, ore tubs, a head-frame and its windlass, and a watch-tower on the bench ──
  const wood = new GeometryBuilder();
  const iron = new GeometryBuilder();
  const shade = new ContactShadows({ capacity: 8, opacity: 0.38 });
  const { oreChip, oreTip } = createQuarryOre();
  const oreRandom = mulberry32(seed + 37);
  const mine = createMineProps({ shapes });
  const out = [-portal.dx, -portal.dz];
  const cut = mine.frame({ x: X + portal.x, y: base, z: Z + portal.z, ahead: out });
  const lift = u => {
    const [x, , z] = cut.at(u, 0, 0);
    return Math.max(ground(x - X, z - Z), base) - base;
  };
  mine.propTimbering(wood, cut, rng, { half: CUT.half, sets: 4 });
  const RUN = 24;
  mine.propTrack(iron, wood, cut, rng, { run: RUN, lift });
  for (let k = 0; k < 3; k++) {
    const u = RUN - 3 - k * 2.6,
      [tx, , tz] = cut.at(u, 0, 0);
    mine.propOreTub(wood, mine.frame({ x: tx, y: base + lift(u) + 0.16, z: tz, ahead: out, yaw: cut.yaw }), oreRandom, {
      heap: (x, y, z, size, random) => oreChip(face, x - X, y, z - Z, size, random),
    });
    shade.add(tx, ground(tx - X, tz - Z), tz, 1.6);
  }
  mine.propHeadFrame(iron, wood, cut, rng);
  const towerAngle = CUT.angle + 0.48;
  const towerX = Math.cos(towerAngle) * 37;
  const towerZ = Math.sin(towerAngle) * 37;
  mine.propWatchTower(wood, { x: X + towerX, y: ground(towerX, towerZ), z: Z + towerZ }, rng);
  wood.mesh(materials.wood, worldGroup);
  iron.mesh(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.6 }), worldGroup);
  // Keep the pale spoil apart from the ore waiting at the end of the track.
  const [oreX, , oreZ] = cut.at(RUN + 4, 0, -3.2);
  const [spoilX, , spoilZ] = cut.at(RUN + 7, 0, 3.4);
  oreTip(face, ground, oreX - X, oreZ - Z, 2.4, oreRandom);
  oreTip(face, ground, spoilX - X, spoilZ - Z, 2.9, oreRandom, true);
  shade.add(oreX, ground(oreX - X, oreZ - Z), oreZ, 2.8);
  shade.add(spoilX, ground(spoilX - X, spoilZ - Z), spoilZ, 3.4);
  face.mesh(materials.rock, worldGroup);
  looseRock.mesh(new THREE.MeshStandardMaterial({ roughness: 0.92 }), worldGroup);

  // Park the ploughs with their shares seated and lay the yoke on the ground.
  const ploughs = { x: -11, z: 7 };
  const restingYoke = { ahead: 2.55, height: 0.07 };
  for (const { x, z, yaw, yoke } of [
    { x: ploughs.x - 1.3, z: ploughs.z + 0.5, yaw: -0.4 },
    { x: ploughs.x + 1.3, z: ploughs.z, yaw: -0.85, yoke: restingYoke },
  ]) {
    const gear = new GeometryBuilder();
    buildPlough(gear, { yoke });
    const mesh = gear.mesh(materials.wood, worldGroup);
    mesh.position.set(X + x, ground(x, z), Z + z);
    mesh.rotation.y = yaw;
    shade.add(X + x, mesh.position.y, Z + z, 1.1);
    if (yoke) {
      const yokeX = x + Math.sin(yaw) * yoke.ahead,
        yokeZ = z + Math.cos(yaw) * yoke.ahead;
      shade.add(X + yokeX, ground(yokeX, yokeZ), Z + yokeZ, 1.2);
    }
  }
  shade.end();
  worldGroup.add(shade.mesh);

  // ── Ground cracks running out of a spring: they split outward, glow, and cool, then the ground splits again ──
  const spring = { x: X - 64, z: Z + 30 };
  const cracks = createGroundCracks({ parent: worldGroup, centre: spring, ground: groundAt, random: mulberry32(seed + 23) });
  cracks.mesh.visible = true;

  // ── A calm dome over a circle of stones ──
  const circle = { x: X - 54, z: Z + 44 };
  const stones = new GeometryBuilder();
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2 + 0.3,
      sx = circle.x + Math.cos(a) * 4.6,
      sz = circle.z + Math.sin(a) * 3.8,
      size = 0.5 + rng() * 0.5;
    stones.add(shapes.rock, C(LIME[k % 4], 0.1, rng), TRS(sx, groundAt(sx, sz) - size * 0.2, sz, size * 1.4, size * 0.8, size, rng() * 6));
  }
  stones.mesh(materials.rock, worldGroup);
  const dome = createCalmDome({
    parent: worldGroup,
    radius: 6.5,
    at: { x: circle.x, y: groundAt(circle.x, circle.z) - 0.3, z: circle.z },
  });
  dome.visible = true;

  // ── A chain hanging between four posts ──
  const posts = new GeometryBuilder();
  const chain = createHangingChain({ parent: worldGroup, spans: 3 });
  chain.begin();
  let last = null;
  for (let k = 0; k < 4; k++) {
    const px = X - 74 + Math.sin(k * 1.7) * 0.6,
      pz = Z + 40 + k * 2.8,
      py = groundAt(px, pz),
      top = py + 2.2;
    posts.add(shapes.cyl6, C(0x5a4632, 0.14, rng), TRS(px, py - 0.3, pz, 0.24, top - py + 0.3, 0.24));
    posts.add(shapes.cyl16, C(0x2a2826), TRS(px, top - 0.12, pz, 0.3, 0.06, 0.3));
    if (last) {
      chain.from.set(...last);
      chain.to.set(px, top - 0.1, pz);
      chain.addSpan();
    }
    last = [px, top - 0.1, pz];
  }
  chain.finish();
  posts.mesh(materials.wood, worldGroup);

  // ── The quay wall along a pool ──
  const quay = new GeometryBuilder();
  quay.ox = X + QUAY.x;
  quay.oz = Z + QUAY.z;
  const quayLevel = groundAt(X + QUAY.x, Z + QUAY.z);
  createHarbourKit({ shapes }).quayWall(quay, rng, {
    width: QUAY.width,
    level: () => quayLevel,
    out: 2,
    foot: quayLevel - 3.2,
    stone: 0xb7ae98,
    bollards: { half: QUAY.width / 2 - 6, at: 3.5 },
  });
  // the mason's joints on the wall's face: a weathered mortar course and vertical joints every few metres
  const joint = C(0x8e8676, 0.06, rng);
  for (let x = -QUAY.width / 2 + 1.5; x < QUAY.width / 2; x += 3.2) quay.box(x, quayLevel - 2.6, 4.11, 0.06, 2.6, 0.02, joint);
  quay.box(0, quayLevel - 1.3, 4.11, QUAY.width, 0.06, 0.02, joint);
  quay.mesh(materials.stone, worldGroup);
  // a pier the fire took, out from the wall's face, and fallen beams with their char over the apron behind it
  const burned = { wood: new GeometryBuilder(), stone: new GeometryBuilder() };
  burned.wood.M = burned.stone.M = TRS(X + QUAY.x, 0, Z + QUAY.z + 4.1, 1, 1, 1, 0).clone();
  burnedPier(burned, rng, shapes, 20, 26, { sea: quayLevel - 1.4, top: quayLevel, width: 5, pileStep: 3 });
  quayDebris(burned, rng, shapes, { u0: -QUAY.width / 2, u1: QUAY.width / 2, apron: 16, quay: quayLevel, count: 7 });
  burned.wood.mesh(materials.wood, worldGroup);
  burned.stone.mesh(materials.stone, worldGroup);
  // the pool runs out to the haze, so no far shore shows
  const pool = createSimpleWater({ width: QUAY.width + 64, depth: 220, segs: 44, level: quayLevel - 1.4, depthAt: () => 2 });
  pool.mesh.position.set(X + QUAY.x, 0, Z + QUAY.z + 2 + 110 + 1);
  worldGroup.add(pool.mesh);
  updateWater.push(pool.update);

  const mouth = cut.at(0, 0, 0);
  views.pit = { eye: [X - 48, base + 25, Z + 37], target: [X + 4, base + 2.6, Z - 9] };
  views.quarry = { eye: [X - 17, base + 7.5, Z + 5], target: [mouth[0] + 1, base + 6, mouth[2] + 5] };
  views.mine = { eye: [mouth[0] - 8, base + 3.8, mouth[2] + 17.5], target: [mouth[0], base + 4.1, mouth[2] + 3] };
  views.ore = { eye: cut.at(RUN + 28, 6, 0.8), target: cut.at(RUN + 2, 0.6, 0) };
  views.ploughs = {
    eye: [X + ploughs.x - 2.5, base + 2.7, Z + ploughs.z + 8.2],
    target: [X + ploughs.x, base + 0.52, Z + ploughs.z],
  };
  views.cracks = { eye: [X - 94, base + 10.8, Z + 71], target: [X - 60, base + 1.4, Z + 40] };
  views.quay = { eye: [X - 16, base + 3.2, Z + 64 + 22], target: [X + 14, base + 0.5, Z + 64 + 2] }; // from the water, looking east along the quay wall

  const LOOP = 10; // seconds: the ground splits, the cracks run, glow for four seconds and cool, then it splits again
  return {
    views,
    floorAt: (x, z) => ground(x - X, z - Z),
    update(t) {
      const since = t % LOOP;
      cracks.front.value = Math.min(since * 9, 60);
      cracks.heat.value = 1 - smooth((since - 4) / 4);
      for (const tick of updateWater) tick(t);
    },
  };
}
