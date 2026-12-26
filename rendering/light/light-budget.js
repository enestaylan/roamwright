/**
 * Shares a few real lights among all the flames and lamps of a scene: the graphics card pays for each light on every pixel, so only
 * those that matter most to the eye get one.
 *
 * @level world
 * @module
 */

import * as THREE from 'three';

/**
 * A budget of real point lights for many small sources (flames, lanterns, a spell's glow). A few times a second the sources that
 * matter most, the nearest and strongest in view, are each handed one of a small set of point lights made once, before any shader
 * is compiled. A light changing hands fades out and in again by intensity and is never switched off (switching a light off
 * recompiles every material); after `cut()`, for an eye that has jumped, the lights are all at once where they belong. The first light may cast shadows: it goes to the source that matters most once that clearly
 * outranks the one it holds. Sources too far for a light may still be kept, nearest first, as `pools` for a cheaper stand-in.
 *
 * A source is a record the caller keeps: x, y, z (metres), r, g, b (linear colour), `power` (intensity at full), `reach`
 * (the light's distance), `pool` and `poolR` (whether it may lay a pool, and its radius), `life` and `born` (a brief flash, in
 * seconds of the caller's clock), `flicker`. The budget writes `held` (the light it holds, -1 for none: start it at -1), `score`,
 * `pick` (the round it was last chosen in), `share` (how far its light is faded in) and, for a flash, `on`.
 * The budget's `held[i]` is the source light i holds now, or null.
 *
 * A source with `moving: true` follows its current coordinates every frame and uses an unshadowed
 * light. This keeps a moving highlight from invalidating the cached cubemap of a stationary light.
 *
 * @param {object} options
 * @param {THREE.Object3D} options.parent Where the lights are added.
 * @param {(source: object, night: number) => number} options.strength The share of its power a source gives now (0 for none).
 * @param {(source: object, t: number) => number} options.flicker Its flicker at clock t (1 steady).
 * @param {number} [options.count=5] Real lights.
 * @param {number} [options.scan=0.2] Seconds between rounds of choosing.
 * @param {number} [options.fade=3.5] A light fades fully in or out in one over this many seconds.
 * @param {number} [options.reach=70] Metres from the eye beyond which a source holds no light.
 * @param {number} [options.poolReach=900] Metres beyond which a source lays no pool.
 * @param {number} [options.pools=64] Pools kept at most, the nearest in view.
 * @param {number} [options.outOfView=0.25] The share a source whose light falls outside the view counts for.
 * @param {number} [options.held=1.3] How much more a source that already holds a light counts, so lights do not trade back and forth.
 * @param {number} [options.near=9] Square metres added to a source's distance squared, so the one at the eye's feet does not
 *   outshine the rest.
 * @param {number} [options.shadowLead=1.6] How far another source must outrank the one the first light holds to take it over.
 */
