/**
 * Keeps the sun's shadow map still under a moving viewer and a turning sun, so that the edges of shadows do not crawl.
 *
 * ```js
 * const snap = createShadowSnap();
 * const middle = snap(new THREE.Vector3(), eye.x, eye.y, eye.z, new THREE.Vector3(0.3, 0.8, 0.5).normalize(), 0.05, 0.05); // the map's middle, on whole texels
 * ```
 *
 * @level world
 * @need the edges of shadows not to crawl while I walk or the sun turns
 * @module
 */

import { Vector3 } from 'three';

/**
 * Default shadow stabilization strength in `[0, 1]`: `0` keeps the unstabilized world-origin snap and
 * per-frame light direction rotation, `1` holds the shadow grid and light direction completely still
 * between angular steps, and `0.55` leaves roughly half of the unstabilized shadow-edge shimmer across
 * high and medium presets.
 */
export const DEFAULT_SHADOW_STILLNESS = 0.55;

/**
 * Default angular step (radians) for holding a directional shadow light still between updates:
 * 0.25 degrees (less than half the sun's apparent diameter), keeping shadow edges stationary between
 * steps while matching the sun smoothly over minutes.
 */
export const DEFAULT_SHADOW_STEP = (0.25 * Math.PI) / 180;

/**
 * Default distance (metres) the shadow focus may travel from its texel-grid anchor before re-anchoring
 * when the light direction has not stepped.
 */
export const DEFAULT_SHADOW_REANCHOR = 512;

function setLightBasis(worldUp, direction, rightOut, upOut) {
  rightOut.crossVectors(worldUp, direction);
  if (rightOut.lengthSq() < 1e-8) rightOut.set(1, 0, 0);
  rightOut.normalize();
  upOut.crossVectors(direction, rightOut);
}

/**
 * Clamps a shadow stillness strength to `[0, 1]`, falling back to `fallback` for non-finite inputs.
 *
 * @param {number} stillness The strength wished for.
 * @param {number} [fallback] What to take instead of a number that is none.
 * @returns {number} 0 to 1.
 */
