/**
 * What feet and blows leave on the ground: prints, scorched and bloodied earth, thrown stones, all faded after a while.
 *
 * ```js
 * const marks = createGroundMarks({
 *   parent: scene,
 *   ground: () => 0,
 *   groundColor: () => [0.3, 0.26, 0.2],
 *   noise: createNoise(7).tfbm,
 * });
 * marks.build();
 * marks.addMark('fire', 0, 0, 0, 2);
 * ```
 *
 * @level part
 * @need footprints, scorched and bloodied earth
 * @module
 */

import * as THREE from 'three';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';
import { TRS } from '../../geometry/builder/primitives.js';
import { pixelTexture } from '../gpu/textures.js';

/**
 * The marks a blow or a burst may leave on the ground, by kind: the decal's linear colour, how far it spreads for the burst's
 * size, `decal: false` for one that leaves no stain, `rubble: true` for one that throws stones about, and `onlyBurning: true`
 * for one laid only when the caller says the blow burns (a kind that mostly comes and goes, such as darkness, and scorches the
 * ground only now and then). A world passes its own table to `createGroundMarks`.
 */
export const GROUND_MARKS = {
  scorch: { color: [0.012, 0.01, 0.009], spread: 1.5, rubble: true },
  blood: { color: [0.16, 0.012, 0.01], spread: 0.55 },
  frost: { color: [0.62, 0.7, 0.76], spread: 1.3 },
  earth: { color: [0.05, 0.04, 0.03], spread: 1.4, decal: false, rubble: true },
};

const _cc = new THREE.Color(),
  _m4 = new THREE.Matrix4(),
  _ps = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _qb = new THREE.Quaternion(),
  _yAxis = new THREE.Vector3(0, 1, 0),
  _sc = new THREE.Vector3(),
  _v = new THREE.Vector3(),
  _soil = [0, 0, 0];

const HIDDEN_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);

function createPrintPool(slots) {
  const total = slots + 1;
  return {
    mesh: null,
    cursor: 1,
    used: 1,
    active: 0,
    age: new Float32Array(total).fill(-1),
    px: new Float32Array(total),
    py: new Float32Array(total),
    pz: new Float32Array(total),
    qx: new Float32Array(total),
    qy: new Float32Array(total),
    qz: new Float32Array(total),
    qw: new Float32Array(total),
    sx: new Float32Array(total),
    sz: new Float32Array(total),
  };
}

/**
 * Marks left on the ground: soft-edged stains where a burst landed (scorch, blood, frost), stones thrown about it, and boot and
 * hoof prints pressed into soft ground that fade after a while. Each is one instanced mesh made once, with a hidden first
 * instance so that its programs are compiled with the rest at start-up and nothing compiles when the first mark appears. Marks
 * lie on the slope of the ground under them; prints take the ground's own colour, darkened.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Where the meshes are added.
 * @param {(x: number, z: number) => number} options.ground The ground's height at (x, z), metres. Read at each mark, so it may
 *   follow whichever ground the viewer is on.
 * @param {(x: number, z: number, out: number[]) => void} options.groundColor Writes the ground's linear colour at (x, z).
 * @param {(u: number, v: number, octaves: number, period: number, seed: number) => number} options.noise Tiling fractal noise
 *   in 0 to 1 (`createNoise(seed).tfbm`), for the ragged edges of the marks' textures.
 * @param {{ geometry: THREE.BufferGeometry, material: THREE.Material }} [options.rubble] A stone and its material (one that
 *   takes an instance's colour); without it no stones are thrown.
 * @param {Record<string, { color: number[], spread: number, decal?: boolean, rubble?: boolean, onlyBurning?: boolean }>}
 *   [options.kinds=GROUND_MARKS]
 * @param {number} [options.marks=64] Stains kept at most; further ones are not laid until `clear()`.
 * @param {number} [options.stones=200] Stones kept at most.
 * @param {number} [options.printSlots=96] Prints of each kind kept; the oldest is overwritten.
 * @param {number} [options.printLife=12] Seconds a print stays.
 * @param {number} [options.printFade=2.6] Seconds over which an old print shrinks away.
 * @param {number} [options.layer=0] The layer the meshes are drawn in.
 * @param {number} [options.renderOrder=3] Their place in the frame, over the ground.
 * @param {() => number} [options.random=Math.random]
 */
