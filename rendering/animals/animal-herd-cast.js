/**
 * Casts a beast's poses for a grazing herd: its skin standing, its head at several heights, and the moments of its walk, as arrays a
 * worker can hand over.
 *
 * ```js
 * const cow = { build: 'cow', coat: 0x6b4a30, size: 1, speed: 1, moments: 2, rests: ['graze'] };
 * const beast = atOnce(herdWork({ ...cow, levels: [{ skin: 1, cell: 0, from: 0 }] }));
 * ```
 *
 * @level place
 * @need the poses of a grazing beast baked on another core for a herd of hundreds
 * @module
 */

import { BufferAttribute, BufferGeometry } from 'three';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { cattleSkinsWork } from '../../geometry/animals/cattle-body.js';
import { rigCattle } from './animal-cattle-figure.js';
import { canineHerd } from './animal-canine-cast.js';
import { gatherPlan, gatherWith } from '../../geometry/land/grid-gather.js';
import { planIndexParts } from '../../geometry/meshes/index-parts.js';
import { birdHerd } from './bird-cast.js';
import { setLids } from '../../motion/animals/creature-eyes.js';
import { castBeast, herdFrames, lyingFrames } from '../../motion/animals/animal-bearing.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { horseWork } from '../../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../../geometry/animals/horse-breeds.js';
import { rigHorse } from './animal-horse-figure.js';
import { letGo } from '../../math/numbers/array-room.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { markLegs } from '../../motion/animals/leg-weights.js';
import { packPoseTable } from '../../motion/bodies/pose-table.js';

// A herd uses the middle skin even from the air: the visitor can walk among these same instances. A herd may be drawn in lighter
// levels further off, its far skin as it is or gathered on a grid (geometry/land/grid-gather.js).
const DETAIL = 1,
  ASLEEP = 'asleep', // what `cast` is told of a pose with its eyes shut for good
  TWINS = ['shut', 'hears'], // what the finest poses have twins of: eyes shut, and head and ears turned to a sound
  FINEST = 2, // the skin a beast has near the eye, for the few of a herd beside the visitor
  LYING_POSES = 6; // from standing to lying down

// A herd's beast of the four-legged kinds the horse's bearing poses (animal-bearing.js): cattle of `build` (geometry/animals/cattle-breeds.js: a cow, a
// sheep, a camel) when coat is null, else an unsaddled horse of that coat. Its skins: the middle one, and the far and the finest only if a
// level is drawn from them.
function* hoofedHerd({ build, coat, speed, moments, levels, rests }, options) {
  const detail = [DETAIL, levels.some(l => l.skin === 1) ? 0 : DETAIL],
    skinsOf = function* (levels) {
      const parts = [];
      if (!horse) return yield* cattleSkinsWork(build, levels, options, null);
      for (const q of new Set(levels))
        parts.push(
          yield* horseWork(coat, {
            cloth: 0x6a2a26,
            tack: false,
            build: horseBuild(build, options),
            detail: q,
            marked: false,
            kit: options,
          }),
        );
      return parts;
    },
    horse = coat !== null,
    made = yield* skinsOf(detail),
    beast = horse
      ? rigHorse(null, { hex: coat, cloth: 0x6a2a26, tack: false, build, marked: false, detail, parts: made, options })
      : rigCattle(build, made, options),
    skins = [beast.near, beast.far];
  if (levels.some(l => l.skin === FINEST)) skins[FINEST] = geometryOf((yield* skinsOf([FINEST, FINEST]))[0]);
  for (const skin of new Set(skins)) {
    yield;
    markLegs(skin);
  }
  return {
    skins,
    rig: beast.rig,
    skin: k => castBeast(beast, skins[k]),
    *frames(cast) {
      const { heads, walk } = yield* herdFrames(beast, speed, moments, 4, cast);
      return {
        rests: rests?.includes('lie') ? [heads, yield* lyingFrames(beast, LYING_POSES, cast)] : [heads],
        stands: [true, false],
        walk,
      };
    },
  };
}

// The beast a herd's input names: a creature of any kind, a bird that pecks about, a canine of a look (a street dog, a cat), or one of the hoofed kinds.
function* sourceOf(input, options, creatures) {
  if (input.creature) {
    if (!creatures)
      throw new Error(
        `A herd of "${input.creature}" needs the third argument of herdWork: \`creatureHerd\` of rendering/animals/creature-herd-cast.js`,
      );
    return yield* creatures(input, options);
  }
  if (input.rests?.includes('peck')) return yield* birdHerd(input, options);
  return input.look ? yield* canineHerd(input, options) : yield* hoofedHerd(input, options);
}

