import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { buildCamel } from '../rendering/animal-camel-figure.js';
import { buildCattle } from '../rendering/animal-cattle-figure.js';
import { canineHerd } from './animal-canine-cast.js';
import { gatherPlan, gatherWith } from '../geometry/grid-gather.js';
import { planIndexParts } from '../geometry/index-parts.js';
import { henHerd } from '../geometry/animal-hen.js';
import { castBeast, herdFrames } from './animal-bearing.js';
import { rigHorse } from '../rendering/animal-horse-figure.js';

// A herd uses the middle skin even from the air: the visitor can walk among these same instances. A herd may be drawn in lighter
// levels further off, its far skin as it is or gathered on a grid (geometry/grid-gather.js).
const DETAIL = 1;

// A herd's beast of the four-legged kinds the horse's bearing poses (animal-bearing.js): a camel for the build 'camel' (and with a
// caravan's load, 'pack camel'), cattle of `build` when coat is null, else an unsaddled horse of that coat. Its skins: the middle
// one, and the far one only if a level is drawn from it.
function hoofedHerd({ build, coat, speed, moments, levels }, options) {
  const detail = [DETAIL, levels.some(l => l.skin) ? 0 : DETAIL],
    H =
      build === 'camel' || build === 'pack camel'
        ? buildCamel(detail, build === 'pack camel', options)
        : coat === null
          ? buildCattle(build, detail, options)
          : rigHorse(null, coat, 0x6a2a26, false, build, false, detail, null, options);
  return {
    skins: [H.near, H.far],
    skin: k => castBeast(H, k ? H.far : H.near),
    frames: cast => {
      const { heads, walk } = herdFrames(H, speed, moments, 4, cast);
      return { rests: [heads], walk };
    },
  };
}

// The beast a herd's input names: a hen, a canine of a look (a street dog, a cat), or one of the hoofed kinds.
const sourceOf = (input, options) =>
  input.build === 'hen' ? henHerd(input) : input.look ? canineHerd(input, options) : hoofedHerd(input, options);

/**
 * A herd's beast cast as arrays, on a pool's workers or on the page where there are none: its levels, each with what every pose
 * of it shares (colours and tags), its rests (each a series of poses from standing to the full of what it does at a halt:
 * grazing, nosing at the ground, sitting, lying, pecking, settling), the moments of its walk at `speed` (metres a second), and
 * its distance. Only positions, normals and bounds change with a pose.
 * @param {object} input The beast: `build` ('hen', 'camel', 'pack camel', a cattle build with `coat` null, or a horse build with
 *   its coat), or a canine's `look` with its `size` and `rests`; its `speed` and walk's `moments`; and its `levels`, each
 *   { skin: 0 near or 1 far, cell: metres of the grid it is gathered on or none, from: metres off beyond which it is drawn,
 *   most: how many of a herd it draws at once, the rest going on to the next level (optional) }.
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 */
function herdArrays(input, options = NO_ANIMAL_OPTIONS) {
  const source = sourceOf(input, options),
    levels = input.levels,
    plans = levels.map(l => (l.cell ? gatherPlan(source.skins[l.skin], l.cell) : null)),
    welds = levels.map((l, i) => (plans[i] ? null : weldOf(source.skins[l.skin]))),
    // every level of the pose the source is in now, each skin cast once
    cast = () => {
      const skins = [];
      return levels.map((l, i) => {
        const geo = (skins[l.skin] ??= source.skin(l.skin));
        return plans[i] ? gatherWith(plans[i], geo) : geo;
      });
    },
    { rests, walk } = source.frames(cast);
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
  return {
    levels: levels.map((l, k) => ({
      ...skinArrays(null, rests[0][0][k], welds[k]),
      rests: rests.map(series => series.map(pose => packPose(pose[k], welds[k]))),
      walk: { frames: walk.frames.map(pose => packPose(pose[k], welds[k])), stride: walk.stride },
      from: l.from,
      most: l.most ?? Infinity,
    })),
  };
}

// Include the bones and weights in the weld so a shared vertex stays together in every pose.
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
  const s = attribute.itemSize,
    src = attribute.array,
    out = new src.constructor(weld.first.length * s);
  weld.first.forEach((i, k) => {
    for (let c = 0; c < s; c++) out[k * s + c] = src[i * s + c];
  });
  return out;
}

// One cast pose as the arrays that change with a pose: positions, normals and its bounds; at the welded points, with a weld.
function packPose(geo, weld = null) {
  geo.computeBoundingSphere();
  const { center, radius } = geo.boundingSphere;
  return {
    position: welded(geo.attributes.position, weld),
    normal: welded(geo.attributes.normal, weld),
    sphere: [center.x, center.y, center.z, radius],
  };
}
// What every pose of a beast's skin shares: its colours and tags (of its far skin, or of the geometry given); with a weld, at its
// points, and the triangles' index into them.
function skinArrays(beast, geo = beast.far, weld = null) {
  const { color, aTag } = geo.attributes,
    shared = { color: welded(color, weld), aTag: welded(aTag, weld) };
  if (weld) shared.index = weld.index;
  else if (geo.index) shared.index = geo.index.array;
  return shared;
}

export { herdArrays, packPose, skinArrays, weldOf };
