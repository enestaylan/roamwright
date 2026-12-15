/**
 * Draws a running herd (motion/herd-run.js) of thousands of beasts cheaply: the few nearest the eye as live full figures on their
 * bones, the next nearest from the middle skin's baked poses, and the rest of the herd from the far skin's, gathered light on a
 * grid (motion/animal-run-cast.js casts them). Each moving beast reads its pose from its level's vertex texture.
 * @module
 */

import * as THREE from 'three';
import { placeAt, placement } from '../geometry/placement.js';
import { SCENE_HORSE_IDLE } from '../motion/horse-action.js';
import { horsePose } from '../motion/animal-bearing.js';
import { bakeHerdRunGround, herdRunGroundReader, visitHerdRunLooks } from '../motion/herd-run-ground.js';
import { HERD_RUN_CUE_KINDS, herdRunAt, herdRunLength, herdRunPathAt, herdRunState } from '../motion/herd-run.js';
import { disposeRunFrames, runFrameGeometry, runPoseMaterials } from './herd-run-poses.js';
import { updateInstanceMirrorBox } from './planar-water-fit.js';
import { herdRunStills } from './herd-run-stills.js';
import { sendPlacedInstances } from './mirror-bounds.js';

export { bindRunLook } from './herd-run-poses.js';

const MOVING = 0.15, // metres a second above which a beast is drawn from its paces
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

// An instanced herd batch, with room for `room` instances, hidden until something is placed in it.
function poseMesh(geo, material, room, casts) {
  const mesh = new THREE.InstancedMesh(geo, material, room);
  mesh.frustumCulled = false; // a herd spreads far past its pose's bounds
  mesh.castShadow = casts;
  mesh.receiveShadow = true;
  mesh.count = 0;
  mesh.visible = false;
  mesh.userData.warmWhenEmpty = true;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, new THREE.Color(1, 1, 1));
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.name = casts ? 'herd run' : 'herd run unshadowed';
  return mesh;
}

/**
 * Creates the drawing of one herd run.
 * @param {object} config
 * @param {object} config.run The plan (`planHerdRun`).
 * @param {object[]} config.looks By `HERD_RUN_KIND` (mare, stallion, foal), each `{ look, size, spread, figure }`: the bound look
 *   (`bindRunLook`), the beasts' scale and how much it varies, and a maker of a live full figure (`() => H`, `runFigure`) or none.
 * @param {THREE.Material} config.material The instanced herd material (tinted by each instance's colour).
 * @param {(x: number, z: number) => number} [config.ground] Static terrain height for callers baking the profile here.
 * @param {object} [config.groundProfile] Worker-baked tracks from bakeHerdRunGround. The current root heights are in state.y.
 * @param {THREE.Color[]} [config.tints] Each beast's tint, picked by its index.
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
 * A beast standing still (halted, its ground read, no cue) is written once into a still mesh of its level and left there,
 * so a halted herd costs only the check that each still stands; it leaves on moving, a cue, a change of level or the view.
 * @returns {{ group: THREE.Group, state: object, update: (t: number, dt: number, eye: { x: number, y?: number, z: number }, view?: THREE.Frustum) => void,
 *   dispose: () => void, figuresShown: () => number, prepareFigures: () => void }}
 */
