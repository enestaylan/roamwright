/**
 * Draws a running herd (motion/herds/herd-run.js) of thousands of beasts cheaply: the few nearest the eye as live full figures on their
 * bones, the next nearest from the middle skin's baked poses, and the rest of the herd from the far skin's, gathered light on a
 * grid (rendering/animals/animal-run-cast.js casts them). Each moving beast goes between the poses of its level's table in every frame (motion/herds/pace-step.js).
 *
 * ```js
 * const run = planHerdRun({ seed: 7, centre: [0, 0], count: 30, ring: { inner: 40, depth: 20 }, from: [{ bearing: 0, pull: 1 }], start: 200, haltAt: 30, pace: [10, 13] });
 * const cast = atOnce(runWork({ coat: 'shared', paces: [[11, 2]], levels: [{ skin: 1, from: 0 }] }));
 * const horse = { look: bindRunLook(cast), size: 1, spread: 0.1, figure: null };
 * const herd = createHerdRunRenderer({ run, looks: [horse, horse, horse], material, ground: groundAt }); // mares, stallions, foals
 * scene.add(herd.group);
 * herd.update(12, dt, eye); // the run's second
 * ```
 *
 * @level place
 * @need a stampede: thousands of horses that gallop past the visitor
 * @module
 */

import * as THREE from 'three';
import { placeAt, placement } from '../../geometry/builder/placement.js';
import { SCENE_HORSE_IDLE } from '../../motion/animals/horse-action.js';
import { horsePose } from '../../motion/animals/animal-bearing.js';
import { bakeHerdRunGround, herdRunGroundReader, visitHerdRunLooks } from '../../motion/herds/herd-run-ground.js';
import { HERD_RUN_CUE_KINDS, herdRunAt, herdRunState } from '../../motion/herds/herd-run.js';
import { herdRunLength, herdRunPathAt } from '../../motion/herds/herd-run-path.js';
import { PoseMix } from '../../motion/bodies/pose-mix.js';
import { layPace, paceStep, standsStill, stepPace } from '../../motion/herds/pace-step.js';
import { poseTableMaterials, PosedInstances } from '../bodies/pose-table.js';
import { updateInstanceMirrorBox } from '../mirrors/planar-water-fit.js';
import { herdRunStills } from './herd-run-stills.js';
import { sendPlacedInstances } from '../mirrors/mirror-bounds.js';

const MOVING = 0.15, // metres a second above which a beast is drawn from its paces
  NO_CUE = -1,
  FIRST_ROOM = 32, // instances a batch has room for before it first grows
  KEEP2 = 1.15 * 1.15, // a full figure keeps its beast until it is this much further (squared) than its reach
  MIRROR_PAD = 4; // metres round the instances' places in the mirror's culling box

/** What a herd run is drawn with when a caller gives nothing else. */
export const HERD_RUN_DRAW_DEFAULTS = Object.freeze({
  maxStillJoins: 32, // new standing instances admitted per update, overflow uses the identical baked standing pose
  figures: 6, // live full figures at most
  figureReach: 30, // metres within which a beast may be a full figure
  coarsestFrom: Infinity, // metres beyond which only the coarsest skin is needed
  shadowReach: 160, // metres within which a far-skin beast casts a shadow
  dustRate: 0, // dust callbacks a second over the whole herd (with `onDust`)
  dustSpeed: 5, // metres a second above which a beast throws up dust
  viewMargin: 6, // metres round a beast within which it counts as in view (its shadow falls that far)
});

