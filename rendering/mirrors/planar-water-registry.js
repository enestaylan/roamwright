/**
 * Water-body registration and reflection-owner selection for planar reflection.
 * Kept apart from the render pass so a space can release its own candidates cleanly.
 *
 * @level world
 * @module
 */
import { distanceToBounds, normalizePairArray, resolveWaterBody, smoothStep } from './planar-reflection-options.js';

const IN_FRONT = 0.05,
  SAMPLE_NDC_LIMIT = 1.08,
  MIN_CAMERA_CLEARANCE = 0.25,
  LOS_CLEARANCE = 0.35,
  LOS_FRACTIONS = [0.18, 0.34, 0.5, 0.66, 0.82],
  // A sample as near as LOS_NEAR (metres) has the ground read along its own line at the fractions above. Farther, what
  // hides it is ground near the eye higher than the line to it, and a share of a far sample's distance left the first read
  // hundreds of metres out, past a hill beside the eye: so the ground is read along its bearing from LOS_FIRST metres out,
  // each read LOS_GROWTH times as far, up to the sample, once a frame for every sample that shares the bearing (one of
  // LOS_BEARINGS round the compass, a degree wide).
  LOS_NEAR = 120,
  LOS_BEARINGS = 360,
  LOS_FIRST = 10,
  LOS_GROWTH = 1.5,
  LOS_STEPS = 16,
  // The least of the view (a share, 0 to 1) water must cover to be looked for. Under it the pass would cost its frame for
  // a patch of a few hundred pixels at the edge of a wide picture.
  LEAST_COVERAGE = 1e-4;
const LOS_DISTANCES = Float64Array.from({ length: LOS_STEPS }, (_, step) => LOS_FIRST * LOS_GROWTH ** step);

/**
 * Create the registry and current-view owner picker for one shared planar reflection pass.
 *
 * @param {object} options
 * @param {object} options.opts Resolved planar-reflection options.
 * @param {object[]} options.bodies Registered water-body records, shared with the render pass.
 * @param {object} options.mirror Shared reflection state and owner fields.
 * @param {THREE.Camera} options.camera Viewer camera.
 * @param {THREE.Vector3} options.forward Scratch forward vector reused between selections.
 * @returns {object} Registration, release, cell preparation and owner-selection functions.
 */
