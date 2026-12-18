/**
 * Staged camp parts for large encampments: static unique props drawn as far forms beyond their near range and raised
 * in full on approach, repeated props (tents, shelters, wagons, horses) drawn via an instanced near/far window
 * (`createInstanceWindow`), instanced rampart stakes, and era/visibility switching with fire-site management.
 * @module
 */

import * as THREE from 'three';
import { GB } from '../geometry/builder.js';
import { farFormMatrix, fitKitFarForm, placeFarForm } from '../geometry/far-forms.js';
import { TRS, stick } from '../geometry/primitives.js';
import { mulberry32 } from '../math/random.js';
import { addFireSites } from './flame-sources.js';
import { createInstanceWindow, farFormGeometry } from './instance-window.js';

/** Default view ranges, instance caps and build pacing for staged camp parts. */
export const CAMP_PART_DEFAULTS = Object.freeze({
  nearSeen: 300,
  bitsSeen: 110,
  bitsMost: 3000,
  stakesSeen: 600,
  buildBreath: 4,
  farByArea: false, // a far form's colour the mean of its look's surface by area, not of its vertices (geometry/far-forms.js fitFarForm)
});

// Module-level scratch objects used only during stake mesh construction (never per frame).
const _up = new THREE.Vector3(0, 1, 0);
const _way = new THREE.Vector3();
const _turn = new THREE.Quaternion();
const _at = new THREE.Vector3();
const _size = new THREE.Vector3();
const _matrix = new THREE.Matrix4();
const _tint = new THREE.Color();
const UNSTRETCHED = [1, 1, 1];
// A look's far copies drawn as a far prop are tinted by the look's own colour over the far prop's (both by area), at the far
// prop's own brightness: a stand of stone trees keeps its grey, and huts of three plasters keep their three hues from afar
// though they share one far prop, none darkened by a look's dark details (its door, its bare brick) the far prop leaves out.
function farPropTint(look, own) {
  const ratio = look.map((c, i) => c / Math.max(own[i], 1e-3)),
    bright = 0.2126 * ratio[0] + 0.7152 * ratio[1] + 0.0722 * ratio[2];
  return ratio.map(c => Math.min(2, c / Math.max(bright, 1e-3)));
}

/**
 * Builds one merged far-form mesh for props stood once each (`place`), yielding every `buildBreath` props.
 * @param {Array<{ x: number, y: number, z: number, yaw: number, plain: boolean, prop: Function, form: string | null, seed: number }>} props
 * @param {object} o
 * @param {() => object} o.kitNew - Creates an empty house/prop kit builder set.
 * @param {Function} o.kitAt - Places one prop into a kit at `(kit, x, y, z, yaw, plain, prop, rng)`.
 * @param {THREE.Material} o.farMaterial - Material for the merged far-form mesh.
 * @param {() => Promise<void>} o.breathe - Async frame yield.
 * @param {number} [o.buildBreath=CAMP_PART_DEFAULTS.buildBreath] - Props processed between breaths.
 * @returns {Promise<THREE.Mesh>}
 */