export function clampShadowStillness(stillness, fallback = DEFAULT_SHADOW_STILLNESS) {
  const value = Number.isFinite(stillness) ? stillness : fallback;
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

/**
 * The snapped center keeps its original depth and moves by whole texels across the shadow map. Measuring texel coordinates relative to
 * a nearby `anchor` instead of the world origin stops distant regions (kilometres from the origin) from crawling across fractional
 * texels whenever the light turns.
 *
 * @returns {Function} `(out, x, y, z, direction, texelWidth, texelHeight, anchor) => out`: writes the snapped centre to `out`; all
 *   lengths in metres.
 */
export function createShadowSnap() {
  const worldUp = new Vector3(0, 1, 0);
  const right = new Vector3();
  const up = new Vector3();
  return (out, x, y, z, direction, texelWidth, texelHeight = texelWidth, anchor = null) => {
    setLightBasis(worldUp, direction, right, up);
    const ax = anchor ? anchor.x : 0;
    const ay = anchor ? anchor.y : 0;
    const az = anchor ? anchor.z : 0;
    const dx = x - ax;
    const dy = y - ay;
    const dz = z - az;
    const snappedRight = Math.round((dx * right.x + dy * right.y + dz * right.z) / texelWidth) * texelWidth;
    const snappedUp = Math.round((dx * up.x + dy * up.y + dz * up.z) / texelHeight) * texelHeight;
    const depth = dx * direction.x + dy * direction.y + dz * direction.z;
    return out.set(ax, ay, az).addScaledVector(right, snappedRight).addScaledVector(up, snappedUp).addScaledVector(direction, depth);
  };
}

// Continuous 1-periodic triangle wave in [-1, 1] with no discontinuity across texel wrap boundaries.
const trianglePhase = u => 1 - 4 * Math.abs(u - Math.floor(u) - 0.5);

/**
 * Creates a zero-allocation helper that shifts a local shadow anchor by a bounded, zero-mean,
 * continuous 1-periodic phase derived from the world-origin grid along `rawDirection`.
 * Using amplitude `0.5 * (1 - stillness)^2` texels keeps the shimmer high-frequency and strictly
 * bounded around the local anchor (avoiding low-frequency random-walk bleed through TAA), cuts
 * thin-caster edge flips and PCF shimmer smoothly to ~50% near `stillness = 0.55` across any distance
 * from the origin, and preserves whole-texel camera motion with zero sub-texel walk wobble.
 */
export function createShadowPhaseAnchor() {
  const worldUp = new Vector3(0, 1, 0);
  const rawRight = new Vector3();
  const rawUp = new Vector3();
  const activeRight = new Vector3();
  const activeUp = new Vector3();
  return (outAnchor, anchor, rawDirection, activeDirection, texelWidth, texelHeight = texelWidth, stillness = DEFAULT_SHADOW_STILLNESS) => {
    const still = clampShadowStillness(stillness);
    if (still <= 0) return null;
    if (still >= 1) return outAnchor.copy(anchor);
    const live = 1 - still;
    const amp = 0.5 * live * live;
    setLightBasis(worldUp, rawDirection, rawRight, rawUp);
    const rawR = (anchor.x * rawRight.x + anchor.y * rawRight.y + anchor.z * rawRight.z) / texelWidth;
    const rawU = (anchor.x * rawUp.x + anchor.y * rawUp.y + anchor.z * rawUp.z) / texelHeight;
    const phaseR = amp * trianglePhase(rawR);
    const phaseU = amp * trianglePhase(rawU);
    setLightBasis(worldUp, activeDirection, activeRight, activeUp);
    return outAnchor
      .copy(anchor)
      .addScaledVector(activeRight, -phaseR * texelWidth)
      .addScaledVector(activeUp, -phaseU * texelHeight);
  };
}

/**
 * Creates a zero-allocation directional shadow stabilizer parameterized by `stillness` (`0 = as now`,
 * `1 = still`). At `stillness = 1`, it holds the shadow light direction fixed between small angular steps
 * and snaps the shadow target on an anchor near the camera/focus so fixed world points keep their exact
 * texel coordinates at any distance from the origin. At `stillness = 0`, it reproduces world-origin
 * snapping and continuous direction updates. Intermediate values keep a bounded living shimmer around
 * the local anchor (`DEFAULT_SHADOW_STILLNESS` leaves ~50% of the unstabilized flicker) while keeping
 * clock jumps and source switches immediate via `force`.
 *
 * @param {object} [options]
 * @param {number} [options.stepAngle=DEFAULT_SHADOW_STEP] Maximum angular lag (radians) before stepping.
 * @param {number} [options.reanchorDistance=DEFAULT_SHADOW_REANCHOR] Maximum focus drift (metres) before re-anchoring.
 * @param {number} [options.stillness=DEFAULT_SHADOW_STILLNESS] Stabilization strength in `[0, 1]` (`0 = as now`, `1 = still`).
 */
export function createShadowStabilizer({
  stepAngle = DEFAULT_SHADOW_STEP,
  reanchorDistance = DEFAULT_SHADOW_REANCHOR,
  stillness = DEFAULT_SHADOW_STILLNESS,
} = {}) {
  const snap = createShadowSnap();
  const phaseAnchor = createShadowPhaseAnchor();
  const heldDirection = new Vector3();
  const direction = new Vector3();
  const anchor = new Vector3();
  const effectiveAnchor = new Vector3();
  const cosStep = Math.cos(Math.max(0, stepAngle));
  const reanchorSq = reanchorDistance * reanchorDistance;
  const defaultStillness = clampShadowStillness(stillness);
  let hasState = false;
  let lastTexelWidth = 0;
  let lastTexelHeight = 0;
  let lastSource = 0;
  const result = { stepped: false, reanchored: false, direction, anchor };

  function reset() {
    hasState = false;
    lastTexelWidth = 0;
    lastTexelHeight = 0;
    lastSource = 0;
  }

  function align(
    outTarget,
    x,
    y,
    z,
    lightDir,
    texelWidth,
    texelHeight = texelWidth,
    force = false,
    source = 0,
    strength = defaultStillness,
  ) {
    const stillness = clampShadowStillness(strength, defaultStillness);
    const dx = x - anchor.x;
    const dy = y - anchor.y;
    const dz = z - anchor.z;
    const farFromAnchor = !hasState || dx * dx + dy * dy + dz * dz > reanchorSq;
    const texelChanged = texelWidth !== lastTexelWidth || texelHeight !== lastTexelHeight;
    const sourceChanged = hasState && source !== lastSource;
    const turned = !hasState || (stepAngle <= 0 ? !heldDirection.equals(lightDir) : lightDir.dot(heldDirection) < cosStep);
    const stepped = stillness <= 0 || force || turned || sourceChanged;
    if (stepped) {
      heldDirection.copy(lightDir).normalize();
      lastSource = source;
    }
    const anchorMoved = farFromAnchor || texelChanged || force || sourceChanged || (stillness >= 1 && stepped);
    if (anchorMoved) {
      anchor.set(x, y, z);
      lastTexelWidth = texelWidth;
      lastTexelHeight = texelHeight;
      hasState = true;
    }
    if (stillness >= 1) {
      direction.copy(heldDirection);
      snap(outTarget, x, y, z, direction, texelWidth, texelHeight, anchor);
    } else if (stillness <= 0) {
      direction.copy(heldDirection);
      snap(outTarget, x, y, z, direction, texelWidth, texelHeight, null);
    } else {
      const live = 1 - stillness;
      direction
        .copy(heldDirection)
        .lerp(lightDir, live * live)
        .normalize();
      const shifted = phaseAnchor(effectiveAnchor, anchor, lightDir, direction, texelWidth, texelHeight, stillness);
      snap(outTarget, x, y, z, direction, texelWidth, texelHeight, shifted);
    }
    result.stepped = stepped;
    result.reanchored = anchorMoved;
    return result;
  }

  return { align, reset, direction, anchor, stepAngle, stillness: defaultStillness };
}

/**
 * Sets a sun's shadow camera to a square round what it follows, and brings its projection up to date.
 *
 * @param {import('three').OrthographicCamera} camera The light's shadow camera.
 * @param {number} extent Half the square's side, metres.
 * @param {number} near Metres from the light at which its shadows begin.
 * @param {number} far Metres at which they end.
 */
export function fitOrthographicShadow(camera, extent, near, far) {
  camera.left = -extent;
  camera.right = extent;
  camera.top = extent;
  camera.bottom = -extent;
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
}

/**
 * Manages a directional sun/moon shadow frustum for a day-cycle driver: focus radius quantization with
 * shrink hysteresis, clock-jump / space-switch detection, anchored stillness stabilization, and paced
 * `shadowEvery` synchronization so light, target, matrix, and map always share the same step.
 *
 * @param {{ sun: import('three').DirectionalLight, camera: import('three').Camera, config: object }} options
 * @returns {object} `update` once a frame, `fitShadowCamera`, `detectClockJump`, the settings in `shadowCfg` and the light's held
 *   `direction`.
 */
export function createDayShadowController({ sun, camera, config }) {
  const shadowCfg = {
    range: config.range,
    far: config.far,
    every: config.every,
    nightEvery: config.nightEvery ?? config.every,
    dirStep: config.dirStep ?? DEFAULT_SHADOW_STEP,
    stillness: clampShadowStillness(config.stillness, DEFAULT_SHADOW_STILLNESS),
    focus: { x: 0, z: 0, r: 0, frame: -9 },
  };
  const focusHysteresis = config.focusHysteresis ?? 1.08;
  let fitted = 0;
  let forceNextShadow = true;
  let lastClock = NaN;
  let lastDays = NaN;
  let lastOverride = false;
  let lastMoonTurn = 0;
  let lastSpace = null;
  let lastShadowX = NaN;
  let lastShadowZ = NaN;

  function fitShadowCamera(range = shadowCfg.range) {
    if (range !== fitted) forceNextShadow = true;
    fitted = range;
    fitOrthographicShadow(sun.shadow.camera, range, config.near, shadowCfg.far);
  }
  fitShadowCamera();

  const stabilizer = createShadowStabilizer({
    stepAngle: shadowCfg.dirStep,
    reanchorDistance: config.reanchor ?? DEFAULT_SHADOW_REANCHOR,
    stillness: shadowCfg.stillness,
  });

  function detectClockJump(env, space) {
    const tBefore = env.override >= 0 ? env.override : env.time;
    const overrideOn = env.override >= 0;
    const moonTurn = space.env?.moonTurn ?? 0;
    return (
      !Number.isNaN(lastClock) &&
      (Math.abs(tBefore - lastClock) > 1e-6 || overrideOn !== lastOverride || env.days !== lastDays || moonTurn !== lastMoonTurn)
    );
  }

  function update(env, space, frame, day, t, source, forceStep) {
    const focus = shadowCfg.focus;
    const focused = focus.frame >= frame - 1 && focus.r < shadowCfg.range;
    let range = shadowCfg.range;
    if (focused) {
      const step = config.focusStep;
      const wanted = Math.min(shadowCfg.range, step ** Math.ceil(Math.log(Math.max(focus.r, 1e-3)) / Math.log(step)));
      // Grow immediately when the cast widens; require clear margin before shrinking so boundary radii do not ping-pong.
      range = wanted < fitted && focus.r * focusHysteresis > wanted ? fitted : wanted;
    }
    if (range !== fitted) fitShadowCamera(range);
    const x = focused ? focus.x : camera.position.x;
    const z = focused ? focus.z : camera.position.z;
    const every = day < 0.05 && shadowCfg.nightEvery > shadowCfg.every ? shadowCfg.nightEvery : shadowCfg.every;
    const paced = every > 1;
    const stillness = clampShadowStillness(shadowCfg.stillness, DEFAULT_SHADOW_STILLNESS);
    const force = forceStep || space !== lastSpace || forceNextShadow;
    const cameraJumped = !Number.isNaN(lastShadowX) && Math.hypot(x - lastShadowX, z - lastShadowZ) > range * 0.5;
    // Keep directional light, shadow camera, and shadow map on the exact same step on paced presets (every > 1).
    const shadowDue = !paced || !sun.shadow.map || force || cameraJumped || frame % every === 0;
    if (shadowDue || stillness <= 0) {
      const aligned = stabilizer.align(
        sun.target.position,
        x,
        space.ground(x, z),
        z,
        env.lightDir,
        (range * 2) / sun.shadow.mapSize.x,
        (range * 2) / sun.shadow.mapSize.y,
        force,
        source,
        stillness,
      );
      sun.position.copy(sun.target.position).addScaledVector(aligned.direction, config.distance);
      lastShadowX = x;
      lastShadowZ = z;
      forceNextShadow = false;
      if (paced) sun.shadow.needsUpdate = shadowDue;
    } else if (paced) {
      sun.shadow.needsUpdate = false;
    }
    lastClock = t;
    lastDays = env.days;
    lastOverride = env.override >= 0;
    lastMoonTurn = space.env?.moonTurn ?? 0;
    lastSpace = space;
  }

  return { shadowCfg, fitShadowCamera, detectClockJump, update, direction: stabilizer.direction };
}