export function createLightBudget({
  parent,
  strength,
  flicker,
  count = 5,
  scan = 0.2,
  fade = 3.5,
  reach = 70,
  poolReach = 900,
  pools: poolCount = 64,
  outOfView = 0.25,
  held: heldBonus = 1.3,
  near = 9,
  shadowLead = 1.6,
}) {
  const lights = [],
    held = [], // the source each light holds, or null
    level = new Float32Array(count), // how far up each light is faded, 0 to 1
    picked = [], // the sources chosen this round, best first
    pickedScore = new Float32Array(count),
    pools = [], // the sources that lay pools this round, nearest first
    poolD = new Float64Array(poolCount);
  let strongestFixed = null;
  let scanT = 0,
    round = 0,
    afresh = false; // the eye has jumped: nothing it saw before holds a light
  const sphere = new THREE.Sphere(),
    frustum = new THREE.Frustum(),
    viewProjection = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const light = new THREE.PointLight(0xffffff, 0, 30, 2);
    parent.add(light);
    lights.push(light);
    held.push(null);
  }

  function considerPool(record, distanceSquared) {
    if (distanceSquared > poolReach * poolReach) return;
    sphere.center.set(record.x, record.y, record.z);
    sphere.radius = record.poolR;
    if (!frustum.intersectsSphere(sphere)) return;
    let j = pools.length;
    if (j === poolCount) {
      if (distanceSquared >= poolD[poolCount - 1]) return;
      j = poolCount - 1;
    } else pools.push(record);
    while (j > 0 && poolD[j - 1] > distanceSquared) {
      pools[j] = pools[j - 1];
      poolD[j] = poolD[j - 1];
      j--;
    }
    pools[j] = record;
    poolD[j] = distanceSquared;
  }

  // Starts a round of choosing, seen through `camera`.
  function begin(camera) {
    round++;
    if (afresh) for (let i = 0; i < count; i++) if (held[i]) release(i);
    strongestFixed = null;
    picked.length = 0;
    pools.length = 0;
    frustum.setFromProjectionMatrix(viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  }
  // Ranks one source, seen from (cx, cy, cz), against those chosen so far this round.
  function consider(record, cx, cy, cz, night) {
    const dx = record.x - cx,
      dy = record.y - cy,
      dz = record.z - cz,
      distanceSquared = dx * dx + dy * dy + dz * dz;
    if (record.pool) considerPool(record, distanceSquared);
    if (distanceSquared > reach * reach) return;
    const s = strength(record, night);
    if (s <= 0) return;
    sphere.center.set(record.x, record.y, record.z);
    sphere.radius = record.reach * 0.6;
    let score = s / (distanceSquared + near);
    if (!frustum.intersectsSphere(sphere)) score *= outOfView;
    if (record.held >= 0) score *= heldBonus;
    record.score = score;
    if (!record.moving && (!strongestFixed || score > strongestFixed.score)) strongestFixed = record;
    let j = picked.length;
    if (j === count) {
      if (score <= pickedScore[count - 1]) return;
      j = count - 1;
    } else picked.push(record);
    while (j > 0 && pickedScore[j - 1] < score) {
      picked[j] = picked[j - 1];
      pickedScore[j] = pickedScore[j - 1];
      j--;
    }
    picked[j] = record;
    pickedScore[j] = score;
  }
  function aim(light, record) {
    light.position.set(record.x, record.y, record.z);
    light.color.setRGB(record.r, record.g, record.b);
    light.distance = record.reach;
  }
  // The shadow-casting light goes to the source that matters most once it clearly outranks the one it holds: the two lights trade
  // sources, each keeping its level, so the light on the ground stays as it was and only the shadow moves.
  function leadShadow() {
    const best = lights[0].castShadow ? strongestFixed : picked[0],
      mine = held[0];
    if (!best || best === mine || !(best.held > 0)) return;
    if (mine && mine.pick === round && best.score < mine.score * shadowLead) return;
    const i = best.held;
    held[i] = mine;
    held[0] = best;
    best.held = 0;
    if (mine) mine.held = i;
    const lv = level[0];
    level[0] = level[i];
    level[i] = lv;
    aim(lights[0], best);
    if (mine) aim(lights[i], mine);
  }
  function release(i) {
    held[i].held = -1;
    held[i].share = 0;
    held[i] = null;
  }
  // Ends the round: a light whose source is no longer chosen fades out, and once out is free for a chosen source that holds none.
  function settle() {
    if (lights[0].castShadow) {
      // Turning shadows on at a higher preset can leave a moving source in slot zero.
      if (held[0]?.moving) {
        release(0);
        level[0] = 0;
      }
      if (strongestFixed && picked.length === count && !picked.includes(strongestFixed)) picked[count - 1] = strongestFixed;
    }
    for (let i = 0; i < picked.length; i++) picked[i].pick = round;
    leadShadow();
    for (let i = 0; i < count; i++) if (held[i] && held[i].pick !== round && level[i] <= 0) release(i);
    for (let p = 0; p < picked.length; p++) {
      const record = picked[p];
      if (record.held >= 0) continue;
      const first = record.moving && lights[0].castShadow ? 1 : 0;
      const i = held.indexOf(null, first);
      if (i < 0) continue;
      held[i] = record;
      record.held = i;
      aim(lights[i], record);
    }
    if (afresh) for (let i = 0; i < count; i++) level[i] = held[i] ? 1 : 0;
    afresh = false;
  }
  // Whether a round of choosing is due after deltaSeconds.
  function due(deltaSeconds) {
    scanT -= deltaSeconds;
    if (scanT > 0) return false;
    scanT = scan;
    return true;
  }
  // Chooses again in the coming frame (a flash should not wait its turn).
  function soon() {
    scanT = 0;
  }
  // Chooses afresh in the coming frame, every light at once as bright as it will be: a film has cut, or the visitor stands somewhere
  // else, and a light that faded from the old view's flames to the new one's would be seen to jump.
  function cut() {
    afresh = true;
    scanT = 0;
  }
  // Fades the lights towards this round's choosing and flickers them, at clock t; returns the index of the brightest light whose
  // source flickers fully (`flicker === 1`, a fire's), or -1.
  function fadeLights(deltaSeconds, t, night) {
    const step = Math.min(1, deltaSeconds * fade);
    let lead = -1;
    for (let i = 0; i < count; i++) {
      const record = held[i],
        light = lights[i];
      if (!record) {
        light.intensity = 0;
        continue;
      }
      if (record.moving) light.position.set(record.x, record.y, record.z);
      if (record.life) record.on = Math.max(0, 1 - (t - record.born) / record.life) ** 2;
      // a flash comes up at once; every other light eases in
      level[i] = record.pick === round ? (record.life ? 1 : Math.min(1, level[i] + step)) : Math.max(0, level[i] - step);
      record.share = level[i];
      light.intensity = level[i] * strength(record, night) * flicker(record, t);
      if (record.flicker === 1 && (lead < 0 || light.intensity > lights[lead].intensity)) lead = i;
    }
    return lead;
  }

  return { lights, held, picked, pools, begin, consider, settle, due, soon, cut, fadeLights };
}

/**
 * When a point light's cached shadow is redrawn: only while it is lit, at most every `every` frames, and only when something
 * within its reach moved, the light moved, the kept picture of what stands still is stale, or `anyway` frames have gone by.
 * The returned function takes the caster, the frame's number, `stirsAt(x, y, z)` (a count that changes whenever something near
 * the light moves, negative when unknown) and `stale()` (whether a kept picture under the shadow is out of date); both are asked
 * only when the shadow might be redrawn. It sets `caster.shadow.needsUpdate` and returns true when it should be.
 */
export function createShadowRedraw({ every = 2, anyway = 30 } = {}) {
  const drawn = { stirs: NaN, x: NaN, y: NaN, z: NaN, frame: -Infinity };
  return function redraw(caster, frame, stirsAt, stale) {
    if (!caster.castShadow || !(caster.intensity > 0) || frame % every) return false;
    const { x, y, z } = caster.position,
      stirs = stirsAt(x, y, z);
    if (stirs >= 0 && stirs === drawn.stirs && x === drawn.x && y === drawn.y && z === drawn.z && !stale())
      if (caster.shadow.map && frame - drawn.frame < anyway) return false;
    caster.shadow.needsUpdate = true;
    drawn.stirs = stirs;
    drawn.x = x;
    drawn.y = y;
    drawn.z = z;
    drawn.frame = frame;
    return true;
  };
}