export async function buildCampFarForms(props, { kitNew, kitAt, farMaterial, breathe, buildBreath = CAMP_PART_DEFAULTS.buildBreath }) {
  const into = { position: [], normal: [], color: [] },
    geometry = new THREE.BufferGeometry();
  for (let i = 0; i < props.length; i++) {
    const { x, y, z, yaw, plain, prop, form, seed } = props[i];
    if (!form) continue;
    const alone = kitNew();
    kitAt(alone, 0, 0, 0, 0, plain, prop, mulberry32(seed));
    const fit = fitKitFarForm(alone);
    if (fit) placeFarForm(into, form, fit, TRS(x, y, z, 1, 1, 1, yaw).elements);
    if (i % buildBreath === buildBreath - 1) await breathe();
  }
  for (const [name, list] of Object.entries(into)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, farMaterial);
  mesh.name = 'far forms';
  mesh.receiveShadow = true;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/**
 * Builds unique camp props in full under `holder` when the viewer first comes near, warming shaders and handing
 * buffers to the GPU before showing them.
 * @param {Array<object>} props - Queued unique prop entries.
 * @param {THREE.Group} holder - Destination parent group.
 * @param {object} o
 * @param {() => object} o.kitNew
 * @param {Function} o.kitAt
 * @param {Function} o.kitStatic
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [o.warmShaders]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [o.handOver]
 * @param {() => Promise<void>} o.breathe
 * @param {number} [o.buildBreath=CAMP_PART_DEFAULTS.buildBreath]
 * @returns {Promise<void>}
 */
export async function standCampProps(
  props,
  holder,
  { kitNew, kitAt, kitStatic, warmShaders, handOver, breathe, buildBreath = CAMP_PART_DEFAULTS.buildBreath },
) {
  const kit = kitNew(),
    meshes = new THREE.Group();
  for (let i = 0; i < props.length; i++) {
    const { x, y, z, yaw, plain, prop, seed } = props[i];
    kitAt(kit, x, y, z, yaw, plain, prop, mulberry32(seed));
    if (i % buildBreath === buildBreath - 1) await breathe();
  }
  kitStatic(kit, meshes);
  if (warmShaders) await warmShaders([meshes]);
  if (handOver) await handOver([meshes]);
  holder.add(meshes);
}

/**
 * Builds an instanced mesh of rampart stakes (from `buildCampRampart`'s `stakes` callback, 4 entries per stake:
 * foot, tip, thickness, linear RGB colour) and registers it on `part.nearOnly`.
 * @param {{ nearOnly: (mesh: THREE.InstancedMesh, seen: number, most: number) => void }} part
 * @param {Array} stakes - Flat `[foot, tip, thickness, tone, ...]` list.
 * @param {THREE.Object3D} group - Parent group.
 * @param {object} o
 * @param {THREE.Material} o.material - Tinted wood material for instanced stakes.
 * @param {number} [o.nearSeen=CAMP_PART_DEFAULTS.stakesSeen] - View range in metres.
 * @returns {THREE.InstancedMesh | null}
 */
export function stakeInstances(part, stakes, group, { material, nearSeen = CAMP_PART_DEFAULTS.stakesSeen }) {
  const n = stakes.length / 4;
  if (!n) return null;
  const one = new GB();
  stick(one, [0, 0, 0], [0, 1, 0], 1, [1, 1, 1]);
  const mesh = new THREE.InstancedMesh(one.build(), material, n);
  one.release();
  for (let i = 0; i < n; i++) {
    const foot = stakes[i * 4],
      tip = stakes[i * 4 + 1],
      thickness = stakes[i * 4 + 2],
      tone = stakes[i * 4 + 3];
    _way.set(tip[0] - foot[0], tip[1] - foot[1], tip[2] - foot[2]);
    const length = _way.length();
    _turn.setFromUnitVectors(_up, _way.divideScalar(length));
    mesh.setMatrixAt(i, _matrix.compose(_at.fromArray(foot), _turn, _size.set(thickness, length, thickness)));
    mesh.setColorAt(i, _tint.setRGB(tone[0], tone[1], tone[2]));
  }
  mesh.castShadow = mesh.receiveShadow = true;
  group.add(mesh);
  part.nearOnly(mesh, nearSeen, n);
  return mesh;
}

/**
 * Creates one staged part of an encampment: queues unique props (`place`, `put`) and repeated instanced looks
 * (`many`, `manyAt`), collects fire sites and crowds, and lazily builds its meshes and `createInstanceWindow`
 * near/far windows on `raise(breathe)`.
 * @param {object} o
 * @param {object} o.space - Space owning `group`, `nearGroups` and `id`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} o.spot - Local spot frame.
 * @param {() => object} o.kitNew
 * @param {Function} o.kitAt
 * @param {Function} o.kitStatic
 * @param {Function} o.kitInstanced
 * @param {() => THREE.Material} o.farTintedMaterial - Material factory for instanced far forms.
 * @param {THREE.Material} o.farMeshMaterial - Material for merged unique-prop far forms.
 * @param {() => { x: number, y: number, z: number }} o.getEye - Returns current camera position.
 * @param {() => number} [o.getLodScale] - Returns current LOD distance multiplier (default `1`).
 * @param {(list: object[], tones: number[], x: number, z: number, range: number, kind: string, body: string | null, beasts: object | null, group: THREE.Group) => void} [o.addPeople]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [o.warmShaders]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [o.handOver]
 * @param {object | null} [o.from=null] - Optional era start tag.
 * @param {object | null} [o.until=null] - Optional era end tag.
 * @param {string | null} [o.notWhile=null] - Optional scene id during which this part hides.
 * @param {Partial<typeof CAMP_PART_DEFAULTS>} [o.defaults]
 * @returns {object} Staged camp part handle.
 */
export function createCampPart(o) {
  const K = { ...CAMP_PART_DEFAULTS, ...o.defaults },
    { space: sp, spot: at, kitNew, kitAt, kitStatic, kitInstanced } = o,
    group = new THREE.Group(),
    laid = [],
    raising = [],
    flocks = new Map(),
    farProps = new Map();
  let near = null;
  // A far form given as a prop (a simpler copy of the look: a bare tree's trunk and first limbs for a whole tree): built once in
  // the kit, in its main material only (the one with the most vertices), and stood in a unit box so each look's own bounds fit it
  // (one far mesh for them all). `mean` is its own colour, by area, which each look's far copies are tinted from (farPropTint).
  function farPropForm(prop) {
    if (!farProps.has(prop)) {
      const kit = kitNew();
      kitAt(kit, 0, 0, 0, 0, false, prop, mulberry32(7));
      const mean = fitKitFarForm(kit, { byArea: true })?.color ?? [1, 1, 1],
        first = kitInstanced(kit, 1, new THREE.Group()).reduce((a, b) =>
          b.geometry.attributes.position.count > a.geometry.attributes.position.count ? b : a,
        ),
        geometry = first.geometry.clone();
      geometry.computeBoundingBox();
      const { min, max } = geometry.boundingBox;
      geometry.translate(-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2);
      geometry.scale(1 / Math.max(max.x - min.x, 1e-3), 1 / Math.max(max.y - min.y, 1e-3), 1 / Math.max(max.z - min.z, 1e-3));
      farProps.set(prop, { geometry, material: first.material, mean });
    }
    return farProps.get(prop);
  }
  group.name = 'camp part';
  group.visible = false;
  sp.group.add(group);
  return {
    group,
    from: o.from ?? null,
    until: o.until ?? null,
    notWhile: o.notWhile ?? null,
    fires: [],
    built: false,
    windows: [],
    place(x, y, z, yaw, plain, prop, form = 'box') {
      laid.push({ x, y, z, yaw, plain, prop, form, seed: laid.length * 7919 + 17 });
    },
    put(x, z, yaw, prop, form = 'box') {
      this.place(at.x0 + x, at.Y(x, z), at.z0 + z, yaw, false, prop, form);
    },
    // `form`: how the look is drawn beyond the part's near range: a far form's name (geometry/far-forms.js FAR_FORMS), a
    // simpler prop of its own (built once in the kit and fitted to each look's bounds; its colours are its own), or null (not
    // drawn beyond). `size`, when given, stretches this one copy: [across, up, along], near and far alike (a hut a little
    // wider, taller or deeper than its look's others).
    many(look, prop, x, z, yaw, form = 'box', size = null) {
      this.manyAt(look, prop, at.x0 + x, at.Y(x, z), at.z0 + z, yaw, form, size);
    },
    manyAt(look, prop, x, y, z, yaw, form = 'box', size = null) {
      if (!flocks.has(look)) flocks.set(look, { prop, form, spots: [] });
      flocks.get(look).spots.push([x, y, z, yaw, size]);
    },
    nearOnly(mesh, seen = K.bitsSeen, most = K.bitsMost) {
      if (!mesh) return;
      const window = createInstanceWindow({ range: seen });
      window.add([mesh], null, most);
      this.windows.push({ window, seen });
    },
    // `view`: the camera drawing the frame, if what stands past `nearKept` metres (the shadows' reach) and all the far forms are
    // to be drawn only in the bearings it takes in
    drawNear(eye, again = false, view = null, nearKept = Infinity) {
      const lod = o.getLodScale ? o.getLodScale() : 1;
      for (const { window, seen } of this.windows) {
        window.range = seen * lod;
        window.update(eye, again, view, nearKept);
      }
    },
    whenRaised(step) {
      raising.push(step);
    },
    // A fire at (x, z) of the spot frame: `far` the distance it is still seen from at night; `up` metres over the ground its
    // flames burn (a torch's head on its pole), `light` its own strength (`createFlameSources`) and `lift` its light's height over
    // the flames, when given: a light lifted higher lights those sat close round the fire less hotly, and what stands off it as much.
    fire(x, z, size = 0.4, smoke = 0.7, far = undefined, { up = 0, light, lift } = {}) {
      const list = [];
      addFireSites(list, { space: sp.id, x: at.x0 + x, y: at.Y(x, z), z: at.z0 + z, size, smoke, fireY: 0.15 + up, light, lift });
      if (far) for (const site of list) site.far = far;
      this.fires.push(...list);
    },
    people(list, tones, x, z, range, kind, body = null, beasts = null) {
      if (!list.length || !o.addPeople) return;
      o.addPeople(
        list.map(w => ({ ...w, ax: at.x0 + w.ax, az: at.z0 + w.az, bx: at.x0 + w.bx, bz: at.z0 + w.bz })),
        tones,
        at.x0 + x,
        at.z0 + z,
        range,
        kind,
        body,
        beasts,
        group,
      );
    },
    finish(x, z, range) {
      near = { x: at.x0 + x, z: at.z0 + z, range };
    },
    async raise(breathe) {
      this.built = true;
      for (const step of raising.splice(0)) {
        await step(group, breathe);
        await breathe();
      }
      if (flocks.size) {
        const window = createInstanceWindow({ range: K.nearSeen });
        let seed = 1;
        for (const [name, { prop, form, spots }] of flocks) {
          await breathe();
          const look = kitNew();
          kitAt(look, 0, 0, 0, 0, false, prop, mulberry32(seed++ * 7919 + 41));
          const fit = form && fitKitFarForm(look, { byArea: K.farByArea }),
            shaped = typeof form === 'function' && fit && farPropForm(form),
            meshes = kitInstanced(look, spots.length, group);
          for (const mesh of meshes) {
            mesh.name = name;
            spots.forEach(([x, y, z, yaw, size], i) => mesh.setMatrixAt(i, TRS(x, y, z, ...(size ?? UNSTRETCHED), yaw)));
            mesh.count = spots.length;
          }
          window.add(
            meshes,
            shaped
              ? {
                  geometry: shaped.geometry,
                  material: shaped.material,
                  matrix: farFormMatrix(fit),
                  color: farPropTint(fit.color, shaped.mean),
                }
              : fit && { geometry: farFormGeometry(form), material: o.farTintedMaterial(), matrix: farFormMatrix(fit), color: fit.color },
          );
          await breathe();
        }
        await breathe();
        for (const far of window.build(group)) far.name = 'far forms';
        flocks.clear();
        this.windows.push({ window, seen: K.nearSeen });
      }
      await breathe();
      this.drawNear(o.getEye(), true);
      if (!near || !laid.length) return group.children.length > 0;
      const props = laid.splice(0),
        holder = new THREE.Group(),
        far = await buildCampFarForms(props, { kitNew, kitAt, farMaterial: o.farMeshMaterial, breathe, buildBreath: K.buildBreath });
      group.add(holder, far);
      sp.nearGroups.push({
        group: null,
        far,
        ...near,
        raise: () => (
          standCampProps(props, holder, {
            kitNew,
            kitAt,
            kitStatic,
            warmShaders: o.warmShaders,
            handOver: o.handOver,
            breathe,
            buildBreath: K.buildBreath,
          }),
          holder
        ),
      });
      return true;
    },
  };
}

/**
 * Manages era/visibility switching for staged camp parts: raises initially visible parts behind `breathe`, syncs
 * their fire sites into `fxSites`, lazily raises newly visible parts on era changes, and updates their near instance
 * windows every frame.
 * @param {object} o
 * @param {{ ticks: Function[] }} o.space - Space whose `ticks` updates visible windows each frame.
 * @param {Array<object>} o.parts - Camp parts from {@link createCampPart}.
 * @param {Array<object>} o.fxSites - Active fire-site list.
 * @param {(part: object) => boolean} o.isShown - Returns whether `part` should currently be visible.
 * @param {() => { x: number, y: number, z: number }} o.getEye - Returns current camera position.
 * @param {() => THREE.Camera | null} [o.getView] - Returns the perspective camera drawing the frame, its turn and projection
 *   current: the parts' far forms, and their near instances past `getShadowReach()`, are then drawn only in the bearings it
 *   takes in (instance-window.js `viewSector`). Without it, everything round the eye is drawn.
 * @param {() => number} [o.getShadowReach] - Metres from the eye within which a near instance is drawn whatever its bearing,
 *   since its shadow may fall into the frame (default: Infinity, every near instance).
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [o.warmShaders]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [o.handOver]
 * @param {() => Promise<void>} o.breathe
 * @returns {Promise<() => void>} The `apply()` function to invoke whenever the era or active scene changes.
 */
export async function keepCampEra({
  space,
  parts,
  fxSites,
  isShown,
  getEye,
  getView = () => null,
  getShadowReach = () => Infinity,
  warmShaders,
  handOver,
  breathe,
}) {
  let raising = Promise.resolve();
  const lit = new Set(),
    show = (part, shown) => {
      part.group.visible = shown;
      if (shown === lit.has(part)) return;
      if (shown) {
        lit.add(part);
        fxSites.push(...part.fires);
      } else {
        lit.delete(part);
        const out = new Set(part.fires);
        let kept = 0;
        for (const site of fxSites) if (!out.has(site)) fxSites[kept++] = site;
        fxSites.length = kept;
      }
    },
    raiseLate = async wanted => {
      for (const part of wanted) {
        if (await part.raise(breathe)) {
          if (warmShaders) await warmShaders([part.group]);
          if (handOver) await handOver([part.group]);
        }
        show(part, isShown(part));
      }
    },
    apply = () => {
      const late = [];
      for (const part of parts) {
        const shown = isShown(part);
        if (shown && !part.built) late.push(part);
        else show(part, shown);
      }
      if (late.length) raising = raising.then(() => raiseLate(late));
    };
  for (const part of parts)
    if (isShown(part)) {
      await part.raise(breathe);
      await breathe();
    }
  const drawnAt = new Set();
  space.ticks.push(() => {
    const eye = getEye(),
      view = getView(),
      nearKept = getShadowReach();
    for (const part of parts) {
      if (!part.group.visible || !part.built) {
        drawnAt.delete(part);
        continue;
      }
      part.drawNear(eye, !drawnAt.has(part), view, nearKept);
      drawnAt.add(part);
    }
  });
  apply();
  return apply;
}