/**
 * A herd's beast cast as arrays, on a pool's workers or on the page where there are none: its levels, each with what every pose
 * of it shares (colours and tags), the skin standing, all its poses in one table (motion/bodies/pose-table.js) and where in it they lie, `rows`,
 * each `[first, count]`: its `rests` (from standing to the full of what it does at a halt: grazing, nosing at the ground, sitting, lying,
 * pecking, settling), for the finest level `shut`, which pose is each one's twin with its eyes shut (-1 for none), and the moments of its `walk` at `speed` (metres a second); `feet`, where its feet are in that
 * walk (motion/animals/herd-feet.js; null for a bird), and `stands`, in which of the rests it is on them.
 * @param {object} input The beast: `creature`, the name of a kind of creature, and what it is `told`; or `build` (a bird's name, if among its `rests` is 'peck'; a cattle build with `coat` null, or a horse build with its coat; the
 *   `rests` of either may name 'lie' beside grazing), or a canine's `look` with its `size` and `rests`; its `speed` and walk's `moments`; and its `levels`, each
 *   { skin: 0 near, 1 far or 2 the finest, cell: metres of the grid it is gathered on or none, from: metres off beyond which it is drawn,
 *   most: how many of a herd it draws at once, the rest going on to the next level (optional) }.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @param {(input: object, options: object) => Generator<void, object>} [creatures] What casts a creature told by its name: `creatureHerd` (creature-herd-cast.js),
 *   for a world whose herds have one. Every part of a body comes with it, so a world without such a herd does not load it.
 * @returns {Generator<void, object>} In steps (runtime/frames/in-steps.js).
 */
function* herdWork(input, options = NO_ANIMAL_OPTIONS, creatures) {
  const source = yield* sourceOf(input, options, creatures),
    levels = input.levels,
    plans = [],
    welds = [];
  for (const level of levels) {
    plans.push(level.cell ? gatherPlan(source.skins[level.skin], level.cell) : null);
    yield;
    welds.push(level.cell ? null : weldOf(source.skins[level.skin]));
    yield;
  }
  // every level of the pose the source is in now, each skin cast once
  const early = welds.map(weld => !!weld?.boned), // a skin on bones is welded as it is cast: a pose whole is six times as large
    castOf = drawn => {
      const skins = [],
        whole = new Set(); // the skins some level keeps as they were cast
      const poses = levels.map((l, i) => {
        if (!drawn(l)) return null;
        const geo = (skins[l.skin] ??= source.skin(l.skin));
        if (early[i]) return weldedPose(geo, welds[i]);
        whole.add(geo);
        return plans[i] ? gatherWith(plans[i], geo) : geo;
      });
      for (const geo of skins) if (geo && !whole.has(geo)) letGo(geo.attributes.position.array, geo.attributes.normal.array);
      return poses;
    },
    cast = eyes => {
      if (source.rig) setLids(source.rig, eyes === ASLEEP ? 1 : 0); // whatever the moment, no herd is cast in the middle of a blink
      return castOf(() => true);
    };
  // and with its eyes shut or its ears turned, for the finest alone: no one sees a beast blink from further off
  if (levels.some(l => l.skin === FINEST)) {
    cast.finest = () => castOf(l => l.skin === FINEST);
    if (source.rig?.lids)
      cast.shut = () => {
        setLids(source.rig, 1);
        const pose = cast.finest();
        setLids(source.rig, 0);
        return pose;
      };
  }
  const { rests, stands = [], walk } = yield* source.frames(cast);
  // a skin not on bones (a hen's) is built anew for each pose: its weld stands only if it holds in every one
  levels.forEach((l, k) => {
    if (
      welds[k] &&
      !welds[k].boned &&
      !rests
        .flat()
        .concat(walk.frames)
        .every(pose => holds(welds[k], pose[k]))
    )
      welds[k] = null;
  });
  const packed = [];
  for (const [k, level] of levels.entries()) {
    const poses = [],
      rowOf = function* (series) {
        const first = poses.length;
        poses.push(...(yield* packPoses(series, k, early[k] ? null : welds[k])));
        return [first, series.length];
      },
      rows = { rests: [], walk: null };
    for (const rest of rests) rows.rests.push(yield* rowOf(rest));
    rows.walk = yield* rowOf(walk.frames);
    if (level.skin === FINEST)
      for (const twin of TWINS) {
        const pairs = rests.flatMap((rest, r) => [...(rest[twin] ?? [])].map(([at, pose]) => [rows.rests[r][0] + at, pose]));
        if (!pairs.length) continue;
        const [first] = yield* rowOf(pairs.map(([, pose]) => pose));
        rows[twin] = new Int16Array(first).fill(-1);
        pairs.forEach(([open], i) => (rows[twin][open] = first + i));
      }
    yield;
    const legs = rests[0][0][k].attributes.aLeg ?? null;
    packed.push({
      ...skinArrays(null, rests[0][0][k], welds[k]),
      stand: poses[0],
      table: packPoseTable(poses, legs && welded(legs, welds[k])),
      rows,
      stride: walk.stride,
      feet: walk.feet ?? null,
      stands,
      pace: input.speed,
      from: level.from,
      most: level.most ?? Infinity,
    });
  }
  return { levels: packed };
}

