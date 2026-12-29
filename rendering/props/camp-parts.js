/**
 * Staged camp parts for large encampments: static unique props drawn as far forms beyond their near range and raised
 * in full on approach, repeated props (tents, shelters, wagons, horses) drawn via an instanced near/far window
 * (`createInstanceWindow`), instanced rampart stakes, and era/visibility switching with fire-site management.
 *
 * ```js
 * const stakes = [[0, 0, 0], [0.2, 1.4, 0], 0.05, 0.9, [2, 0, 0], [2.1, 1.3, 0.1], 0.05, 0.8]; // each its foot, its tip, how thick and how pale
 * stakeInstances(part, stakes, new THREE.Group(), { material });
 * ```
 *
 * @level place
 * @need a camp of hundreds of tents that is light from far off and full of things near by
 * @module
 */

import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { farFormMatrix, fitKitFarForm, placeFarForm } from '../../geometry/builder/far-forms.js';
import { lieOnGround, lyingProp } from '../../geometry/land/ground-lie.js';
import { TRS, stick } from '../../geometry/builder/primitives.js';
import { standThings } from '../../geometry/props/things-on-set.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { movedWalker } from '../../motion/crowds/crowd-stander.js';
import { addFireSites } from '../light/flame-sources.js';
import { createInstanceWindow, farFormGeometry } from '../batches/instance-window.js';

