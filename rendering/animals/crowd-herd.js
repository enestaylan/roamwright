/**
 * Herds of livestock, camels, dogs, cats and poultry, and of any other creature by its name: their skins are cast once in a few poses, on a worker or a little in each
 * frame, and drawn as instances, lighter ones farther off.
 *
 * ```js
 * import { createHerdSkins } from 'roamwright/rendering/animals/crowd-herd.js';
 * import { creatureHerd } from 'roamwright/rendering/animals/creature-herd-cast.js';
 *
 * const herdSkins = createHerdSkins({ creatures: creatureHerd });
 * const look = herdSkins.herdLook('grazer'); // any kind of creature, by its name: `addCrowd(members, { tones, x, z, range, kind: 'herd', beasts: look })`
 * ```
 *
 * @level place
 * @need a herd or a pack of any creature that has a name
 * @module
 */

import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { geometryOf, releaseArray } from '../../geometry/meshes/geometry-view.js';
import { horseCoats } from '../../geometry/animals/animal-horse-coat.js';
import { cattleCoats } from '../../geometry/animals/cattle-body.js';
import { familyOf } from '../../geometry/animals/creature-names.js';
import { HOOFED, breedIn } from '../../geometry/animals/breed-families.js';
import { placeAt } from '../../geometry/builder/placement.js';
import { HERD_WALK_SPEED } from '../../motion/herds/crowd-herd.js';
import { overFrames } from '../../runtime/frames/in-steps.js';
import { kindsOf } from '../../runtime/kinds/kinds.js';
import { herdStep, layStep, stepOn } from '../../motion/herds/herd-step.js';
import { PoseMix } from '../../motion/bodies/pose-mix.js';
import { updateInstanceMirrorBox } from '../mirrors/planar-water-fit.js';
import { bindPoseTable, poseTableMaterials, PosedInstances } from '../bodies/pose-table.js';
import { sendPlacedInstances } from '../mirrors/mirror-bounds.js';

/** Default herd walking speed (m/s). */
export const WALK = HERD_WALK_SPEED;

const MOMENTS = 12; // of a stride, cast; what is shown goes on a curve between them
const NEAR_ONLY = [{ skin: 0, cell: 0, from: 0 }];
/**
 * How a herd of horses is drawn, for `herdLook`: the few beside the visitor with every hair, and ever lighter skins beyond; at a halt they
 * graze, or lie down where their round says so (`restLying` of motion/herds/crowd-herd.js).
 */
export const HORSE_HERD = Object.freeze({
  levels: [
    { skin: 2, cell: 0, from: 0, most: 5 },
    { skin: 0, cell: 0, from: 9, most: 24 },
    { skin: 1, cell: 0, from: 32 },
    { skin: 1, cell: 0.2, from: 110 },
  ],
  rests: ['graze', 'lie'],
});
const STOCK_LEVELS = [
  { skin: 2, cell: 0, from: 0, most: 6 },
  { skin: 0, cell: 0, from: 5.5, most: 20 },
  { skin: 1, cell: 0, from: 20 },
  { skin: 1, cell: 0.11, from: 80 },
]; // `from` and `cell` in the beast's own heights
/**
 * How a herd of cattle, sheep, goats, bison or camels is drawn, as `HORSE_HERD` is for horses: a small beast is drawn in its lighter skins
 * from nearer by, since it looks as small there as a great one does further off.
 * @param {string} build Its build's name (geometry/animals/cattle-breeds.js, or a world's own).
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [animals] The world's builds.
 */
export const stockHerd = (build, animals = NO_ANIMAL_OPTIONS) => herdAt(breedIn(HOOFED, build, { kit: animals }).high);

const herdAt = height => ({
  levels: STOCK_LEVELS.map(level => ({ ...level, cell: level.cell * height, from: Math.round(level.from * height) })),
  rests: ['graze', 'lie'],
});

const USUAL_HEIGHT = 1.3; // metres to the back, of a creature whose recipe leaves that to its trunk

// What a herd is cast from and how it is drawn, by what its beasts are. `input` has the build, or the name of the creature, and its coat for `herdWork`; `coats`, the coats
// its beasts go in, each its own (`wearCoat` of geometry/animals/coat-breeds.js), or null; `height`, metres, by which its turns and its levels go.

