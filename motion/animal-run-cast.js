import { NO_ANIMAL_OPTIONS } from '../geometry/animal-options.js';
import { buildOf, horseParts } from '../geometry/animal-horse-body.js';
import { gatherPlan, gatherWith } from '../geometry/grid-gather.js';
import { rigHorse } from '../rendering/animal-horse-figure.js';
import { castBeast, horsePose, strideFrames } from './animal-bearing.js';
import { packRunLevel } from './run-pose-atlas.js';
import { packPose, skinArrays, weldOf } from './animal-herd-cast.js';

// ════════════════════════════════════════════════════════════════════════
//  A running herd's horse (motion/herd-run.js moves the herd, rendering/herd-run.js draws it) as the poses it is drawn from: an
//  unsaddled horse standing, at the moments of each of its paces, and through each cue it plays as it runs (a buck, a toss of the
//  head), at each level of detail the herd draws, cast as arrays on a pool's workers or, where there are none, on the page.
//  The full figure for the few nearest the eye is a live horse on its bones; its skins come with the poses, so the page builds
//  none.
// ════════════════════════════════════════════════════════════════════════
const STEP = 1 / 240, // seconds a pose is stepped by while it is cast
  SETTLE = 720, // steps to settle into a pace before a cue begins
  NO_CLOTH = 0x5a3a2e,
  EMPTY_SKIN = { position: new Float32Array(0) };

// A horse's poses through a cue (`poseHorseAction` of motion/horse-action.js) played at `speed` metres a second: settled into
// that pace first, then caught at n even moments of the cue's `seconds`.
function cueFrames(H, kind, speed, seconds, n, cast) {
  const mesh = H.mesh,
    action = { kind, time: 0 },
    frames = [];
  let z = 0,
    t = 0;
  const advance = cue => {
    z += speed * STEP;
    t += STEP;
    mesh.position.set(0, 0, z);
    mesh.updateMatrixWorld(true);
    horsePose(H, STEP, t, speed, null, null, cue);
  };
  H.rig.px = null;
  for (let i = 0; i < SETTLE; i++) advance(null);
  for (let k = 0; k < n; k++) {
    const until = (k / n) * seconds;
    while (action.time + STEP <= until) {
      action.time += STEP;
      advance(action);
    }
    frames.push(cast(H));
  }
  // walked on past the cue's end, so the next cue begins from the pace again
  mesh.position.set(0, 0, 0);
  return frames;
}

/**
 * A running herd's horse cast as arrays, at each level the herd draws: what every pose shares (colours, tags and the triangles'
 * index), the horse standing, each pace's moments with how far one stride carries it, and each cue's moments; and, with
 * `figure`, the skins of the live full figure drawn for the nearest few.
 * @param {object} input
 * @param {string} [input.build='riding'] Its build (`HORSE_BUILDS`, or a world's own row in `options.horseBuilds`).
 * @param {number} input.coat Its coat's colour (sRGB hex); each beast's tint colours it.
 * @param {boolean | number} [input.marked=false] White socks and a blaze, as `rigHorse` gives them.
 * @param {number[][]} input.paces [[speed in metres a second, moments of its stride], ...], slowest first.
 * @param {{ kind: string, speed: number, seconds: number, moments: number }[]} [input.cues] Cues it plays while running.
 * @param {{ skin: number, cell?: number, from: number, most?: number }[]} input.levels Each level of detail: `skin` 0 the
 *   middle skin or 1 the far one, `cell` metres of the grid the far skin is gathered on (none to keep it whole), `from` metres
 *   off beyond which it is drawn, `most` how many it draws at once (the rest go on to the next level).
 * @param {number[]} [input.detail=[1, 0]] The middle and far skins' detail (0 far, 1 between, 2 near).
 * @param {boolean} [input.atlas=false] Pack each level's pace and cue frames into a transferable vertex texture.
 * @param {boolean} [input.figure=false] Also the full figure's skins (`rigHorse`'s parts, near and middle).
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 */
function runArrays(input, options = NO_ANIMAL_OPTIONS) {
  const { build = 'riding', coat, marked = false, paces, cues = [], levels, detail = [1, 0], figure = false } = input,
    H = rigHorse(null, coat, NO_CLOTH, false, build, marked, detail, null, options),
    skins = [H.near, H.far],
    plans = levels.map(l => (l.cell ? gatherPlan(skins[l.skin], l.cell) : null)),
    welds = levels.map((l, i) => (plans[i] ? null : weldOf(skins[l.skin]))),
    // every level of the pose the horse is in now, each skin cast once
    cast = () => {
      const posed = [];
      return levels.map((l, i) => {
        const geo = (posed[l.skin] ??= castBeast(H, skins[l.skin]));
        return plans[i] ? gatherWith(plans[i], geo) : geo;
      });
    };
  H.graze = 0;
  const stand = strideFrames(H, 0, 1, false, cast).frames[0],
    paced = paces.map(([speed, moments]) => {
      const { frames, stride } = strideFrames(H, speed, moments, false, cast);
      return { frames, stride, speed };
    }),
    cued = cues.map(({ kind, speed, seconds, moments }) => ({ kind, seconds, frames: cueFrames(H, kind, speed, seconds, moments, cast) }));
  // Gathered corners in the same cell move together. Match their normals, colours, tags and bone weights too so an
  // indexed draw can reuse a posed vertex without changing a seam or any frame of the completed cast.
  if (input.atlas) {
    for (let i = 0; i < levels.length; i++) {
      if (plans[i]) welds[i] = weldOf(gatherWith(plans[i], skins[levels[i].skin]));
    }
  }
  const out = {
    levels: levels.map((l, k) => ({
      ...skinArrays(null, stand[k], welds[k]),
      stand: packPose(stand[k], welds[k]),
      paces: paced.map(p => ({ frames: p.frames.map(pose => packPose(pose[k], welds[k])), stride: p.stride, speed: p.speed })),
      cues: cued.map(c => ({ kind: c.kind, seconds: c.seconds, frames: c.frames.map(pose => packPose(pose[k], welds[k])) })),
      from: l.from,
      most: l.most ?? Infinity,
    })),
  };
  if (input.atlas) out.levels = out.levels.map(packRunLevel);
  if (figure) out.figure = horseParts(coat, NO_CLOTH, false, buildOf(build, options), 2, marked, options);
  return out;
}

/**
 * The live full figure of a running herd's horse, from the skin `runArrays` cast with `figure`: a horse on its bones, which
 * `horsePose` moves. Figures of one look share one skin: pass the first as `share` to the rest.
 * @param {object} arrays What `runArrays` returned.
 * @param {object} input What it was given (its build, coat and marks).
 * @param {import('three').Material} material The figure's skinned material.
 * @param {import('../geometry/animal-options.js').AnimalKitOptions} [options]
 * @param {{ near: import('three').BufferGeometry } | null} [share] A figure of the same look built before, whose skin it takes.
 */
function runFigure(arrays, input, material, options = NO_ANIMAL_OPTIONS, share = null) {
  const { build = 'riding', coat, marked = false } = input,
    // a skin of no points when one is shared: the figure takes the other's, and nothing is built twice
    H = rigHorse(material, coat, NO_CLOTH, false, build, marked, [2, 2], [share ? EMPTY_SKIN : arrays.figure], options);
  if (share) {
    H.mesh.geometry.dispose();
    H.near = H.far = H.mesh.geometry = share.near;
  }
  return H;
}

export { cueFrames, runArrays, runFigure };