/** Default view ranges, instance caps and build pacing for staged camp parts. */
export const CAMP_PART_DEFAULTS = Object.freeze({
  nearSeen: 300,
  bitsSeen: 110,
  bitsMost: 3000,
  stakesSeen: 600,
  buildBreath: 1, // props between breaths: a breath costs nothing until the frame's slice is spent, and one prop may be a full-bodied animal
  farByArea: false, // a far form's colour the mean of its look's surface by area, not of its vertices (geometry/builder/far-forms.js fitFarForm)
  cullRaised: false, // hide `whenRaised` meshes beyond `finish`'s range (true) or an explicit metre range, via `space.nearGroups`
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
 * @param {object} options
 * @param {() => object} options.kitNew - Creates an empty house/prop kit builder set.
 * @param {Function} options.kitAt - Places one prop into a kit at `(kit, x, y, z, yaw, plain, prop, rng)`.
 * @param {THREE.Material} options.farMaterial - Material for the merged far-form mesh.
 * @param {() => Promise<void>} options.breathe - Async frame yield.
 * @param {number} [options.buildBreath=CAMP_PART_DEFAULTS.buildBreath] - Props processed between breaths.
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
 * @param {object} options
 * @param {() => object} options.kitNew
 * @param {Function} options.kitAt
 * @param {Function} [options.kitStatic] - Meshes the filled kit at once, `(kit, parent)`; needed only without `kitStaticPaced`.
 * @param {Function} [options.kitStaticPaced] - The same over frames, `(kit, parent, breathe)`: props near by are a kit too large for one frame.
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [options.warmShaders]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [options.handOver]
 * @param {() => Promise<void>} options.breathe
 * @param {number} [options.buildBreath=CAMP_PART_DEFAULTS.buildBreath]
 * @returns {Promise<void>}
 */
export async function standCampProps(
  props,
  holder,
  { kitNew, kitAt, kitStatic, kitStaticPaced, warmShaders, handOver, breathe, buildBreath = CAMP_PART_DEFAULTS.buildBreath },
) {
  const kit = kitNew(),
    meshes = new THREE.Group();
  for (let i = 0; i < props.length; i++) {
    const { x, y, z, yaw, plain, prop, seed } = props[i];
    kitAt(kit, x, y, z, yaw, plain, prop, mulberry32(seed));
    if (i % buildBreath === buildBreath - 1) await breathe();
  }
  if (kitStaticPaced) await kitStaticPaced(kit, meshes, breathe);
  else kitStatic(kit, meshes);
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
 * @param {object} options
 * @param {THREE.Material} options.material - Tinted wood material for instanced stakes.
 * @param {number} [options.nearSeen=CAMP_PART_DEFAULTS.stakesSeen] - View range in metres.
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
 * @param {object} options
 * @param {object} options.space - Space owning `group`, `nearGroups` and `id`.
 * @param {{ x0: number, z0: number, Y: (x: number, z: number) => number }} options.spot - Local spot frame.
 * @param {() => object} options.kitNew
 * @param {Function} options.kitAt
 * @param {Function} options.kitStatic
 * @param {Function} [options.kitStaticPaced] - `kitStatic` over frames, for the props stood once each as the viewer comes near.
 * @param {Function} options.kitInstanced
 * @param {(set: object, rows: object[]) => unknown} [options.raiseHouses] - Raises kinds of house on a set from rows (`raiseHouses` of
 *   geometry/towns/raised-houses.js with the world's own kit), for what `stand` is told as `houses`.
 * @param {() => THREE.Material} options.farTintedMaterial - Material factory for instanced far forms.
 * @param {THREE.Material} options.farMeshMaterial - Material for merged unique-prop far forms.
 * @param {() => { x: number, y: number, z: number }} options.getEye - Returns current camera position.
 * @param {() => number} [options.getLodScale] - Returns current LOD distance multiplier (default `1`).
 * @param {(list: object[], tones: number[], x: number, z: number, range: number, kind: string, body: string | null, beasts: object | null, group: THREE.Group) => void} [options.addPeople]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [options.warmShaders]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [options.handOver]
 * @param {object | null} [options.from=null] - Optional era start tag.
 * @param {object | null} [options.until=null] - Optional era end tag.
 * @param {string | null} [options.notWhile=null] - Optional scene id during which this part hides.
 * @param {Partial<typeof CAMP_PART_DEFAULTS>} [options.defaults]
 * @returns {object} Staged camp part handle.
 */
export function createCampPart(options) {
  const settings = { ...CAMP_PART_DEFAULTS, ...options.defaults },
    { space: space, spot: at, kitNew, kitAt, kitStatic, kitStaticPaced, kitInstanced } = options,
    group = new THREE.Group(),
    laid = [],
    raising = [],
    flocks = new Map(),
    farProps = new Map();
  let near = null;
  // A far form given as a prop (a simpler copy of the look: a bare tree's trunk and first limbs for a whole tree): built once in
  // the kit, in its main material only (the one with the most triangles), and stood in a unit box so each look's own bounds fit it
  // (one far mesh for them all). `mean` is its own colour, by area, which each look's far copies are tinted from (farPropTint).
  function farPropForm(prop) {
    if (!farProps.has(prop)) {
      const kit = kitNew();
      kitAt(kit, 0, 0, 0, 0, false, prop, mulberry32(7));
      const mean = fitKitFarForm(kit, { byArea: true })?.color ?? [1, 1, 1],
        first = kitInstanced(kit, 1, new THREE.Group()).reduce((a, b) => (b.geometry.index.count > a.geometry.index.count ? b : a)),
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
  space.group.add(group);
  return {
    group,
    from: options.from ?? null,
    until: options.until ?? null,
    notWhile: options.notWhile ?? null,
    fires: [],
    built: false,
    windows: [],
    place(x, y, z, yaw, plain, prop, form = 'box') {
      laid.push({ x, y, z, yaw, plain, prop, form, seed: laid.length * 7919 + 17 });
    },
    // `foot`, `{ wide, deep }` in metres: it has so broad a foot that it lies as the ground runs under all of it (a waggon, a siege engine),
    // near and far alike; without one it stands upright at the height of its middle
    put(x, z, yaw, prop, form = 'box', foot = null) {
      const lie = foot && lieOnGround(at.Y, x, z, yaw, foot);
      this.place(at.x0 + x, lie ? lie.y : at.Y(x, z), at.z0 + z, yaw, false, lie ? lyingProp(prop, lie) : prop, form);
    },
    // `form`: how the look is drawn beyond the part's near range: a far form's name (geometry/builder/far-forms.js FAR_FORMS), a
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
    nearOnly(mesh, seen = settings.bitsSeen, most = settings.bitsMost) {
      if (!mesh) return;
      const window = createInstanceWindow({ range: seen });
      window.add([mesh], null, most);
      this.windows.push({ window, seen });
    },
    // `view`: the camera drawing the frame, its matrices current, if the far forms are to be drawn only where it looks
    drawNear(eye, again = false, view = null) {
      const lod = options.getLodScale ? options.getLodScale() : 1;
      for (const { window, seen } of this.windows) {
        window.range = seen * lod;
        window.update(eye, again, view);
      }
    },
    whenRaised(step) {
      raising.push(step);
    },
    // Things from rows of data (geometry/props/things-on-set.js), in the spot frame, shown and hidden with the part's own meshes: a trench,
    // a cairn, a table; `houses`, rows of kinds of house (raised-houses.js). `seed` is their own chance, `detail` how finely they are made, `meshKit(kit, group)` makes the kit's meshes where
    // some of it is to be drawn in the land's own rock.
    stand(
      rows,
      { houses = [], detail = 1, seed = 1, meshKit = (kit, into, breathe) => (kitStaticPaced ?? kitStatic)(kit, into, breathe) } = {},
    ) {
      this.whenRaised(async (into, breathe) => {
        const kit = kitNew(),
          random = mulberry32(seed);
        const stood = (row, stand) =>
          kitAt(
            kit,
            ...[at.x0, 0, at.z0, 0, false],
            made => stand({ Y: at.Y, build: make => make(made, random), block() {} }, [row]),
            random,
          );
        for (const row of rows) {
          stood(row, (set, one) => standThings(set, one, { detail }));
          await breathe?.();
        }
        for (const row of houses) {
          stood(row, options.raiseHouses);
          await breathe?.();
        }
        await meshKit(kit, into, breathe);
      });
    },
    // A fire at (x, z) of the spot frame: `far` the distance it is still seen from at night; `up` metres over the ground its
    // flames burn (a torch's head on its pole), `light` its own strength (`createFlameSources`) and `lift` its light's height over
    // the flames, when given: a light lifted higher lights those sat close round the fire less hotly, and what stands off it as much.
    fire(x, z, size = 0.4, smoke = 0.7, far = undefined, { up = 0, light, lift } = {}) {
      const list = [];
      addFireSites(list, { space: space.id, x: at.x0 + x, y: at.Y(x, z), z: at.z0 + z, size, smoke, fireY: 0.15 + up, light, lift });
      if (far) for (const site of list) site.far = far;
      this.fires.push(...list);
    },
    people(list, tones, x, z, range, kind, body = null, beasts = null) {
      if (!list.length || !options.addPeople) return;
      options.addPeople(
        list.map(w => movedWalker(w, at.x0, at.z0)),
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
      const raised = settings.cullRaised && near ? new THREE.Group() : group;
      if (raised !== group) {
        raised.name = 'camp part near';
        group.add(raised);
      }
      for (const step of raising.splice(0)) {
        await step(raised, breathe);
        await breathe();
      }
      if (raised !== group && raised.children.length) {
        const range = typeof settings.cullRaised === 'number' ? settings.cullRaised : near.range;
        const eye = options.getEye();
        raised.visible = Math.hypot(eye.x - near.x, eye.z - near.z) <= range;
        space.nearGroups.push({ group: raised, x: near.x, z: near.z, range });
      }
      if (flocks.size) {
        const window = createInstanceWindow({ range: settings.nearSeen });
        let seed = 1;
        for (const [name, { prop, form, spots }] of flocks) {
          await breathe();
          const look = kitNew();
          kitAt(look, 0, 0, 0, 0, false, prop, mulberry32(seed++ * 7919 + 41));
          await breathe(); // a look may be a full-bodied animal: its casting, its fitting and its meshes each fill a slice
          const fit = form && fitKitFarForm(look, { byArea: settings.farByArea }),
            shaped = typeof form === 'function' && fit && farPropForm(form);
          await breathe();
          const meshes = kitInstanced(look, spots.length, group);
          for (const mesh of meshes) {
            await breathe();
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
              : fit && {
                  geometry: farFormGeometry(form),
                  material: options.farTintedMaterial(),
                  matrix: farFormMatrix(fit),
                  color: fit.color,
                },
          );
          await breathe();
        }
        await breathe();
        for (const far of window.build(group)) far.name = 'far forms';
        flocks.clear();
        this.windows.push({ window, seen: settings.nearSeen });
      }
      await breathe();
      this.drawNear(options.getEye(), true);
      if (!near || !laid.length) return group.children.length > 0;
      const props = laid.splice(0),
        holder = new THREE.Group(),
        far = await buildCampFarForms(props, {
          kitNew,
          kitAt,
          farMaterial: options.farMeshMaterial,
          breathe,
          buildBreath: settings.buildBreath,
        });
      group.add(holder, far);
      space.nearGroups.push({
        group: null,
        far,
        ...near,
        raise: () => (
          standCampProps(props, holder, {
            kitNew,
            kitAt,
            kitStatic,
            kitStaticPaced,
            warmShaders: options.warmShaders,
            handOver: options.handOver,
            breathe,
            buildBreath: settings.buildBreath,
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
 * @param {object} options
 * @param {{ ticks: Function[] }} options.space - Space whose `ticks` updates visible windows each frame.
 * @param {Array<object>} options.parts - Camp parts from {@link createCampPart}.
 * @param {Array<object>} options.fxSites - Active fire-site list.
 * @param {(part: object, now: unknown) => boolean} options.isShown - Returns whether `part` should currently be visible.
 * @param {(again: () => void) => unknown} [options.follow] - Given what looks at `isShown` again, to call when the era or the scene changes; what it gives
 *   back, the moment the world is at, is handed to `isShown` each time.
 * @param {() => { x: number, y: number, z: number }} options.getEye - Returns current camera position.
 * @param {() => THREE.Camera | null} [options.getView] - Returns the perspective camera drawing the frame: the parts' far forms are
 *   then drawn only where its frame looks (instance-window.js `paddedFrame`). Return null while the frame also shows them by
 *   another view (a mirror's): every far form round the eye is then drawn, as without it.
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [options.warmShaders]
 * @param {(groups: THREE.Object3D[]) => Promise<void>} [options.handOver]
 * @param {() => Promise<void>} options.breathe
 * @returns {Promise<() => void>} The `apply()` function to invoke whenever the era or active scene changes.
 */
export async function keepCampEra({
  space,
  parts,
  fxSites,
  isShown: isShownIn,
  follow = () => {},
  getEye,
  getView = () => null,
  warmShaders,
  handOver,
  breathe,
}) {
  let raising = Promise.resolve(),
    stands = false; // the parts of the beginning
  const now = follow(() => stands && apply()),
    isShown = part => isShownIn(part, now);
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
      view = getView();
    view?.updateMatrixWorld();
    for (const part of parts) {
      if (!part.group.visible || !part.built) {
        drawnAt.delete(part);
        continue;
      }
      part.drawNear(eye, !drawnAt.has(part), view);
      drawnAt.add(part);
    }
  });
  stands = true;
  apply();
  return apply;
}