// Horses, cattle, sheep, goats and camels, by their breed's name; null for any other beast.
function hoofedKind(name, coat, asked, animals) {
  const found = breedIn(HOOFED, name, { told: asked?.told, size: asked?.size, kit: animals });
  if (!found) return null;
  const { family, build, numbers, high } = found,
    horse = family === 'horse',
    coats = horse ? horseCoats(coat ?? found.coat.color) : cattleCoats(build, animals);
  return {
    ...(horse ? HORSE_HERD : herdAt(high)),
    ...asked,
    size: 1, // its size is in its build
    height: horse ? HORSE_HEIGHT * numbers.size : high,
    coats: asked?.coats ? { ...coats, rows: asked.coats } : coats,
    input: { build, coat: horse ? 'shared' : null },
  };
}

// A creature told by `defineKind`, or the engine's own (geometry/animals/creature-kinds.js): drawn as stock of its height is.
function creatureKind(name, { told, ...asked }, animals) {
  const row = kindsOf('creature', { list: animals?.kinds })[name],
    high = told?.high ?? told?.trunk?.high ?? row?.high ?? row?.recipe?.trunk?.high ?? USUAL_HEIGHT,
    height = high * (asked.size ?? 1);
  return { ...herdAt(height), ...asked, height, coats: null, input: { build: name, coat: null, creature: name, told } };
}

const FOWL_HEIGHT = 0.45; // metres a hen stands, by which a flock on the ground is drawn in its lighter skins

// Birds that go about on the ground, by their kind's name: they peck and settle.
function fowlKind(name, { told, ...asked }) {
  const size = asked.size ?? 1;
  return {
    levels: [
      { skin: 0, cell: 0, from: 0, most: 4 },
      { skin: 1, cell: 0, from: 5 * size },
      { skin: 2, cell: 0, from: 20 * size },
    ],
    ...{ rests: ['peck', 'settle'], speed: 0.25 * Math.sqrt(size), peck: true, ...asked, coats: null, height: FOWL_HEIGHT * size },
    input: { build: name, coat: null, told },
  };
}

// A bird told how it is drawn, or a canine of a look: it has its colours, or `coats` told with it.
const lookedKind = (build, coat, asked) => ({
  ...{ height: asked.peck ? 0 : 1, ...asked },
  coats: asked?.coats ? { rows: asked.coats, body: null } : null,
  input: { build, coat },
});

// Casts a herd on the page where a world has no workers. The casting is fetched then: a page whose workers do it never loads it.
const castHere = async (input, animals, creatures) => {
  const { herdWork } = await import('./animal-herd-cast.js');
  return overFrames(herdWork(input, animals, creatures));
};
const HORSE_HEIGHT = 1.55, // metres at the withers of a riding horse
  TURNS = 1.15; // the tightest a beast walks round, where it has room, against its height
const KEEP2 = 1.15 * 1.15; // squared hysteresis ratio before stepping down a skin tier

/**
 * Returns a pose-geometry binder sharing static `color`, `aTag`, and optional `aRest` and `index` GPU buffers
 * across every pre-baked pose frame of one animal skin tier.
 *
 * @param {{ color: Uint8Array, aTag: Uint8Array, aRest?: Int16Array, index?: Uint16Array|Uint32Array }} arrays Shared skin arrays.
 * @returns {(pose: object) => THREE.BufferGeometry}
 */
export function poseBinder(arrays) {
  const color = new THREE.BufferAttribute(arrays.color, 3, true).onUpload(releaseArray),
    tag = new THREE.BufferAttribute(arrays.aTag, 1).onUpload(releaseArray),
    rest = arrays.aRest && new THREE.BufferAttribute(arrays.aRest, 4, true).onUpload(releaseArray),
    index = arrays.index && new THREE.BufferAttribute(arrays.index, 1).onUpload(releaseArray);
  return pose => {
    const geo = geometryOf(pose, pose.sphere).setAttribute('color', color).setAttribute('aTag', tag);
    if (rest) geo.setAttribute('aRest', rest);
    if (index) geo.setIndex(index);
    return geo;
  };
}

const bindHerd = arrays =>
  arrays.levels.map(({ table, stand, rows, stride, pace, feet, stands, from, most, ...skin }) => ({
    ...{ rows, stride, pace, feet, stands, from, most },
    body: poseBinder(skin)(stand),
    table: bindPoseTable(table),
    materials: null, // made when the first herd of this beast is drawn, and shared by the rest
  }));

const herdMaterials = (base, { table, rows, feet }) =>
  poseTableMaterials(base, table, feet && { walk: rows.walk, poses: posesOf(rows), high: feet.high });
const posesOf = ({ walk, rests, shut, hears }) =>
  Math.max(...[walk, ...rests].map(([first, count]) => first + count), ...[...(shut ?? []), ...(hears ?? [])].map(twin => twin + 1));