export function createWaterRegistry({ opts, bodies, mirror, camera, forward }) {
  const { hysteresis } = opts;
  // This frame's ground along each bearing, how far along it has been read, and for which frame and body id. The id, not
  // the body itself, lets an unregistered body's samples, uniforms and cells be released.
  const horizon = new Float64Array(LOS_BEARINGS * LOS_STEPS),
    horizonSteps = new Int32Array(LOS_BEARINGS),
    horizonFrame = new Int32Array(LOS_BEARINGS).fill(-1),
    horizonBodyId = new Array(LOS_BEARINGS).fill(null);
  let frame = 0;

  function ensureBodySamples(body) {
    if (!body._samples) {
      const raw = typeof body.samplePoints === 'function' ? body.samplePoints() : body.samplePoints;
      body._samples = normalizePairArray(raw);
    }
    return body._samples;
  }

  function ensureBodyCells(body) {
    if (!body._cells) {
      if (body.waterCells) {
        const raw = typeof body.waterCells === 'function' ? body.waterCells() : body.waterCells;
        body._cells = normalizePairArray(raw);
      } else {
        const samples = ensureBodySamples(body);
        const half = body.cellSize * 0.5;
        const derived = new Float32Array(samples.length);
        for (let i = 0; i < samples.length; i++) derived[i] = samples[i] - half;
        body._cells = derived;
      }
    }
    return body._cells;
  }

  /** Register or replace a candidate water body eligible to claim the planar reflection target. */
  function registerWater(spec) {
    const entry = resolveWaterBody(spec, opts);
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].id === entry.id) {
        bodies[i] = entry;
        if (mirror.ownerId === entry.id) mirror.owner = entry;
        return entry;
      }
    }
    bodies.push(entry);
    return entry;
  }

  /** Remove a registered water body by ID. */
  function unregisterWater(id) {
    for (let i = 0; i < bodies.length; i++) {
      if (bodies[i].id !== id) continue;
      bodies[i].uniforms.uReflOn.value = 0;
      if (bodies[i].uniforms.uRefl) bodies[i].uniforms.uRefl.value = null;
      bodies.splice(i, 1);
      if (mirror.ownerId === id) {
        mirror.ownerId = null;
        mirror.owner = null;
        mirror.coverage = 0;
      }
      return true;
    }
    return false;
  }

  /** Remove every water body registered for one space, so the reflection keeps none of its uniforms alive. */
  function unregisterSpaceWaters(spaceId) {
    let removed = 0;
    for (let i = bodies.length - 1; i >= 0; i--) if (bodies[i].space === spaceId && unregisterWater(bodies[i].id)) removed++;
    return removed;
  }

  /** Remove all registered water bodies and reset active ownership. */
  function clearWaters() {
    for (let i = 0; i < bodies.length; i++) {
      bodies[i].uniforms.uReflOn.value = 0;
      if (bodies[i].uniforms.uRefl) bodies[i].uniforms.uRefl.value = null;
    }
    bodies.length = 0;
    mirror.ownerId = null;
    mirror.owner = null;
    mirror.coverage = 0;
  }

  function measureCandidate(body, vpElements, proj0, proj5, skipLowGroundFade, boostPriority) {
    const eye = camera.position;
    const level = typeof body.level === 'function' ? body.level(eye) : body.level;
    body._lastLevel = level;
    body._lastStrength = 0;
    body._lastCoverage = 0;
    body._lastScore = 0;

    const heightAboveWater = eye.y - level;
    if (heightAboveWater <= MIN_CAMERA_CLEARANCE) return 0;
    if (body.blocked && body.blocked(eye, skipLowGroundFade)) return 0;

    const [fadeNear, fadeFar] = body.fadeDistance;
    const distToBounds = distanceToBounds(body.bounds, eye, level);
    if (distToBounds >= fadeFar) return 0;

    const [altNear, altFar] = body.altitudeFade;
    if (heightAboveWater >= altFar) return 0;

    let lowInland = 0;
    const [inlandNear, inlandFar] = body.lowInlandDistance;
    const [clearHigh, clearLow] = body.lowInlandClearance;
    if (!skipLowGroundFade && body.lowGroundFade && body.groundAt && distToBounds > inlandNear) {
      const groundClearance = eye.y - body.groundAt(eye.x, eye.z);
      lowInland = smoothStep(clearHigh, clearLow, groundClearance) * smoothStep(inlandNear, inlandFar, distToBounds);
      if (lowInland >= 0.99) return 0;
    }

    const strength = smoothStep(fadeFar, fadeNear, distToBounds) * smoothStep(altFar, altNear, heightAboveWater) * (1 - lowInland);
    if (strength <= 0.01) return 0;

    const samples = ensureBodySamples(body);
    const maxSampleDistSq = fadeFar * fadeFar;
    const groundAt = body.groundAt;
    let coverage = 0;
    let anyVisible = false;
    let nearestSq = Infinity;

    for (let i = 0; i < samples.length; i += 2) {
      const sx = samples[i],
        sz = samples[i + 1];
      const dx = sx - eye.x,
        dz = sz - eye.z;
      const horizSq = dx * dx + dz * dz;
      if (horizSq > maxSampleDistSq) continue;

      const clipW = vpElements[3] * sx + vpElements[7] * level + vpElements[11] * sz + vpElements[15];
      if (clipW <= IN_FRONT) continue;
      const ndcX = (vpElements[0] * sx + vpElements[4] * level + vpElements[8] * sz + vpElements[12]) / clipW;
      if (ndcX < -SAMPLE_NDC_LIMIT || ndcX > SAMPLE_NDC_LIMIT) continue;
      const ndcY = (vpElements[1] * sx + vpElements[5] * level + vpElements[9] * sz + vpElements[13]) / clipW;
      if (ndcY < -SAMPLE_NDC_LIMIT || ndcY > SAMPLE_NDC_LIMIT) continue;

      if (groundAt) {
        let occluded = false;
        const reach = Math.sqrt(horizSq);
        if (reach > LOS_NEAR) {
          const bucket = Math.min(LOS_BEARINGS - 1, Math.floor(((Math.atan2(dz, dx) + Math.PI) * LOS_BEARINGS) / (2 * Math.PI))),
            base = bucket * LOS_STEPS;
          let steps = horizonFrame[bucket] === frame && horizonBodyId[bucket] === body.id ? horizonSteps[bucket] : 0;
          if (steps < LOS_STEPS && LOS_DISTANCES[steps] < reach) {
            // the bearing's own line, from its middle: a sample lies within half a degree of it
            const bearing = ((bucket + 0.5) * 2 * Math.PI) / LOS_BEARINGS - Math.PI,
              along = Math.cos(bearing),
              across = Math.sin(bearing);
            horizonFrame[bucket] = frame;
            horizonBodyId[bucket] = body.id;
            do {
              const at = LOS_DISTANCES[steps];
              horizon[base + steps++] = groundAt(eye.x + along * at, eye.z + across * at);
            } while (steps < LOS_STEPS && LOS_DISTANCES[steps] < reach);
            horizonSteps[bucket] = steps;
          }
          for (let step = 0; step < steps && LOS_DISTANCES[step] < reach; step++) {
            if (horizon[base + step] > eye.y - heightAboveWater * (LOS_DISTANCES[step] / reach) + LOS_CLEARANCE) {
              occluded = true;
              break;
            }
          }
        } else
          for (let step = 0; step < LOS_FRACTIONS.length; step++) {
            const t = LOS_FRACTIONS[step];
            if (groundAt(eye.x + dx * t, eye.z + dz * t) > eye.y - heightAboveWater * t + LOS_CLEARANCE) {
              occluded = true;
              break;
            }
          }
        if (occluded) continue;
      }

      anyVisible = true;
      if (horizSq < nearestSq) nearestSq = horizSq;
      const dist3d = Math.sqrt(horizSq + heightAboveWater * heightAboveWater);
      coverage += (body.patchArea * heightAboveWater * proj0 * proj5) / (4 * Math.max(dist3d, 0.5) * Math.max(clipW * clipW, 0.25));
    }

    if (!anyVisible && body.cameraInside && body.cameraInside(eye)) {
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      if (forward.y < 0.35) {
        anyVisible = true;
        coverage = 0.02;
        nearestSq = 0;
      }
    }
    if (!anyVisible || coverage < LEAST_COVERAGE) return 0;

    const clampedCoverage = Math.min(1, coverage);
    let priorityBoost = 1;
    if (boostPriority) {
      const nearestDist = Math.sqrt(nearestSq);
      priorityBoost = body.scenePriority * (1 + 2.2 * smoothStep(240, 36, nearestDist));
    }
    const score = clampedCoverage * strength * priorityBoost;
    body._lastStrength = strength;
    body._lastCoverage = clampedCoverage;
    body._lastScore = score;
    return score;
  }

  /** Choose the active reflection owner among registered water bodies for the current camera view. */
  function selectWaterOwner({
    activeSpace = null,
    inScene = false,
    preferInScene = true,
    skipLowGroundFade = inScene,
    boostPriority = inScene && preferInScene,
    allowSwitch = true,
  } = {}) {
    frame++;
    camera.updateMatrixWorld();
    mirror.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    mirror.frustum.setFromProjectionMatrix(mirror.m);
    const vpElements = mirror.m.elements;
    const proj0 = Math.abs(camera.projectionMatrix.elements[0]);
    const proj5 = Math.abs(camera.projectionMatrix.elements[5]);

    let prevOwner = mirror.owner;
    if (prevOwner && activeSpace !== null && prevOwner.space !== null && prevOwner.space !== activeSpace) {
      prevOwner = null;
      mirror.ownerId = null;
      mirror.owner = null;
    }

    if (!allowSwitch && prevOwner) {
      measureCandidate(prevOwner, vpElements, proj0, proj5, skipLowGroundFade, boostPriority);
      mirror.coverage = prevOwner._lastCoverage;
      return prevOwner;
    }

    let bestBody = null;
    let bestScore = 0;
    let prevScore = 0;

    for (let i = 0; i < bodies.length; i++) {
      const body = bodies[i];
      if (activeSpace !== null && body.space !== null && body.space !== activeSpace) {
        body._lastStrength = 0;
        body._lastCoverage = 0;
        body._lastScore = 0;
        continue;
      }
      const score = measureCandidate(body, vpElements, proj0, proj5, skipLowGroundFade, boostPriority);
      if (body === prevOwner) prevScore = score;
      if (score > bestScore) {
        bestScore = score;
        bestBody = body;
      }
    }

    let chosen = bestBody;
    if (prevOwner && prevScore > 0 && bestBody && bestBody !== prevOwner) {
      if (bestScore < prevScore * hysteresis) chosen = prevOwner;
    }

    mirror.owner = chosen;
    mirror.ownerId = chosen ? chosen.id : null;
    mirror.coverage = chosen ? chosen._lastCoverage : 0;
    return chosen;
  }

  return { ensureBodyCells, registerWater, unregisterWater, unregisterSpaceWaters, clearWaters, selectWaterOwner };
}