/**
 * Creates the drawing of one herd run.
 * @param {object} config
 * @param {object} config.run The plan (`planHerdRun`).
 * @param {object[]} config.looks By `HERD_RUN_KIND` (mare, stallion, foal), each `{ look, size, spread, figure, tints }`: the bound look
 *   (`bindRunLook`), the beasts' scale and how much it varies, a maker of a live full figure (`() => H`, `runFigure`) or none, and tints of its
 *   own where they are not the herd's (`tints`).
 * @param {THREE.Material} config.material The instanced herd material (tinted by each instance's colour).
 * @param {(x: number, z: number) => number} [config.ground] Static terrain height for callers baking the profile here.
 * @param {object} [config.groundProfile] Worker-baked tracks from bakeHerdRunGround. The current root heights are in state.y.
 * @param {THREE.Color[]} [config.tints] Each beast's tint, picked by its index, at most 256: colours over the look's own, or packed coats
 *   (`coatPalette` of geometry/animals/coat-breeds.js) over a look cast in `'shared'` coat.
 * @param {number} [config.seed=1] Seed of each beast's tint and scale.
 * @param {number} [config.maxStillJoins] Maximum standing records written per update, at least one.
 * @param {number} [config.figures] Live full figures at most (`HERD_RUN_DRAW_DEFAULTS`).
 * @param {number} [config.figureReach] Metres within which a beast may be a full figure.
 * @param {number} [config.coarsestFrom] Metres beyond which moving and standing beasts use the coarsest level.
 * @param {number} [config.shadowReach] Metres within which a far-skin beast casts a shadow.
 * @param {(x: number, y: number, z: number, speed: number, yaw: number, seen: number) => void} [config.onDust] Called for
 *   running beasts in turn, `dustRate` times a second over the herd, with `seen` the squared metres from the eye: the world
 *   throws up its dust there.
 * @param {number} [config.dustRate] Dust callbacks a second.
 * @param {number} [config.dustSpeed] Metres a second above which a beast throws up dust.
 * @param {number} [config.viewMargin] Metres round a beast within which it counts as in view, when `update` is given a view.
 * A beast standing still (halted, its ground read, no cue) is written once into a still mesh of its level, in one of its skin's
 * ways of standing, and left there, so a halted herd costs only the check that each still stands; it leaves on moving, a cue, a change of level or the view.
 * @returns {{ group: THREE.Group, state: object, update: (t: number, dt: number, eye: { x: number, y?: number, z: number }, view?: THREE.Frustum) => void,
 *   dispose: () => void, figuresShown: () => number, prepareFigures: () => void }}
 */