/**
 * Creates a page-scoped registry of herd beast looks, ordering their posed geometries from a
 * worker pool on approach, or cast on the page a few milliseconds of a frame at a time (`herdWork`) where no pool is given: a
 * herd is drawn once its poses have come, and nothing is cast while a frame waits.
 *
 * @param {object} [options]
 * @param {object} [options.animals] Optional animal kit extensions passed to `herdWork`.
 * @param {Function} [options.creatures] What casts herds of creatures told by their names, where no `run` is given: `creatureHerd` (creature-herd-cast.js).
 * @param {(job: string, input: object) => Promise<object>} [options.run] Worker pool job runner, which answers wherever the job is done.
 * @param {string} [options.job='herd poses'] Worker job name.
 */
export function createHerdSkins({ animals, creatures, run, job = 'herd poses' } = {}) {
  const looks = new Map();
  const casts = new Map(); // the poses of each beast's skin, which herds of that beast in other colours share
  const casting = new Set();

  /**
   * How a herd looks, for a crowd's `beasts`; the same for the same names.
   *
   * @param {string} build A breed's or a creature's name, the engine's own or one told by `defineKind('creature', …)`; a bird goes about on the ground.
   * @param {number | null} [coat=null] A horse's, sRGB hex; its breed's if not given.
   * @param {object | null} [kind=null] How it is drawn, where not as its build is: `levels`, `speed`, `moments`, `rests`, `look`, `size`; and what it is `told`, as
   *   `createCreature` takes it.
   * @returns {object} The look.
   */
  function herdLook(build, coat = null, kind = null) {
    const asked = kind ? JSON.stringify(kind) : '',
      key = build + ':' + coat + (kind?.look ? '' : asked);
    if (!looks.has(key)) looks.set(key, lookOf(build, coat, kind));
    return looks.get(key);
  }

  function lookOf(build, coat, asked) {
    const looked = (asked?.peck && asked.levels) || asked?.look,
      kind = looked
        ? lookedKind(build, coat, asked)
        : familyOf(build, animals) === 'bird'
          ? fowlKind(build, asked ?? {})
          : (hoofedKind(build, coat, asked, animals) ?? creatureKind(build, asked ?? {}, animals));
    if (kind.input.creature && !run && !creatures)
      throw new Error(
        `A herd of "${build}" cast on the page needs createHerdSkins({ creatures: creatureHerd }), of rendering/animals/creature-herd-cast.js`,
      );
    const { levels = NEAR_ONLY, speed = WALK, moments = MOMENTS, rests = null, look = null, size = 1 } = kind,
      input = { ...kind.input, speed, moments, levels, rests, look, size },
      skin = JSON.stringify(input);
    if (!casts.has(skin)) casts.set(skin, { input, ordered: false, poses: null });
    return {
      input,
      cast: casts.get(skin),
      coats: kind.coats,
      reach: kind.reach ?? Infinity,
      peck: !!kind.peck,
      turns: TURNS * kind.height,
    };
  }

  function orderHerd({ cast }) {
    if (cast.ordered) return;
    cast.ordered = true;
    const made = (
      run ? run(job, cast.input).catch(() => castHere(cast.input, animals, creatures)) : castHere(cast.input, animals, creatures)
    )
      .then(arrays => {
        cast.poses = bindHerd(arrays);
      })
      .catch(() => {})
      .finally(() => casting.delete(made));
    casting.add(made);
  }

  const herdsCast = () => Promise.all([...casting]);

  function herdPoses(look) {
    orderHerd(look);
    return look.cast.poses;
  }

  return { WALK, herdLook, herdPoses, herdsCast, orderHerd, poseBinder };
}

/**
 * Creates a herd instanced-mesh renderer bound to a scene, tinted material factory, shader warmer,
 * and `herdPoses` resolver.
 *
 * @param {object} config
 * @param {THREE.Object3D} config.scene Scene or group receiving herd instanced meshes.
 * @param {() => THREE.Material} config.material Returns the tinted material for herd instanced meshes.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [config.warmShaders] Optional async shader warmer before adding meshes to `scene`.
 * @param {(herd: THREE.Group, textures: THREE.Texture[]) => Promise<unknown>} [config.handOver] Puts a hidden group's geometries and the
 *   tables of its poses on the card a few to a frame (`prepare` of rendering/loading/pre-show.js); without it the frame that first shows the herd
 *   sends them all at once.
 * @param {(look: object) => object[]|null} config.herdPoses Resolves baked pose levels for a herd look.
 */