export function createGroundMarks({
  parent,
  ground,
  groundColor,
  noise,
  rubble = null,
  kinds = GROUND_MARKS,
  marks = 64,
  stones = 200,
  printSlots = 96,
  printLife = 12,
  printFade = 2.6,
  layer = 0,
  renderOrder = 3,
  random = Math.random,
}) {
  const rnd = random;
  // slot 0 of each mesh is the hidden one
  const scars = {
    mesh: null,
    rubble: null,
    n: 1,
    rn: 1,
    cap: marks + 1,
    rcap: stones + 1,
    boots: createPrintPool(printSlots),
    hooves: createPrintPool(printSlots),
  };

  function makePrintMesh(tex, cap) {
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -4,
      }),
      cap,
    );
    mesh.setMatrixAt(0, HIDDEN_MATRIX);
    mesh.setColorAt(0, _cc.setRGB(0, 0, 0));
    mesh.count = 1;
    mesh.frustumCulled = false;
    mesh.renderOrder = renderOrder;
    mesh.layers.set(layer);
    parent.add(mesh);
    return mesh;
  }

  /** Makes the meshes, before the scene's shaders are compiled. */
  // Builds ground decals, rubble, and temporary boot/hoof print pools.
  // Slot 0 stays at a zero-scale matrix with count >= 1 on every InstancedMesh so startup shader warming
  // compiles all colour and shadow-depth programs ahead of time with zero mid-scene stalls.
  function build() {
    const tex = pixelTexture(64, (u, v, out) => {
      const d = Math.hypot(u - 0.5, v - 0.5) * 2,
        n = noise(u, v, 4, 3, 91),
        a = sstep(1.0, 0.2, d + (n - 0.5) * 0.7);
      out[0] = out[1] = out[2] = 255;
      out[3] = 255 * a;
    });
    scars.mesh = makePrintMesh(tex, scars.cap);
    scars.mesh.geometry.dispose();
    scars.mesh.geometry = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);

    // Boot print: forefoot sole + narrowed waist arch + distinct heel block with soft sand/mud grain.
    const bootTex = pixelTexture(64, (u, v, out) => {
      const x = (u - 0.5) * 2,
        grain = (noise(u, v, 5, 3, 93) - 0.5) * 0.16,
        sole = sstep(1.0, 0.42, Math.hypot(x / 0.48, (v - 0.31) / 0.24) + grain),
        arch = sstep(1.0, 0.5, Math.hypot((x - 0.04) / 0.28, (v - 0.52) / 0.14) + grain) * 0.72,
        heel = sstep(1.0, 0.38, Math.hypot(x / 0.4, (v - 0.75) / 0.16) + grain),
        heelGap = 1 - 0.55 * sstep(0.08, 0.0, Math.abs(v - 0.6)),
        a = clamp(Math.max(sole, arch, heel) * heelGap * 0.78, 0, 1);
      out[0] = out[1] = out[2] = 255;
      out[3] = 255 * a;
    });
    scars.boots.mesh = makePrintMesh(bootTex, printSlots + 1);

    // Hoof print: U-shaped crescent wall open toward the rear + subtle central frog impression.
    const hoofTex = pixelTexture(64, (u, v, out) => {
      const x = (u - 0.5) * 2,
        y = (v - 0.48) * 2,
        r = Math.hypot(x / 0.72, y / 0.76),
        grain = (noise(u, v, 5, 3, 95) - 0.5) * 0.14,
        ring = sstep(1.02, 0.76, r + grain) * sstep(0.36, 0.58, r),
        rearCleft = 1 - sstep(0.18, 0.48, y) * sstep(0.42, 0.12, Math.abs(x)),
        frog = sstep(0.34, 0.08, Math.hypot(x / 0.5, (y - 0.12) / 0.65)) * 0.55,
        a = clamp(Math.max(ring * rearCleft, frog) * 0.84, 0, 1);
      out[0] = out[1] = out[2] = 255;
      out[3] = 255 * a;
    });
    scars.hooves.mesh = makePrintMesh(hoofTex, printSlots + 1);

    if (!rubble) return;
    const rubbleMesh = (scars.rubble = new THREE.InstancedMesh(rubble.geometry, rubble.material, scars.rcap));
    rubbleMesh.setMatrixAt(0, HIDDEN_MATRIX);
    rubbleMesh.setColorAt(0, _cc.setRGB(0.2, 0.19, 0.17));
    rubbleMesh.count = 1;
    rubbleMesh.frustumCulled = false;
    rubbleMesh.castShadow = rubbleMesh.receiveShadow = true;
    rubbleMesh.layers.set(layer);
    parent.add(rubbleMesh);
  }

  function resetPrintPool(pool) {
    if (!pool.mesh) return;
    for (let i = 1; i < pool.used; i++) {
      pool.age[i] = -1;
      pool.mesh.setMatrixAt(i, HIDDEN_MATRIX);
    }
    pool.cursor = 1;
    pool.used = 1;
    pool.active = 0;
    pool.mesh.count = 1;
    pool.mesh.instanceMatrix.needsUpdate = true;
  }

  function clear() {
    scars.n = scars.rn = 1;
    if (scars.mesh) scars.mesh.count = 1;
    if (scars.rubble) scars.rubble.count = 1;
    resetPrintPool(scars.boots);
    resetPrintPool(scars.hooves);
  }

  /** Stamps a boot (`'boot'`) or hoof (`'hoof'`) print at (x, y, z), turned to `yaw`; nothing if that is not near the ground. */
  function addPrint(kind, x, y, z, yaw, scale = 1, wet = false) {
    const pool = kind === 'hoof' ? scars.hooves : scars.boots;
    if (!pool.mesh) return;
    const groundY = ground(x, z);
    if (Math.abs(y - groundY) > 0.65) return;

    const e = 0.25,
      nx = (ground(x - e, z) - ground(x + e, z)) / (2 * e),
      nz = (ground(x, z - e) - ground(x, z + e)) / (2 * e);
    _q.setFromUnitVectors(_yAxis, _v.set(clamp(nx, -1, 1), 1, clamp(nz, -1, 1)).normalize());
    _q.multiply(_qb.setFromAxisAngle(_yAxis, yaw));

    const width = (kind === 'hoof' ? 0.22 : 0.17) * scale,
      length = (kind === 'hoof' ? 0.25 : 0.31) * scale,
      slot = pool.cursor;
    pool.cursor = slot >= printSlots ? 1 : slot + 1;
    if (pool.age[slot] < 0) pool.active++;
    if (slot + 1 > pool.used) pool.used = slot + 1;

    pool.age[slot] = 0;
    pool.px[slot] = x;
    pool.py[slot] = groundY + 0.025;
    pool.pz[slot] = z;
    pool.qx[slot] = _q.x;
    pool.qy[slot] = _q.y;
    pool.qz[slot] = _q.z;
    pool.qw[slot] = _q.w;
    pool.sx[slot] = width;
    pool.sz[slot] = length;

    groundColor(x, z, _soil);
    const shade = wet ? 0.24 : 0.42;
    pool.mesh.setMatrixAt(slot, _m4.compose(_ps.set(x, groundY + 0.025, z), _q, _sc.set(width, 1, length)));
    pool.mesh.setColorAt(slot, _cc.setRGB(_soil[0] * shade, _soil[1] * shade, _soil[2] * shade));
    pool.mesh.count = pool.used;
    pool.mesh.instanceMatrix.needsUpdate = true;
    pool.mesh.instanceColor.needsUpdate = true;
  }

  function tickPrintPool(pool, dt) {
    if (!pool.mesh || pool.active <= 0) return;
    let dirty = false;
    const fadeStart = printLife - printFade;
    for (let i = 1; i < pool.used; i++) {
      const age = pool.age[i];
      if (age < 0) continue;
      const next = age + dt;
      if (next >= printLife) {
        pool.age[i] = -1;
        pool.active--;
        pool.mesh.setMatrixAt(i, HIDDEN_MATRIX);
        dirty = true;
        continue;
      }
      pool.age[i] = next;
      if (next > fadeStart) {
        const shrink = 1 - sstep(fadeStart, printLife, next);
        _ps.set(pool.px[i], pool.py[i], pool.pz[i]);
        _q.set(pool.qx[i], pool.qy[i], pool.qz[i], pool.qw[i]);
        _sc.set(pool.sx[i] * shrink, 1, pool.sz[i] * shrink);
        pool.mesh.setMatrixAt(i, _m4.compose(_ps, _q, _sc));
        dirty = true;
      }
    }
    if (dirty) pool.mesh.instanceMatrix.needsUpdate = true;
  }

  /** Each frame: softens and expires old prints, without allocating. */
  function update(dt) {
    tickPrintPool(scars.boots, dt);
    tickPrintPool(scars.hooves, dt);
  }

  /**
   * Leaves a mark of a kind where a blow or a burst of `size` metres landed, if that is near the ground. `burns` says the blow
   * burns: a kind marked `onlyBurning` is laid only then.
   */
  function addMark(kind, x, y, z, size, burns = false) {
    const mark = kinds[kind];
    if (!mark || !scars.mesh || (mark.onlyBurning && !burns)) return;
    const groundY = ground(x, z);
    if (y - groundY > 2.4 || y - groundY < -1.5) return;
    if (mark.decal !== false && scars.n < scars.cap) {
      const e = 0.4,
        nx = (ground(x - e, z) - ground(x + e, z)) / (2 * e),
        nz = (ground(x, z - e) - ground(x, z + e)) / (2 * e),
        radius = Math.max(0.45, size * mark.spread * (0.8 + rnd() * 0.5));
      _q.setFromUnitVectors(_yAxis, _v.set(clamp(nx, -1, 1), 1, clamp(nz, -1, 1)).normalize());
      _q.multiply(_qb.setFromAxisAngle(_yAxis, rnd() * TAU));
      scars.mesh.setMatrixAt(scars.n, _m4.compose(_ps.set(x, groundY + 0.05, z), _q, _sc.set(radius, 1, radius * (0.8 + rnd() * 0.4))));
      scars.mesh.setColorAt(scars.n, _cc.setRGB(mark.color[0], mark.color[1], mark.color[2]));
      scars.mesh.count = ++scars.n;
      scars.mesh.instanceMatrix.needsUpdate = true;
      scars.mesh.instanceColor.needsUpdate = true;
    }
    if (mark.rubble && scars.rubble && size >= 0.9) {
      for (let i = 0, n = 3 + ((rnd() * 4) | 0); i < n && scars.rn < scars.rcap; i++) {
        const a = rnd() * TAU,
          d = size * (0.5 + rnd() * 1.5),
          px = x + Math.cos(a) * d,
          pz = z + Math.sin(a) * d,
          sc = 0.1 + rnd() * 0.3,
          t = 0.5 + rnd() * 0.6;
        scars.rubble.setMatrixAt(scars.rn, TRS(px, ground(px, pz) + sc * 0.2, pz, sc * 1.3, sc * 0.8, sc, rnd() * TAU, rnd(), rnd()));
        scars.rubble.setColorAt(scars.rn, _cc.setRGB(0.24 * t, 0.22 * t, 0.2 * t));
        scars.rn++;
      }
      scars.rubble.count = scars.rn;
      scars.rubble.instanceMatrix.needsUpdate = true;
      scars.rubble.instanceColor.needsUpdate = true;
    }
  }

  return { build, clear, addMark, addPrint, update };
}
