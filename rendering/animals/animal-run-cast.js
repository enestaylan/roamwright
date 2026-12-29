/**
 * A running herd's horse (motion/herds/herd-run.js moves the herd, rendering/animals/herd-run.js draws it) as the poses it is drawn from: an
 * unsaddled horse standing, at the moments of each of its paces, and through each cue it plays as it runs (a buck, a toss of the
 * head), at each level of detail the herd draws, cast as arrays on a pool's workers or, where there are none, on the page. The full
 * figure for the few nearest the eye is a live horse on its bones; its skins come with the poses, so the page builds none.
 *
 * ```js
 * const cast = atOnce(runWork({ coat: 'shared', paces: [[10, 2]], levels: [{ skin: 1, from: 0 }] }));
 * ```
 *
 * @level place
 * @need a galloping horse baked into poses for a stampede of thousands
 * @module
 */

import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { horseWork } from '../../geometry/animals/animal-horse-body.js';
import { horseBuild } from '../../geometry/animals/horse-breeds.js';
import { gatherPlan, gatherWith } from '../../geometry/land/grid-gather.js';
import { rigHorse } from './animal-horse-figure.js';
import { castBeast, horsePose, strideFrames } from '../../motion/animals/animal-bearing.js';
import { atOnce } from '../../runtime/frames/in-steps.js';
import { packPoseTable } from '../../motion/bodies/pose-table.js';
import { packPoses, skinArrays, weldOf } from './animal-herd-cast.js';

const STEP = 1 / 240, // seconds a pose is stepped by while it is cast
  TURN = 32, // steps between two yields
  SETTLE = 720, // steps to settle into a pace before a cue begins
  // how a herd stands: each one's seed, the clock it is caught at and how far its head is let down, so that they look about, rest one hind
  // leg or the other and swing their tails each its own way
  STANDS = [
    [31, 40, 0],
    [8, 66, 0.3],
    [63, 21, 0],
    [83, 95, 0.12],
    [47, 133, 0],
    [19, 158, 0.5],
  ],
  STAND_SETTLE = 300, // steps of a sixtieth to come to rest in one
  NO_CLOTH = 0x5a3a2e,
  EMPTY_SKIN = { position: new Float32Array(0) };

/**
 * A horse's poses through a cue (`poseHorseAction` of motion/animals/horse-action.js) played at `speed` metres a second: settled into that
 * pace first, then caught at `count` even moments of the cue's `seconds`.
 *
 * @param {object} horse The horse's figure.
 * @param {string} kind The cue (`'rear'` and the like).
 * @param {object} options
 * @param {Function} options.cast Casts it as it stands posed.
 * @returns {Generator<void, object[]>} Its value at the end: the poses.
 */
function* cueFrames(horse, kind, { speed, seconds, count, cast }) {
  const mesh = horse.mesh,
    action = { kind, time: 0 },
    frames = [];
  let z = 0,
    t = 0;
  const advance = cue => {
    z += speed * STEP;
    t += STEP;
    mesh.position.set(0, 0, z);
    mesh.updateMatrixWorld(true);
    horsePose(horse, STEP, t, speed, null, null, cue);
  };
  horse.rig.px = null;
  for (let i = 0; i < SETTLE; i++) {
    if (i % TURN === 0) yield;
    advance(null);
  }
  for (let k = 0; k < count; k++) {
    const until = (k / count) * seconds;
    while (action.time + STEP <= until) {
      action.time += STEP;
      advance(action);
    }
    frames.push(cast(horse));
    yield;
  }
  // walked on past the cue's end, so the next cue begins from the pace again
  mesh.position.set(0, 0, 0);
  return frames;
}

// The horse standing in `n` ways of its own.
function* standFrames(horse, n, cast) {
  const frames = [],
    seed = horse.rig.seed;
  horse.mesh.position.set(0, 0, 0);
  horse.mesh.updateMatrixWorld(true);
  for (const [own, clock, low] of STANDS.slice(0, n)) {
    horse.rig.seed = own;
    horse.rig.px = null;
    horse.rig.v = 0;
    horse.graze = low;
    for (let i = 0; i < STAND_SETTLE; i++) {
      if (i % TURN === 0) yield;
      horsePose(horse, 1 / 60, clock + i / 60, 0);
    }
    frames.push(cast(horse));
  }
  horse.graze = 0;
  horse.rig.seed = seed;
  return frames;
}