export function createHerdRunRenderer(config) {
  const o = { ...HERD_RUN_DRAW_DEFAULTS, ...config },
    { run, looks, material } = o,
    tints = o.tints ?? [new THREE.Color(1, 1, 1)],
    group = new THREE.Group(),
    state = herdRunState(run),
    n = run.count,
    scale = new Float32Array(n),
    tintOf = new Uint8Array(n),
    profile = herdRunGroundReader(o.groundProfile ?? bakeHerdRunGround(run, o.ground, looks, o.seed), n),
    { y, pitch: tip } = profile,
    settled = new Uint8Array(n), // halted with its ground and slope read
    figureOf = new Int16Array(n).fill(-1), // the full figure a beast is drawn as, or -1
    place = placement();
  group.name = 'herd run';
  const population = new Map();
  state.y = y;
  visitHerdRunLooks(run, looks, o.seed ?? 1, (i, size, tint) => {
    const look = looks[run.kind[i]].look;
    population.set(look, (population.get(look) ?? 0) + 1);
    scale[i] = size;
    tintOf[i] = Math.floor(tint * tints.length);
  });

  const drawn = new Map(),
    allMeshes = [];
  function movingMesh(level, materials, room) {
    const mesh = poseMesh(runFrameGeometry(level.stand, room), materials.surface, room, false);
    mesh.customDepthMaterial = materials.depth;
    mesh.customDistanceMaterial = materials.distance;
    group.add(mesh);
    return mesh;
  }
  const stills = herdRunStills(run, group, material),
    stillLevels = [],
    joinLimit = Math.max(1, Math.floor(o.maxStillJoins));
  const drawing = looks.map(L => {
    if (drawn.has(L.look)) return drawn.get(L.look);
    const levels = L.look.levels.map((level, k) => {
      const far = k > 0,
        // A distant view can put this look's whole population into one draw, then its standing draw as the ranks stop.
        room = Number.isFinite(o.coarsestFrom) && k === L.look.levels.length - 1 ? Math.max(1, population.get(L.look) ?? 0) : FIRST_ROOM,
        materials = runPoseMaterials(material, level),
        moving = movingMesh(level, materials, room),
        slot = allMeshes.push(moving) - 1;
      return {
        body: level,
        materials,
        moving,
        slot,
        // standing still, in meshes of their own that keep what was placed in them from frame to frame
        still: [
          stills.add(level.stand, !far, room),
          ...(far ? [stills.add(level.stand, true, Number.isFinite(o.coarsestFrom) ? Math.min(room, 512) : FIRST_ROOM)] : []),
        ],
        paces: level.paces,
        upTo: level.upTo,
        cues: level.cues,
        from2: level.from * level.from,
        most: level.most,
        drawn: 0,
      };
    });
    // a cue by its number in HERD_RUN_CUE, at each level
    for (const level of levels) {
      level.byCue = HERD_RUN_CUE_KINDS.map(kind => level.cues.find(c => c.kind === kind) ?? null);
      for (const id of level.still) stillLevels[id] = level;
    }
    const entry = { levels };
    drawn.set(L.look, entry);
    return entry;
  });
  // Growth preserves the beasts already placed in this frame and their shadow membership.
  function growMoving(level) {
    const old = level.moving,
      mesh = movingMesh(level.body, level.materials, old.instanceMatrix.count * 2);
    mesh.instanceMatrix.array.set(old.instanceMatrix.array);
    mesh.instanceColor.array.set(old.instanceColor.array);
    mesh.geometry.attributes.runFrame.array.set(old.geometry.attributes.runFrame.array);
    mesh.castShadow = old.castShadow;
    mesh.count = old.count;
    old.removeFromParent();
    disposeRunFrames(old.geometry);
    old.dispose();
    return (allMeshes[level.slot] = level.moving = mesh);
  }

  // The live full figures, built when first needed: each slot keeps a figure of each look it has drawn, and the beast it draws.
  const figures = [];
  for (let k = 0; k < o.figures; k++) figures.push({ byLook: new Map(), H: null, beast: -1, cue: { kind: 'idle', time: 0 } });
  const shared = new Map(), // one skin for each look's figures
    spare = new Map(); // a look's figure built ahead (`prepareFigures`), not yet in a slot
  function releaseFigure(i) {
    const slot = figureOf[i];
    if (slot < 0) return;
    figures[slot].beast = -1;
    figureOf[i] = -1;
  }
  function figureFor(slot, kind) {
    const L = looks[kind];
    if (!L.figure) return null;
    let H = slot.byLook.get(L.look);
    if (!H) {
      H = spare.get(L.look) ?? L.figure(shared.get(L.look) ?? null);
      spare.delete(L.look);
      if (!shared.has(L.look)) shared.set(L.look, H);
      if (!H.mesh.parent) group.add(H.mesh);
      slot.byLook.set(L.look, H);
    }
    if (slot.H && slot.H !== H) slot.H.mesh.visible = false;
    slot.H = H;
    return H;
  }
  // Defer drawing the few nearest candidates until we know which live slots are free. Otherwise a beast is
  // drawn twice on the frame it becomes a full figure, including on a cut straight to the standing ranks.
  const candidates = new Int32Array(o.figures),
    candidateSeen = new Float64Array(o.figures);
  let candidateCount = 0;
  const offer = (i, seen) => {
    if (candidateCount < o.figures) {
      candidates[candidateCount] = i;
      candidateSeen[candidateCount++] = seen;
      return;
    }
    let worst = 0;
    for (let k = 1; k < candidateCount; k++) if (candidateSeen[k] > candidateSeen[worst]) worst = k;
    if (seen < candidateSeen[worst]) {
      const displaced = candidates[worst];
      drawInstance(displaced, candidateSeen[worst], state.speed[displaced]);
      candidates[worst] = i;
      candidateSeen[worst] = seen;
    } else drawInstance(i, seen, state.speed[i]);
  };

  let dustCursor = 0,
    dustOwed = 0;
  const reach2 = o.figureReach * o.figureReach,
    coarsest2 = o.coarsestFrom * o.coarsestFrom,
    shadow2 = o.shadowReach * o.shadowReach;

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
  function placeBeast(i, level, frame, casts, tint) {
    let mesh = level.moving;
    if (mesh.count === mesh.instanceMatrix.count) mesh = growMoving(level);
    mesh.geometry.attributes.runFrame.array[mesh.count] = casts ? frame : -1 - frame;
    if (casts) mesh.castShadow = true;
    placeAt(mesh.instanceMatrix.array, mesh.count * 16, placementOf(i));
    mesh.setColorAt(mesh.count++, tint);
  }
  const tintFor = i => tints[tintOf[i]];
  // The run owns its final poses. Prepare standing buffers before the first frame, even for beasts on a mother's flank.
  stills.reserve(
    i => drawing[run.kind[i]].levels,
    i => {
      herdRunPathAt(run, i, herdRunLength(run, i), state);
      profile.read(i, Infinity);
      return placementOf(i);
    },
    tintFor,
  );
  // The public playback state starts empty. Reuse its position arrays as scratch for preparing the reservations.
  for (const axis of [state.x, state.z, state.yaw, y]) axis.fill(0);
  function waitStanding(i, id) {
    placeBeast(i, stillLevels[id], 0, stills.meshes[id].castShadow, tintFor(i));
  }

  // A beast outside the view given to `update` (a frustum, its margin round it) is not placed: a herd spread over a valley
  // draws only what the camera can see, so a shot of something else costs its vertices nothing.
  const inView = new THREE.Sphere(new THREE.Vector3(), o.viewMargin);
  function update(t, dt, eye, view = null) {
    herdRunAt(run, t, state);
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
        continue;
      }
      const x = state.x[i],
        z = state.z[i],
        speed = state.speed[i];
      if (!settled[i] || !state.halted[i]) {
        profile.read(i, state.halted[i] ? Infinity : state.travel[i] - run.phase[i]);
        settled[i] = state.halted[i];
      }
      const dx = x - ex,
        dz = z - ez,
        dy = eye.y == null ? 0 : y[i] - eye.y,
        seen = dx * dx + dz * dz + dy * dy;
      // a beast drawn as a full figure keeps it while near; others nearest the eye are offered a free one
      if (figureOf[i] >= 0) {
        if (seen < reach2 * KEEP2) continue;
        releaseFigure(i);
      }
      if (view) {
        inView.center.set(x, y[i] + 1, z);
        if (!view.intersectsSphere(inView)) {
          stills.leave(i);
          continue;
        }
      }
      if (figures.length && seen < reach2 && looks[run.kind[i]].figure) offer(i, seen);
      else drawInstance(i, seen, speed);
    }
    poseFigures(t, dt);
    stills.join(joinLimit, placementOf, tintFor, waitStanding, MIRROR_PAD);
    for (const H of spare.values()) H.mesh.visible = false;
    for (let k = 0; k < allMeshes.length; k++) {
      const mesh = allMeshes[k];
      if (mesh.count) {
        const frames = mesh.geometry.attributes.runFrame;
        frames.clearUpdateRanges();
        frames.addUpdateRange(0, mesh.count);
        frames.needsUpdate = true;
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
      last = levels.length - 1;
    let k = last;
    while (k > 0 && seen < coarsest2 && seen < levels[k].from2) k--;
    while (k < last && levels[k].drawn >= levels[k].most) k++;
    const level = levels[k];
    level.drawn++;
    const which = k > 0 && seen < shadow2 ? 1 : 0,
      cue = state.cue[i] ? level.byCue[state.cue[i]] : null,
      tint = tints[tintOf[i]];
    if (cue) {
      const frame = Math.min(cue.frames.length - 1, Math.floor((state.cueTime[i] / cue.seconds) * cue.frames.length));
      placeBeast(i, level, cue.frames[frame], k === 0 || which === 1, tint);
    } else if (speed > MOVING) {
      let p = 0;
      while (p < level.paces.length - 1 && speed > level.upTo[p]) p++;
      const pace = level.paces[p],
        strides = state.travel[i] / (pace.stride * scale[i]);
      placeBeast(i, level, pace.frames[Math.floor((strides - Math.floor(strides)) * pace.frames.length)], k === 0 || which === 1, tint);
    } else if (settled[i] && speed === 0) {
      stills.request(i, level.still[which]);
      return;
    } else placeBeast(i, level, 0, k === 0 || which === 1, tint);
    stills.leave(i);
  }

  // Free slots take the nearest candidates; each figure is set where its beast is and posed on its bones.
  let hoofX, hoofY, hoofZ, gradeX, gradeZ;
  const hoofGround = (x, z) => hoofY + (x - hoofX) * gradeX + (z - hoofZ) * gradeZ;
  function poseFigures(t, dt) {
    for (let c = 0; c < candidateCount; c++) {
      let slot = -1;
      for (let k = 0; k < figures.length && slot < 0; k++) if (figures[k].beast < 0) slot = k;
      const i = candidates[c],
        H = slot < 0 ? null : figureFor(figures[slot], run.kind[i]);
      if (!H) {
        drawInstance(i, candidateSeen[c], state.speed[i]);
        continue;
      }
      stills.leave(i);
      figures[slot].beast = i;
      figureOf[i] = slot;
      H.rig.px = null; // put down somewhere new: its feet go with it,
      H.rig.v = state.speed[i] / scale[i]; // and it is already going at the beast's pace (in its own body's units)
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
    if (!o.onDust || !o.dustRate) return;
    dustOwed += o.dustRate * dt;
    let tries = 0;
    while (dustOwed >= 1 && tries++ < n) {
      dustCursor = (dustCursor + 97) % n; // a stride prime to most herds, so neighbours are not taken together
      const i = dustCursor;
      if (!state.shown[i] || state.speed[i] < o.dustSpeed) continue;
      dustOwed -= 1;
      const dx = state.x[i] - ex,
        dz = state.z[i] - ez;
      o.onDust(state.x[i], y[i], state.z[i], state.speed[i], state.yaw[i], dx * dx + dz * dz);
    }
    if (tries >= n) dustOwed = 0; // nothing running: owe nothing
  }

  function dispose() {
    for (const mesh of allMeshes) {
      disposeRunFrames(mesh.geometry);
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
    for (const L of looks) {
      if (!L.figure || shared.has(L.look)) continue;
      const H = L.figure(null);
      shared.set(L.look, H);
      spare.set(L.look, H);
      group.add(H.mesh);
    }
  }

  const figuresShown = () => figures.reduce((count, slot) => count + (slot.beast >= 0 ? 1 : 0), 0);
  return { group, state, update, dispose, figuresShown, prepareFigures };
}
