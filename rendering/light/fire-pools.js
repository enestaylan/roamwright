/**
 * The light a fire throws on the ground round it, where the scene has no real light to spare for it.
 *
 * ```js
 * const pools = createFirePools({ parent: scene, flicker: () => 1 });
 * pools.build();
 * pools.lay([createFlameSources().sourceOf({ x: 2, y: 0.3, z: 3, size: 0.6 }, 'fire', 1.1)], groundAt); // each frame
 * ```
 *
 * @level place
 * @need the glow on the ground round a camp fire where no real light is to spare
 * @module
 */

import * as THREE from 'three';

const DROP = 0.14, // a flame's height over its pool, as a share of the pool's radius, for the falloff's shape
  LEAST_DROP = 0.6, // metres: the least height over its pool a flame's light is reckoned from
  HIGH = 1.3, // metres: a flame higher than this over the ground under it lays its pool where it is (a fire on a tower's top)
  SLOPE = 2, // metres either side of a fire at which the ground is read for its slope
  LIFT = 0.08, // metres a pool lies over the ground
  GROUND_SEEN = 0.06, // how bright the night's ground shows on screen when drawing direct without HDR, where a pool's light is added to it
  FALL = 64; // texels across the pool's falloff

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _n = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

// The falloff of a pool's light from its middle to its edge: light from a point over the ground (the share of what falls at
// its foot), eased to nothing at the pool's edge. In half floats: the faint edge is too dim for a byte.
function falloff() {
  const data = new Uint16Array(FALL * FALL * 4),
    one = THREE.DataUtils.toHalfFloat(1);
  for (let j = 0; j < FALL; j++)
    for (let i = 0; i < FALL; i++) {
      const u = ((i + 0.5) / FALL) * 2 - 1,
        v = ((j + 0.5) / FALL) * 2 - 1,
        r2 = u * u + v * v,
        w = r2 >= 1 ? 0 : (1 - r2) ** 2 / (1 + r2 / (DROP * DROP)) ** 1.5,
        k = (j * FALL + i) * 4;
      data[k] = data[k + 1] = data[k + 2] = THREE.DataUtils.toHalfFloat(w);
      data[k + 3] = one;
    }
  const t = new THREE.DataTexture(data, FALL, FALL, THREE.RGBAFormat, THREE.HalfFloatType);
  t.magFilter = t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * The pools of light that fires on the ground lay round them where no real light lights them: a disc on the ground under each,
 * which brightens what is drawn there by the fire's light as light falls on a surface (the ground's own colour times a little
 * more, never a glow laid over it). It is brightest at the fire and falls away as a lamp's light does, flickers with the fire,
 * and fades as a real light takes the fire over, so it hands over to the real thing unseen. One instanced mesh for all of them.
 *
 * The sources are the records `createLightBudget` keeps and hands back as its `pools` (x, y, z, `base`, r, g, b, `power`, `on`,
 * `share`, `pool`, `poolR`); this writes `poolY`, `nx`, `nz` and sets `pool` to 2 once a pool is placed.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Where the mesh is added.
 * @param {(source: object, t: number) => number} options.flicker A source's flicker at clock t (1 steady).
 * @param {number} [options.most=64] Pools drawn at most.
 * @param {number} [options.layer=0] The layer the mesh is drawn in.
 * @param {Record<string, string>} [options.defines] Shader defines for its material (a haze patch's switch, for one).
 * @returns {{ build: () => void, lay: (sources: object[], ground: (x: number, z: number) => number, count?: number) => void,
 *   shade: (sources: object[], lit: number, t: number, direct: boolean) => void }}
 */
export function createFirePools({ parent, flicker, most = 64, layer = 0, defines = null }) {
  let pools = null;

  /** Makes the mesh, at start-up, before any shader is compiled: one draw for all the pools in view. */
  function build() {
    const material = new THREE.MeshBasicMaterial({
      map: falloff(),
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      // Standard Three.js fog mixes zero falloff corners toward fogColor, painting bright squares on additive blends;
      // enable fog only when a caller opts into a FOG_FADES haze patch that attenuates toward zero.
      fog: Boolean(defines && 'FOG_FADES' in defines),
      // what is drawn there times (1 + the pool's light): the ground lit by the fire, in its own colour
      blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation,
      blendSrc: THREE.DstColorFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.ZeroFactor,
      blendDstAlpha: THREE.OneFactor,
    });
    if (defines) material.defines = { ...defines };
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material, most);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false; // its pools are chosen in view
    mesh.renderOrder = 2; // over the ground, under the flames and smoke
    mesh.layers.set(layer);
    parent.add(mesh);
    pools = mesh;
  }

  // Where a fire's pool lies, worked out once: on the ground under it, tilted with the ground, or where the fire itself is
  // when that stands well above the ground.
  function placePool(rec, ground) {
    const groundY = ground(rec.x, rec.z);
    if (!(rec.base - groundY < HIGH)) {
      rec.poolY = rec.base - 0.2;
      rec.nx = rec.nz = 0;
    } else {
      rec.poolY = groundY;
      rec.nx = (ground(rec.x - SLOPE, rec.z) - ground(rec.x + SLOPE, rec.z)) / (2 * SLOPE);
      rec.nz = (ground(rec.x, rec.z - SLOPE) - ground(rec.x, rec.z + SLOPE)) / (2 * SLOPE);
    }
    rec.pool = 2;
  }

  /** Lays the pools of the sources chosen this round (`recs`, nearest first) on the ground given. */
  function lay(recs, ground, count = recs.length) {
    const n = Math.min(count, recs.length, most);
    for (let j = 0; j < n; j++) {
      const rec = recs[j];
      if (rec.pool === 1) placePool(rec, ground);
      _q.setFromUnitVectors(UP, _n.set(rec.nx, 1, rec.nz).normalize());
      pools.setMatrixAt(j, _m.compose(_p.set(rec.x, rec.poolY + LIFT, rec.z), _q, _s.set(rec.poolR, 1, rec.poolR)));
    }
    pools.count = n;
    pools.instanceMatrix.needsUpdate = true;
  }

  // Where the picture is drawn straight to the screen without HDR, whose colours stop at white, the ground could be brightened at most
  // twice over: there the pools' light is added instead, as much as the night's ground shows on the screen, times the light.
  function drawDirect(direct) {
    const m = pools.material,
      want = direct ? THREE.OneFactor : THREE.DstColorFactor;
    if (m.blendSrc !== want) m.blendSrc = want;
  }
  // Each frame: how bright each pool is, flickering with its fire, and fading as its real light comes up. `lit`: one over the
  // light that falls on open ground from the sky and the moon, at night (0 by day): a pool brightens the ground by the share
  // its fire adds to that. `direct`: drawn straight to the screen.
  function shade(recs, lit, t, direct) {
    pools.visible = lit > 0 && pools.count > 0;
    if (!pools.visible) return;
    drawDirect(direct);
    const n = pools.count,
      colours = pools.instanceColor.array,
      seen = direct ? GROUND_SEEN : 1;
    for (let j = 0; j < n; j++) {
      const rec = recs[j],
        drop = Math.max(LEAST_DROP, rec.y - rec.poolY),
        k = ((seen * lit * rec.power * rec.on) / (drop * drop)) * (1 - rec.share) * flicker(rec, t);
      colours[j * 3] = rec.r * k;
      colours[j * 3 + 1] = rec.g * k;
      colours[j * 3 + 2] = rec.b * k;
    }
    pools.instanceColor.needsUpdate = n > 0;
  }

  return { build, lay, shade };
}