/**
 * A running herd's horse cast as arrays, at each level the herd draws: what every pose shares (colours, tags and the triangles'
 * index), the horse standing (`stand`, and `stands` ways of it, the first poses of the table), and as rows of the level's one `table`
 * (motion/bodies/pose-table.js) each pace's moments with how far one stride carries it, and each cue's moments; and, with `figure`, the skins of the live full figure drawn for the nearest few.
 * @param {object} input
 * @param {string} [input.build='horse'] Its build (`HORSE_BUILDS`, or a world's own, told with `defineKind('creature', …)`).
 * @param {number | 'shared'} input.coat Its coat's colour (sRGB hex), which each beast's tint colours; or 'shared', and each beast's tint is a
 *   packed coat (`coatPalette` of geometry/animals/coat-breeds.js).
 * @param {number} [input.figureCoat] The colour of the live full figure's coat, where `coat` is 'shared'.
 * @param {boolean | number} [input.marked=false] White socks and a blaze, as `rigHorse` gives them.
 * @param {number} [input.stands=6] In how many ways it stands, so that a halted herd is no row of copies (six at most).
 * @param {number[][]} input.paces [[speed in metres a second, moments of its stride], ...], slowest first.
 * @param {{ kind: string, speed: number, seconds: number, moments: number }[]} [input.cues] Cues it plays while running.
 * @param {{ skin: number, cell?: number, from: number, most?: number }[]} input.levels Each level of detail: `skin` 0 the
 *   middle skin or 1 the far one, `cell` metres of the grid the far skin is gathered on (none to keep it whole), `from` metres
 *   off beyond which it is drawn, `most` how many it draws at once (the rest go on to the next level).
 * @param {number[]} [input.detail=[1, 0]] The middle and far skins' detail (0 far, 1 between, 2 near).
 * @param {boolean} [input.figure=false] Also the full figure's skins (`rigHorse`'s parts, near and middle).
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 */
function* runWork(input, options = NO_ANIMAL_OPTIONS) {
  const {
      build = 'horse',
      coat,
      marked = false,
      stands = STANDS.length,
      paces,
      cues = [],
      levels,
      detail = [1, 0],
      figure = false,
    } = input,
    parts = [];
  for (const q of new Set(detail))
    parts.push(
      yield* horseWork(coat, { cloth: NO_CLOTH, tack: false, build: horseBuild(build, options), detail: q, marked, kit: options }),
    );
  const horse = rigHorse(null, { hex: coat, cloth: NO_CLOTH, tack: false, build, marked, detail, parts, options }),
    skins = [horse.near, horse.far],
    plans = [],
    welds = [];
  for (const level of levels) {
    plans.push(level.cell ? gatherPlan(skins[level.skin], level.cell) : null);
    yield;
    welds.push(level.cell ? null : weldOf(skins[level.skin]));
    yield;
  }
  // every level of the pose the horse is in now, each skin cast once
  const cast = () => {
    const posed = [];
    return levels.map((l, i) => {
      const geo = (posed[l.skin] ??= castBeast(horse, skins[l.skin]));
      return plans[i] ? gatherWith(plans[i], geo) : geo;
    });
  };
  horse.graze = 0;
  const stood = yield* standFrames(horse, stands, cast),
    paced = [],
    cued = [];
  for (const [speed, moments] of paces) {
    const { frames, stride } = yield* strideFrames(horse, speed, moments, { cast, round: true });
    paced.push({ frames, stride, speed });
  }
  for (const { kind, speed, seconds, moments } of cues)
    cued.push({ kind, seconds, frames: yield* cueFrames(horse, kind, { speed, seconds, count: moments, cast }) });
  // Gathered corners in the same cell move together. Match their normals, colours, tags and bone weights too so an
  // indexed draw can reuse a posed vertex without changing a seam or any frame of the completed cast.
  for (let i = 0; i < levels.length; i++) if (plans[i]) welds[i] = weldOf(gatherWith(plans[i], skins[levels[i].skin]));
  const out = { levels: [] };
  for (const [k, level] of levels.entries()) {
    const weld = welds[k],
      poses = yield* packPoses(stood, k, weld),
      stand = poses[0];
    // each series of moments is a row of the table
    const rows = [];
    for (const { frames, ...series } of [...paced, ...cued]) {
      rows.push({ ...series, first: poses.length, count: frames.length });
      poses.push(...(yield* packPoses(frames, k, weld)));
    }
    yield;
    out.levels.push({
      ...skinArrays(null, stood[0][k], weld),
      stand,
      stands: stood.length,
      table: packPoseTable(poses),
      paces: rows.slice(0, paced.length),
      cues: rows.slice(paced.length),
      from: level.from,
      most: level.most ?? Infinity,
    });
  }
  if (figure)
    out.figure = yield* horseWork(input.figureCoat ?? coat, {
      cloth: NO_CLOTH,
      tack: false,
      build: horseBuild(build, options),
      detail: 2,
      marked,
      kit: options,
    });
  return out;
}

/**
 * The live full figure of a running herd's horse, from the skin `runArrays` cast with `figure`: a horse on its bones, which
 * `horsePose` moves. Figures of one look share one skin: pass the first as `share` to the rest.
 * @param {object} arrays What `runArrays` returned.
 * @param {object} input What it was given (its build, coat and marks).
 * @param {import('three').Material} material The figure's skinned material.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options]
 * @param {{ near: import('three').BufferGeometry } | null} [share] A figure of the same look built before, whose skin it takes.
 */
function runFigure(arrays, input, material, options = NO_ANIMAL_OPTIONS, share = null) {
  const { build = 'horse', marked = false } = input,
    coat = input.figureCoat ?? input.coat,
    // a skin of no points when one is shared: the figure takes the other's, and nothing is built twice
    horse = rigHorse(material, {
      hex: coat,
      cloth: NO_CLOTH,
      tack: false,
      build,
      marked,
      detail: [2, 2],
      parts: [share ? EMPTY_SKIN : arrays.figure],
      options,
    });
  if (share) {
    horse.mesh.geometry.dispose();
    horse.near = horse.far = horse.mesh.geometry = share.near;
  }
  return horse;
}

/**
 * `runWork` done at once.
 *
 * @param {object} input The run's kind, looks and paces, as `runWork` takes them.
 * @param {object} [options] How the beast is built.
 */
const runArrays = (input, options) => atOnce(runWork(input, options));

export { cueFrames, runArrays, runFigure, runWork };
