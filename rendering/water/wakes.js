/**
 * The wakes of moving hulls on the water: the wedge of waves behind each and its foam, for the nearest few.
 *
 * ```js
 * const wakes = createWakes();
 * ```
 *
 * @level part
 * @need the wave and the foam behind a boat under way
 * @module
 */

import * as THREE from 'three';
import { standsInScene } from '../gpu/stands.js';

/**
 * Track the closest moving hulls for the water material.
 *
 * @param {object} [options]
 * @param {number} [options.slots=6] The most wakes drawn at once; each costs every pixel of water.
 * @param {number} [options.minSpeed=0.25] Metres a second under which a hull leaves none.
 * @param {number} [options.reach=450] Metres from the eye past which one is not drawn.
 * @param {number} [options.ease=4] How fast a wake follows a change of speed, a second.
 * @returns {object} `followWake(object, length, beam, velocity, beaten)` for each hull, `updateWakes(dt, eye)` once a frame, and the shader
 *   text and uniforms for the water's material.
 */
export function createWakes({ slots = 6, minSpeed = 0.25, reach = 450, ease = 4 } = {}) {
  if (!Number.isInteger(slots) || slots < 1) throw new RangeError('Wake slot count must be a positive integer');
  const wakeUniforms = {
    uWake: { value: Array.from({ length: slots }, () => new THREE.Vector4()) }, // her middle x, z; her velocity x, z in m/s
    uWakeS: { value: Array.from({ length: slots }, () => new THREE.Vector4()) }, // her length, beam in metres; how white she beats it; 1 while in use
  };
  const hulls = []; // { obj, length, beam, x, z, vx, vz, known, d2 }

  /**
   * Track a hull centred on an object. Length and beam are in metres.
   * For scripted crossings pass a live world-space {vx,vz} in m/s. It keeps
   * the wake on a pause or seek without treating a change of space as motion.
   * `beaten`, 0 to 1, is how white the water is beaten behind her: 0 under oars or sails, which leave a little lace, 1 by the screws of a
   * ferry, whose white road lies on the water for lengths.
   * Call the returned function when removing the hull.
   */
  function followWake(object, length, beam = length * 0.3, velocity = null, beaten = 0) {
    const hull = { obj: object, length, beam, velocity, beaten, x: 0, z: 0, vx: 0, vz: 0, known: false, d2: Infinity };
    hulls.push(hull);
    return () => {
      const i = hulls.indexOf(hull);
      if (i >= 0) hulls.splice(i, 1);
    };
  }
  // Each frame: how fast each hull is moving, measured from where her frame was last drawn; the nearest under way fill the slots.
  function updateWakes(deltaSeconds, eye) {
    for (let i = 0; i < hulls.length; i++) {
      const hull = hulls[i],
        worldElements = hull.obj.matrixWorld.elements;
      hull.d2 = Infinity;
      if (!standsInScene(hull.obj)) {
        hull.known = false;
        continue;
      }
      if (hull.velocity) {
        hull.vx = hull.velocity.vx;
        hull.vz = hull.velocity.vz;
      } else if (hull.known && deltaSeconds > 0) {
        const speedBlend = Math.min(1, deltaSeconds * ease);
        hull.vx += ((worldElements[12] - hull.x) / deltaSeconds - hull.vx) * speedBlend;
        hull.vz += ((worldElements[14] - hull.z) / deltaSeconds - hull.vz) * speedBlend;
      } else hull.vx = hull.vz = 0;
      hull.x = worldElements[12];
      hull.z = worldElements[14];
      hull.known = true;
      const d2 = (hull.x - eye.x) ** 2 + (hull.z - eye.z) ** 2;
      if (d2 < reach * reach && hull.vx * hull.vx + hull.vz * hull.vz > minSpeed * minSpeed) hull.d2 = d2;
    }
    const at = wakeUniforms.uWake.value,
      size = wakeUniforms.uWakeS.value;
    for (let slot = 0; slot < slots; slot++) {
      let best = null;
      for (let i = 0; i < hulls.length; i++) if (hulls[i].d2 < (best ? best.d2 : Infinity)) best = hulls[i];
      if (!best) {
        size[slot].w = 0;
        continue;
      }
      at[slot].set(best.x, best.z, best.vx, best.vz);
      size[slot].set(best.length, best.beam, best.beaten, 1);
      best.d2 = Infinity; // taken
    }
  }

  // In the water's main, after its waves (g) are worked out: adds each wake's slope to g and its foam to the white water
  // (rapid). Reads vW, g, rapid, uTime, and the water's fade of a wave by its fineness (OW).
  const WAKE_GLSL = `/* glsl */
          float wakePx = length(fwidth(vW.xz));                         // taken before the loop, where every pixel runs it
          for (int i = 0; i < ${slots} && uWakeS[0].w > 0.5; i++) {       // the slots fill in order: none if the first is empty
            vec4 H = uWake[i], S = uWakeS[i];
            if (S.w < 0.5) continue;
            vec2 rel = vW.xz - H.xy; float L = S.x, speed = length(H.zw);
            if (dot(rel, rel) > L * L * 144.0) continue;                       // twelve of her lengths
            vec2 fwd = H.zw / speed, side = vec2(-fwd.y, fwd.x);
            float fromBow = L * 0.5 - dot(rel, fwd), across = dot(rel, side), off = abs(across), sgn = sign(across);
            if (fromBow < -L * 0.3) continue;
            float under = smoothstep(0.25, 1.5, speed), back = max(fromBow, 0.0);
            float k = 9.81 / max(speed * speed, 0.6);                          // waves that keep pace with her: 2 pi s^2 / g apart
            float arm = off - back * 0.354;                                   // metres outside the arms of the V (19.5 degrees)
            float spread = 0.7 + back * 0.09;
            vec2 hullAt = vec2(-dot(rel, fwd) / (L * 0.5), across / (S.y * 0.5));
            if (arm > 2.6 * spread && dot(hullAt, hullAt) > 4.8) continue;     // the still water beside the V, but for her bow's own wave
            float envelope = exp(-arm * arm / (spread * spread)) * exp(-back / (L * 3.0)) * under;
            // along each arm a short train of crests, feathered at 55 degrees to her track
            float phase = k * 1.5 * (back * 0.819 + off * 0.574);
            vec2 dPhase = k * 1.5 * (-fwd * 0.819 + side * sgn * 0.574);
            g -= dPhase * (0.022 * envelope * sin(phase)) * smoothstep(0.0, L * 0.3, back) * OW(k * 1.5);
            // inside the V, crests across her track
            float inside = smoothstep(0.5, -1.5, arm) * exp(-back / (L * 3.0)) * under * smoothstep(0.0, L, back);
            g += fwd * (0.012 * inside * k * sin(k * back)) * OW(k);
            // white water: folding along her sides from the bow, and churned behind her stern, spreading as it falls astern
            float bowWave = exp(-(length(hullAt) - 1.0) * 5.0) * smoothstep(0.9, 1.0, length(hullAt)) * smoothstep(-0.3, 0.7, -hullAt.x) * smoothstep(0.6, 2.0, speed);
            float astern = back - L, aft = max(astern, 0.0), wide = S.y * (0.35 + aft / (L * 2.5));
            float churn = exp(-off * off / (wide * wide)) * exp(-aft / (L * 1.4)) * smoothstep(-L * 0.05, L * 0.06, astern) * under;
            float roads = off / (wide * 1.4), white_ = S.z * under * exp(-roads * roads) * exp(-aft / (L * 2.4)); // the most there may be of her white road
            if (bowWave + churn + envelope * exp(-back / L) + white_ < 0.004) continue;
            float lace = seaLace(vW.xz * 2.0, uTime, wakePx * 2.0);
            // boiling up in torn patches at her sternpost, breaking into lace astern; the slower she goes, the less of it is white
            float boils = mix(smoothstep(0.34, 0.72, seaNoise(vW.xz * 0.9 + uTime * 0.21) * 0.55 + seaNoise(vW.xz * 2.9 - uTime * 0.33) * 0.45), 0.5, smoothstep(0.12, 0.6, wakePx));
            float stern = churn * mix(0.4, 1.0, smoothstep(1.0, 5.0, speed)) * mix(boils * (0.6 + 0.4 * lace), lace * 0.8, smoothstep(0.0, L * 0.6, aft));
            float armFoam = envelope * exp(-back / L) * lace * 0.6;                    // the bow wave's white running out along the arms a little way
            // screws beat air into it: a white road, torn at its edges, that turns milky and closes over a few lengths astern
            float torn = mix(seaNoise(vW.xz * 0.45 - uTime * 0.12), 0.5, smoothstep(0.4, 2.0, wakePx)), road = off / (wide * (0.9 + 0.5 * torn));
            white_ = S.z * under * smoothstep(-L * 0.05, L * 0.04, astern) * exp(-road * road) * exp(-aft / (L * 2.4)) * mix(0.6 + 0.4 * boils, 0.35 + 0.5 * torn, smoothstep(0.0, L * 1.5, aft));
            rapid = max(rapid, clamp(bowWave * (0.55 + 0.45 * lace) * (1.0 + 0.7 * S.z) + stern + armFoam + white_, 0.0, 1.0));
          }`;
  const WAKE_PARS = `/* glsl */
        uniform vec4 uWake[${slots}], uWakeS[${slots}];`;

  return { followWake, updateWakes, WAKE_GLSL, WAKE_PARS, wakeUniforms };
}