export function createHerdRunRenderer(config) {
  const settings = { ...HERD_RUN_DRAW_DEFAULTS, ...config },
    { run, looks, material } = settings,
    herdTints = settings.tints ?? [new THREE.Color(1, 1, 1)],
    tintsOf = looks.map(L => L.tints ?? herdTints),
    group = new THREE.Group(),
    state = herdRunState(run),
    n = run.count,
    scale = new Float32Array(n),
    tintOf = new Uint8Array(n),
    standOf = new Uint8Array(n),
    profile = herdRunGroundReader(settings.groundProfile ?? bakeHerdRunGround(run, settings.ground, looks, settings.seed), n),
    { y, pitch: tip } = profile,
    settled = new Uint8Array(n), // halted with its ground and slope read
    figureOf = new Int16Array(n).fill(-1), // the full figure a beast is drawn as, or -1
    prevLevel = new Int8Array(n).fill(-1), // last drawn baked LOD level per beast for hysteresis
    place = placement(),
    steps = Array.from({ length: n }, paceStep),
    gait = { speed: 0, travel: 0, size: 1, act: NO_CUE, along: 0 },
    mix = new PoseMix();
  let clock = 0; // the run's, at this frame
  group.name = 'herd run';
  const population = new Map();
  state.y = y;
  visitHerdRunLooks(run, looks, settings.seed ?? 1, (i, size, tint) => {
    const look = looks[run.kind[i]].look;
    population.set(look, (population.get(look) ?? 0) + 1);
    scale[i] = size;
    tintOf[i] = Math.floor(tint * tintsOf[run.kind[i]].length);
    standOf[i] = (i * 7 + (i >> 3)) % look.levels[0].stands;
  });

  const drawn = new Map(),
    allMeshes = [];
  function movingMesh(level, materials, room) {
    const mesh = new PosedInstances(level.stand, materials, room);
    mesh.receiveShadow = true;
    mesh.visible = false; // until something is placed in it
    mesh.userData.warmWhenEmpty = true;
    mesh.name = 'herd run';
    group.add(mesh);
    return mesh;
  }
  const stills = herdRunStills(run, group),
    stillLevels = [],
    joinLimit = Math.max(1, Math.floor(settings.maxStillJoins));
  const drawing = looks.map(row => {
    if (drawn.has(row.look)) return drawn.get(row.look);
    const levels = row.look.levels.map((level, k) => {
      const far = k > 0,
        // A distant view can put this look's whole population into one draw, then its standing draw as the ranks stop.
        room =
          Number.isFinite(settings.coarsestFrom) && k === row.look.levels.length - 1
            ? Math.max(1, population.get(row.look) ?? 0)
            : FIRST_ROOM,
        materials = poseTableMaterials(material, level.table),
        moving = movingMesh(level, materials, room),
        slot = allMeshes.push(moving) - 1;
      return {
        body: level,
        materials,
        moving,
        slot,
        // standing still, in meshes of their own that keep what was placed in them from frame to frame
        still: [
          stills.add(level.stand, materials, !far, room),
          ...(far
            ? [stills.add(level.stand, materials, true, Number.isFinite(settings.coarsestFrom) ? Math.min(room, 512) : FIRST_ROOM)]
            : []),
        ],
        near: k === 0,
        kind: {
          paces: level.paces,
          upTo: level.upTo,
          still: MOVING,
          // a cue by its number in HERD_RUN_CUE
          acts: HERD_RUN_CUE_KINDS.map(kind => level.cues.find(cue => cue.kind === kind) ?? null),
        },
        from2: level.from * level.from,
        most: level.most,
        drawn: 0,
      };
    });
    for (const level of levels) for (const id of level.still) stillLevels[id] = level;
    const entry = { levels };
    drawn.set(row.look, entry);
    return entry;
  });
  // Growth preserves the beasts already placed in this frame and their shadow membership.
  function growMoving(level) {
    const old = level.moving,
      mesh = movingMesh(level.body, level.materials, old.instanceMatrix.count * 2);
    mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    mesh.instanceColor.array.set(old.instanceColor.array);
    mesh.mixes.array.set(old.mixes.array);
    mesh.castShadow = old.castShadow;
    mesh.count = old.count;
    old.removeFromParent();
    old.dispose();
    return (allMeshes[level.slot] = level.moving = mesh);
  }

  // The live full figures, built when first needed: each slot keeps a figure of each look it has drawn, and the beast it draws.
  const figures = [];
  for (let k = 0; k < settings.figures; k++) figures.push({ byLook: new Map(), H: null, beast: -1, cue: { kind: 'idle', time: 0 } });
  const shared = new Map(), // one skin for each look's figures
    spare = new Map(); // a look's figure built ahead (`prepareFigures`), not yet in a slot
  function releaseFigure(i) {
    const slot = figureOf[i];
    if (slot < 0) return;
    figures[slot].beast = -1;
    figureOf[i] = -1;
  }
  function figureFor(slot, kind) {
    const look = looks[kind];
    if (!look.figure) return null;
    let figure = slot.byLook.get(look.look);
    if (!figure) {
      figure = spare.get(look.look) ?? look.figure(shared.get(look.look) ?? null);
      spare.delete(look.look);
      if (!shared.has(look.look)) shared.set(look.look, figure);
      if (!figure.mesh.parent) group.add(figure.mesh);
      slot.byLook.set(look.look, figure);
    }
    if (slot.H && slot.H !== figure) slot.H.mesh.visible = false;
    slot.H = figure;
    return figure;
  }
  // Defer drawing the few nearest candidates until we know which live slots win (closer beasts evict farther held ones
  // using a hysteresis-weighted score so nobody flickers at the boundary and no beast is drawn twice on the handover frame).
  const candidates = new Int32Array(settings.figures),
    candidateSeen = new Float64Array(settings.figures),
    candidateScore = new Float64Array(settings.figures);
  let candidateCount = 0;
  const offer = (i, seen, score) => {
    if (candidateCount < settings.figures) {
      candidates[candidateCount] = i;
      candidateSeen[candidateCount] = seen;
      candidateScore[candidateCount++] = score;
      return;
    }
    let worst = 0;
    for (let k = 1; k < candidateCount; k++) if (candidateScore[k] > candidateScore[worst]) worst = k;
    if (score < candidateScore[worst]) {
      const displaced = candidates[worst];
      releaseFigure(displaced);
      drawInstance(displaced, candidateSeen[worst], state.speed[displaced]);
      candidates[worst] = i;
      candidateSeen[worst] = seen;
      candidateScore[worst] = score;
    } else {
      releaseFigure(i);
      drawInstance(i, seen, state.speed[i]);
    }
  };

  let dustCursor = 0,
    dustOwed = 0;
  const reach2 = settings.figureReach * settings.figureReach,
    coarsest2 = settings.coarsestFrom * settings.coarsestFrom,
    shadow2 = settings.shadowReach * settings.shadowReach;

  // The same placement is used on both sides of the handover.
  function placementOf(i) {
    place.x = state.x[i];
    place.y = y[i];
    place.z = state.z[i];
    place.s = scale[i];
    place.ry = state.yaw[i];
    place.rx = tip[i];
    return place;
  }
  function placeBeast(i, level, casts, tint) {
    let mesh = level.moving;
    if (mesh.count === mesh.instanceMatrix.count) mesh = growMoving(level);
    mesh.setMix(mesh.count, mix, casts);
    if (casts) mesh.castShadow = true;
    placeAt(mesh.instanceMatrix.array, mesh.count * 16, placementOf(i));
    mesh.setColorAt(mesh.count++, tint);
  }
  const tintFor = i => tintsOf[run.kind[i]][tintOf[i]],
    standFor = i => standOf[i]; // the frame of the way it stands
  // The run owns its final poses. Prepare standing buffers before the first frame, even for beasts on a mother's flank.
  stills.reserve(
    i => drawing[run.kind[i]].levels,
    i => {
      herdRunPathAt(run, i, herdRunLength(run, i), state);
      profile.read(i, Infinity);
      return placementOf(i);
    },
    tintFor,
    standFor,
  );
  // The public playback state starts empty. Reuse its position arrays as scratch for preparing the reservations.
  for (const axis of [state.x, state.z, state.yaw, y]) axis.fill(0);
  function waitStanding(i, id) {
    mix.begin().add(standOf[i], 1);
    placeBeast(i, stillLevels[id], stills.meshes[id].castShadow, tintFor(i));
  }

  // A beast outside the view given to `update` (a frustum, its margin round it) is not placed: a herd spread over a valley
  // draws only what the camera can see, so a shot of something else costs its vertices nothing.
  const inView = new THREE.Sphere(new THREE.Vector3(), settings.viewMargin);
  function update(t, dt, eye, view = null) {
    herdRunAt(run, t, state);
    clock = t;
    for (const mesh of allMeshes) {
      mesh.count = 0;
      mesh.castShadow = false;
    }
    for (const entry of drawing) for (const level of entry.levels) level.drawn = 0;
    candidateCount = 0;
    const ex = eye.x,
      ez = eye.z;
    for (let i = 0; i < n; i++) {
      if (!state.shown[i]) {
        releaseFigure(i);
        stills.leave(i);
        prevLevel[i] = -1;
        continue;
      }
      const x = state.x[i],
        z = state.z[i],
        speed = state.speed[i];
      if (!settled[i] || !state.halted[i]) {
        profile.read(i, state.halted[i] ? Infinity : state.travel[i] - run.phase[i]);
        settled[i] = state.halted[i];
      }
      if (view) {
        inView.center.set(x, y[i] + 1, z);
        if (!view.intersectsSphere(inView)) {
          releaseFigure(i);
          stills.leave(i);
          prevLevel[i] = -1;
          continue;
        }
      }
      const dx = x - ex,
        dz = z - ez,
        dy = eye.y == null ? 0 : y[i] - eye.y,
        seen = dx * dx + dz * dz + dy * dy,
        held = figureOf[i] >= 0;
      // The nearest visible beasts win the live full figures; currently held ones get a hysteresis advantage so none flickers,
      // while closer beasts still evict farther held ones.
      if (figures.length && looks[run.kind[i]].figure && seen < (held ? reach2 * KEEP2 : reach2)) {
        offer(i, seen, held ? seen / KEEP2 : seen);
      } else {
        if (held) releaseFigure(i);
        drawInstance(i, seen, speed);
      }
    }
    poseFigures(t, dt);
    stills.join(joinLimit, placementOf, tintFor, standFor, waitStanding, MIRROR_PAD);
    for (const H of spare.values()) H.mesh.visible = false;
    for (let k = 0; k < allMeshes.length; k++) {
      const mesh = allMeshes[k];
      if (mesh.count) {
        mesh.sendMixes();
        updateInstanceMirrorBox(mesh, mesh.count, MIRROR_PAD);
      }
      sendPlacedInstances(mesh);
    }
    for (const mesh of stills.meshes) mesh.flush();
    throwDust(dt, ex, ez);
  }

  // Beast i drawn from the baked poses of the level its distance and the levels' caps give it.
  function drawInstance(i, seen, speed) {
    const entry = drawing[run.kind[i]],
      levels = entry.levels,
      last = levels.length - 1,
      prev = prevLevel[i];
    let k = last;
    while (k > 0 && seen < coarsest2) {
      const bound = prev >= 0 && prev < k ? levels[k].from2 * KEEP2 : levels[k].from2;
      if (seen < bound) k--;
      else break;
    }
    while (k < last && levels[k].drawn >= levels[k].most) k++;
    prevLevel[i] = k;
    const level = levels[k];
    level.drawn++;
    const which = k > 0 && seen < shadow2 ? 1 : 0,
      step = steps[i],
      cue = state.cue[i];
    gait.speed = speed;
    gait.travel = state.travel[i];
    gait.size = scale[i];
    gait.act = cue && level.kind.acts[cue] ? cue : NO_CUE;
    gait.along = cue && level.kind.acts[cue] ? state.cueTime[i] / level.kind.acts[cue].seconds : 0;
    stepPace(step, clock, gait, level.kind);
    if (settled[i] && speed === 0 && gait.act === NO_CUE && standsStill(step)) {
      stills.request(i, level.still[which]);
      return;
    }
    layPace(step, level.kind, standOf[i], mix, level.near);
    placeBeast(i, level, k === 0 || which === 1, tintFor(i));
    stills.leave(i);
  }

  // Free slots take the nearest candidates; each figure is set where its beast is and posed on its bones.
  let hoofX, hoofY, hoofZ, gradeX, gradeZ;
  const hoofGround = (x, z) => hoofY + (x - hoofX) * gradeX + (z - hoofZ) * gradeZ;
  function poseFigures(t, dt) {
    for (let candidate = 0; candidate < candidateCount; candidate++) {
      const i = candidates[candidate];
      prevLevel[i] = -1;
      if (figureOf[i] >= 0) continue; // already holds a live figure slot from the previous frame
      let slot = -1;
      for (let k = 0; k < figures.length && slot < 0; k++) if (figures[k].beast < 0) slot = k;
      const figure = slot < 0 ? null : figureFor(figures[slot], run.kind[i]);
      if (!figure) {
        drawInstance(i, candidateSeen[candidate], state.speed[i]);
        continue;
      }
      stills.leave(i);
      figures[slot].beast = i;
      figureOf[i] = slot;
      figure.rig.px = null; // put down somewhere new: its feet go with it,
      figure.rig.v = state.speed[i] / scale[i]; // and it is already going at the beast's pace (in its own body's units)
    }
    for (let k = 0; k < figures.length; k++) {
      const slot = figures[k],
        i = slot.beast;
      if (!slot.H) continue;
      slot.H.mesh.visible = i >= 0;
      if (i < 0) continue;
      const mesh = slot.H.mesh,
        cue = state.cue[i];
      mesh.position.set(state.x[i], y[i], state.z[i]);
      mesh.rotation.set(0, state.yaw[i], 0);
      mesh.scale.setScalar(scale[i]);
      mesh.updateMatrixWorld(true);
      let action = SCENE_HORSE_IDLE;
      if (cue) {
        slot.cue.kind = HERD_RUN_CUE_KINDS[cue];
        slot.cue.time = state.cueTime[i];
        action = slot.cue;
      }
      const sin = Math.sin(state.yaw[i]),
        cos = Math.cos(state.yaw[i]),
        along = -Math.tan(tip[i] / 0.8),
        across = Math.tan(profile.bank[i]);
      hoofX = state.x[i];
      hoofY = y[i];
      hoofZ = state.z[i];
      gradeX = along * sin + across * cos;
      gradeZ = along * cos - across * sin;
      horsePose(slot.H, dt, t, state.speed[i], null, hoofGround, action);
    }
  }

  // Dust from running beasts in turn, so the whole herd throws it up over a few seconds without a cost per beast each frame.
  function throwDust(dt, ex, ez) {
    if (!settings.onDust || !settings.dustRate) return;
    dustOwed += settings.dustRate * dt;
    let tries = 0;
    while (dustOwed >= 1 && tries++ < n) {
      dustCursor = (dustCursor + 97) % n; // a stride prime to most herds, so neighbours are not taken together
      const i = dustCursor;
      if (!state.shown[i] || state.speed[i] < settings.dustSpeed) continue;
      dustOwed -= 1;
      const dx = state.x[i] - ex,
        dz = state.z[i] - ez;
      settings.onDust(state.x[i], y[i], state.z[i], state.speed[i], state.yaw[i], dx * dx + dz * dz);
    }
    if (tries >= n) dustOwed = 0; // nothing running: owe nothing
  }

  function dispose() {
    for (const mesh of allMeshes) {
      mesh.material.dispose();
      mesh.customDepthMaterial.dispose();
      mesh.customDistanceMaterial.dispose();
    }
    for (const mesh of [...allMeshes, ...stills.meshes]) {
      mesh.removeFromParent();
      mesh.dispose();
    }
    for (const slot of figures) for (const H of slot.byLook.values()) H.mesh.removeFromParent();
    group.removeFromParent();
  }

  // One figure of each look built ahead and shown in the group, so that its skin and program are ready before the herd is seen
  // (a caller warms the group's programs after this); the first update hides those not in use.
  function prepareFigures() {
    for (const look of looks) {
      if (!look.figure || shared.has(look.look)) continue;
      const figure = look.figure(null);
      shared.set(look.look, figure);
      spare.set(look.look, figure);
      group.add(figure.mesh);
    }
  }

  const figuresShown = () => figures.reduce((count, slot) => count + (slot.beast >= 0 ? 1 : 0), 0);
  return { group, state, update, dispose, figuresShown, prepareFigures };
}