/**
 * `herdWork` done at once.
 *
 * @param {object} input The herd's kind, look, size and speed, as `herdWork` takes them.
 * @param {object} [options] How the beast is built.
 * @param {Function} [creatures] What casts a creature told by its name, as `herdWork` takes it.
 */
const herdArrays = (input, options, creatures) => atOnce(herdWork(input, options, creatures));

/**
 * Include the bones and weights in the weld so a shared vertex stays together in every pose.
 *
 * @param {import('three').BufferGeometry} geo The skin.
 * @returns {object | null} The points and the triangles' index into them; null for a skin that has an index already or is empty.
 */
function weldOf(geo) {
  if (geo.index || !geo.attributes.position.count) return null;
  const { first, index } = planIndexParts(
    Object.fromEntries(Object.entries(geo.attributes).map(([name, attribute]) => [name, attribute.array])),
  );
  return {
    first,
    index: index instanceof Uint32Array && first.length <= 65536 ? Uint16Array.from(index) : index,
    boned: !!geo.attributes.skinIndex,
  };
}

// Whether a pose keeps a weld: every point where the first of its kind is, and turned the same way.
function holds(weld, geo) {
  const { position, normal } = geo.attributes,
    { first, index } = weld;
  for (let i = 0; i < index.length; i++) {
    const f = first[index[i]];
    for (let c = 0; c < 3; c++)
      if (position.array[i * 3 + c] !== position.array[f * 3 + c] || normal.array[i * 3 + c] !== normal.array[f * 3 + c]) return false;
  }
  return true;
}

// An attribute's array at the welded points only (all of it, without a weld).
function welded(attribute, weld) {
  if (!weld) return attribute.array;
  const itemSize = attribute.itemSize,
    src = attribute.array,
    out = new src.constructor(weld.first.length * itemSize);
  weld.first.forEach((i, k) => {
    for (let c = 0; c < itemSize; c++) out[k * itemSize + c] = src[i * itemSize + c];
  });
  return out;
}

/**
 * A pose just cast with its places and facings at the welded points alone, for a row of poses that wait to be packed together. What
 * every pose shares (colours, tags) is left as it is.
 *
 * @param {import('three').BufferGeometry} geo The cast pose; the caller lets its places and facings go.
 * @param {object} weld Which corners share a point ({@link weldOf}), of a skin on bones.
 * @returns {import('three').BufferGeometry}
 */
function weldedPose(geo, weld) {
  const pose = new BufferGeometry();
  for (const [name, attribute] of Object.entries(geo.attributes))
    pose.setAttribute(
      name,
      name === 'position' || name === 'normal'
        ? new BufferAttribute(welded(attribute, weld), attribute.itemSize, attribute.normalized)
        : attribute,
    );
  return pose;
}

/**
 * One cast pose as the arrays that change with a pose: positions, normals and its bounds; at the welded points, with a weld.
 *
 * @param {import('three').BufferGeometry} geo The cast pose.
 * @param {object | null} [weld=null] Which corners share a point ({@link weldOf}).
 * @returns {object} `position`, `normal` and the ball round it.
 */
function packPose(geo, weld = null) {
  geo.computeBoundingSphere();
  const { center, radius } = geo.boundingSphere;
  return {
    position: welded(geo.attributes.position, weld),
    normal: welded(geo.attributes.normal, weld),
    sphere: [center.x, center.y, center.z, radius],
  };
}
/**
 * One level (the `k`th) of each of a series of poses, packed.
 *
 * @param {object[][]} poses The poses, each at its levels of detail.
 * @param {number} k Which level.
 * @param {object | null} weld Which corners share a point.
 * @returns {Generator<void, object[]>} Its value at the end: the packed poses.
 */
function* packPoses(poses, k, weld) {
  const packed = [];
  for (const pose of poses) {
    yield;
    packed.push(packPose(pose[k], weld));
  }
  return packed;
}
/**
 * What every pose of a beast's skin shares: its colours, tags and resting places (of its far skin, or of the geometry given); with a
 * weld, at its points, and the triangles' index into them.
 *
 * @param {import('three').BufferGeometry} [geo=beast.far] The skin.
 * @returns {object} The arrays, by the geometry's own names.
 */
function skinArrays(beast, geo = beast.far, weld = null) {
  const { color, aTag, aRest } = geo.attributes,
    shared = { color: welded(color, weld), aTag: welded(aTag, weld) };
  if (aRest) shared.aRest = welded(aRest, weld);
  if (weld) shared.index = weld.index;
  else if (geo.index) shared.index = geo.index.array;
  return shared;
}

export { herdArrays, herdWork, packPose, packPoses, skinArrays, weldedPose, weldOf };