export function createHerdRenderer({
  scene,
  material,
  warmShaders = () => Promise.resolve(),
  handOver = () => Promise.resolve(),
  herdPoses,
}) {
  const raising = new Set();

  function raiseHerd(company) {
    const levels = herdPoses(company.beasts);
    if (!levels) return null;
    const room = company.list.length,
      all = levels.map(level => {
        const mesh = new PosedInstances(level.body, (level.materials ??= herdMaterials(material(), level)), room, !!level.feet);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.visible = false;
        mesh.name = 'herd';
        return mesh;
      });
    const herd = {
      levels: levels.map(({ rows, stride, pace, feet, stands, from, most }, k) => ({
        ...{ mesh: all[k], rows, kind: { stride, pace, feet, stands, quick: company.beasts.peck } },
        from2: from * from,
        most,
        drawn: 0,
        // the squared distances of the nearest that asked for it this frame, how many asked, and how near one must be to have it
        nearest: Number.isFinite(most) ? new Float64Array(most) : null,
        asked: 0,
        within2: Infinity,
      })),
      reach2: company.beasts.reach * company.beasts.reach,
      peck: company.beasts.peck,
      mix: new PoseMix(),
      all,
      released: false,
    };
    // hidden as one group while it is handed over: the herd's own update shows and hides its meshes meanwhile
    const waiting = new THREE.Group();
    waiting.visible = false;
    const raised = warmShaders(all[0])
      .then(() => {
        if (!herd.released)
          return handOver(
            waiting.add(...all),
            levels.map(level => level.table.texture),
          );
      })
      .then(() => {
        if (!herd.released) scene.add(...all);
      })
      .finally(() => raising.delete(raised));
    raising.add(raised);
    return herd;
  }

  const herdsRaised = () => Promise.all([...raising]);

  function herdBegin(herd) {
    for (const mesh of herd.all) {
      mesh.count = 0;
      mesh.castShadow = false;
    }
    for (let k = 0; k < herd.levels.length; k++) {
      const L = herd.levels[k];
      L.within2 = L.asked > L.most ? L.nearest[L.most - 1] : Infinity;
      L.drawn = L.asked = 0;
    }
  }

  // Whether a beast this far off has a level that only so many may have: the nearest of last frame's, one that has it already a little further.
  function mayHave(level, seen, has) {
    if (!level.nearest) return true;
    let i = Math.min(level.asked++, level.most);
    if (i < level.most || seen < level.nearest[i - 1]) {
      if (i === level.most) i--;
      for (; i > 0 && level.nearest[i - 1] > seen; i--) level.nearest[i] = level.nearest[i - 1];
      level.nearest[i] = seen;
    }
    return level.drawn < level.most && seen <= level.within2 * (has ? KEEP2 : 1);
  }

  /**
   * Draws one beast this frame.
   * @param {object} herd The herd (`raiseHerd`).
   * @param {object} place Its place (`placement`).
   * @param {{ seen: number, clock: number, speed: number, travel: number, head: number, rest: number }} gait What it does (`stepOn`), and the
   *   squared metres it is off.
   * @param {THREE.Color} tint
   * @param {{ lod: number, step?: object }} beast Keeps which level it was drawn at, -1 for none, and its step from frame to frame.
   * @param {boolean} [casts=true] Whether it throws a shadow.
   * @returns {number} The level it is drawn at.
   */
  function herdBeast(herd, place, gait, tint, beast, casts = true) {
    if (gait.seen > herd.reach2) return (beast.lod = -1);
    const levels = herd.levels,
      last = levels.length - 1,
      was = beast.lod;
    let k = last;
    while (k > 0 && gait.seen < levels[k].from2 * (was >= 0 && was < k ? KEEP2 : 1)) k--;
    while (k < last && !mayHave(levels[k], gait.seen, was === k)) k++;
    const { mesh, rows, kind } = levels[k],
      step = (beast.step ??= herdStep());
    levels[k].drawn++;
    stepOn(step, place, gait, kind);
    layStep(step, rows, herd.mix, kind.quick);
    mesh.setMix(mesh.count, herd.mix, casts);
    mesh.legs?.set(mesh.count, step);
    if (casts) mesh.castShadow = true;
    placeAt(mesh.instanceMatrix.array, mesh.count * 16, place);
    mesh.setColorAt(mesh.count++, tint);
    return (beast.lod = k);
  }

  function herdEnd(h) {
    for (const mesh of h.all) {
      if (mesh.count) updateInstanceMirrorBox(mesh, mesh.count, 4);
      sendPlacedInstances(mesh);
      mesh.sendMixes();
    }
  }

  // Instance buffers belong to this herd; the skin, its poses and materials are shared with the others. Nothing is left of it: null.
  function releaseHerd(herd) {
    if (!herd || herd.released) return null;
    herd.released = true;
    for (const mesh of herd.all) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    return null;
  }

  return { raiseHerd, herdsRaised, herdBegin, herdBeast, herdEnd, releaseHerd };
}
