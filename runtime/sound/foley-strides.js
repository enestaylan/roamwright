/**
 * Footfalls of a scene's cast, seen and heard: each walker is followed by the distance it covers, and at every stride (a boot's,
 * or a hoof's in a four-beat gait) the ground under that foot answers by its kind: a splash in shallow water, mud flecks and a
 * wet print in mud, a puff of dust or ash and a print in sand, ash or earth, sparks off stone under a galloping hoof. The same
 * footfall is heard through a soundscape (`createSoundscape`) when it can sound; the dust and prints come whether it can or not.
 * Lunges and falls raise the same kinds of dust (`scuff`, `bodyFall`), and aboard a ship the timbers creak now and then.
 *
 * The world tells the ground's kind under a point (`surfaceAt`), and draws the bursts and prints (`burst`, `print`): the kinds
 * of burst asked for are `spray`, `mud`, `dust`, `ash` and `gold` (sparks), as `createParticleBursts` knows them. Nothing is
 * allocated in `update`.
 *
 * ```js
 * const foley = createStrideFoley({
 *   ...{ sound: { ready: false }, groundAt, listenerAt: () => eye, burst() {}, print() {} },
 *   surfaceAt: () => ({ kind: 'sand', audioKind: 'sand', waterY: -Infinity }), // what lies under a foot
 * });
 * ```
 *
 * @level part
 * @need footsteps that are heard and leave prints, on sand, stone or wood
 * @module
 */

import { clamp } from '../../math/numbers/scalar.js';

/**
 * The ground under a point, as `surfaceAt` tells it.
 * @typedef {object} FoleySurface
 * @property {'water' | 'mud' | 'ash' | 'sand' | 'earth' | 'stone' | 'wood' | string} kind What a foot meets.
 * @property {'earth' | 'sand' | 'stone' | 'wood'} audioKind How a footfall on it sounds (`footstep`).
 * @property {number} waterY The water's surface over it, metres, where `kind` is `water`.
 */

/**
 * Makes the footfalls of a scene's cast. Call `begin()` and `follow(walker)` for each of the cast when a scene starts,
 * `update(dt)` once a frame while it plays, and `clear()` when it ends. A walker is any record with `x`, `y`, `z` (metres, its
 * feet) and `yaw` (radians, turned from +z towards +x).
 *
 * @param {object} options
 * @param {object} options.sound A soundscape (`createSoundscape`): `ready`, `placed`, `footstep`, `splash`, `timberCreak`.
 * @param {(x: number, y: number, z: number) => FoleySurface} options.surfaceAt The ground under a foot at (x, y, z); the record may
 *   be reused between calls.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height at (x, z), metres.
 * @param {() => { x: number, z: number }} options.listenerAt Where the camera is: footfalls far from it are not shown or heard.
 * @param {(kind: string, x: number, y: number, z: number, count: number, size: number, speed: number) => void} options.burst
 *   Throws out a burst of particles of a kind.
 * @param {(kind: 'boot' | 'hoof', x: number, y: number, z: number, yaw: number, scale: number, wet: boolean) => void} options.print
 *   Leaves a print in the ground.
 * @param {(walker: object, dust: number, sweat: number) => void} [options.wear] Adds dust and sweat to a walker's clothes.
 * @param {(x: number, y: number, z: number, strength: number) => void} [options.shake] Shakes a camera near a galloping hoof.
 * @param {(walker: object) => boolean} [options.active] Whether a walker is in the scene now (a storm's dust settles on it).
 * @param {(walker: object) => boolean} [options.tracks] Whether a walker's feet raise footfalls now: not one lying dead, carried,
 *   or flying.
 * @param {(walker: object) => 'feet' | 'hooves' | 'none'} [options.gait] How a walker goes: on two feet, on hooves (a horse and its
 *   rider), or on feet that leave no mark worth showing.
 * @param {(walker: object) => number} [options.bodyScale] A walker's size against a grown person's (its prints' and step's scale).
 * @param {() => number} [options.dustStorm] How thick a storm's dust is (0: none); it settles on the cast at 0.025 of it a second.
 * @param {() => boolean} [options.aboard] Whether the scene is on a ship's deck (its timbers creak).
 * @param {() => number} [options.gust] The wind's gust, 0 to 1: the timbers creak more often and louder in it.
 * @param {() => number} [options.random] Numbers in [0, 1) (Math.random by default).
 * @param {number} [options.stepStride=0.82] Metres between two footfalls of a walker.
 * @param {number} [options.hoofStride=1.05] Metres between two hoof beats of a mount.
 * @param {number} [options.stepHeard=38] Metres within which a footfall is heard.
 * @param {number} [options.stepShown=54] Metres within which a footfall raises dust, splashes or prints.
 * @param {number} [options.hoofShown=76] Metres within which a hoof does.
 * @param {number} [options.heardPerFrame=2] Footfalls heard in one frame at most, however large the cast.
 * @param {number} [options.shownPerFrame=6] Footfalls that throw a burst in one frame at most.
 * @returns {{ begin: () => void, follow: (walker: object) => void, update: (dt: number) => void, clear: () => void,
 *   scuff: (x: number, y: number, z: number, intensity?: number) => void, bodyFall: (x: number, y: number, z: number) => void }}
 */
export function createStrideFoley({
  sound,
  surfaceAt,
  groundAt,
  listenerAt,
  burst,
  print,
  wear = () => {},
  shake = () => {},
  active = () => true,
  tracks = () => true,
  gait = () => 'feet',
  bodyScale = () => 1,
  dustStorm = () => 0,
  aboard = () => false,
  gust = () => 0,
  random = () => Math.random(),
  stepStride = 0.82,
  hoofStride = 1.05,
  stepHeard = 38,
  stepShown = 54,
  hoofShown = 76,
  heardPerFrame = 2,
  shownPerFrame = 6,
}) {
  const followed = new WeakMap(), // walker -> { x, z, gone, side, beat }, made once a walker and reused
    cast = [],
    counts = { heard: 0, shown: 0 };
  let creakIn = 1.6;

  // A boot's fall: the foot on the side it is now, a hand's breadth off the walker's line.
  function bootStep(a, rec, speed, distSq, canHear) {
    rec.side = -rec.side;
    const scale = bodyScale(a),
      cos = Math.cos(a.yaw),
      sin = Math.sin(a.yaw),
      fx = a.x + cos * 0.1 * rec.side * scale,
      fz = a.z - sin * 0.1 * rec.side * scale,
      surf = surfaceAt(fx, a.y, fz),
      running = speed > 2.4;

    wear(
      a,
      surf.kind === 'sand' || surf.kind === 'ash' ? 0.015 : surf.kind === 'mud' ? 0.022 : surf.kind === 'earth' ? 0.008 : 0,
      running ? 0.012 : 0.003,
    );

    if (distSq <= stepShown * stepShown && counts.shown < shownPerFrame) {
      if (surf.kind === 'water') {
        burst('spray', fx, surf.waterY + 0.03, fz, running ? 6 : 3, running ? 0.34 : 0.22, running ? 2.4 : 1.5);
        counts.shown++;
      } else if (surf.kind === 'mud') {
        burst('mud', fx, a.y + 0.04, fz, running ? 5 : 2, 0.22, running ? 2.1 : 1.3);
        print('boot', fx, a.y, fz, a.yaw, scale, true);
        counts.shown++;
      } else if (surf.kind === 'sand') {
        burst('dust', fx, a.y + 0.05, fz, running ? 3 : 1, running ? 0.42 : 0.25, running ? 0.95 : 0.52);
        print('boot', fx, a.y, fz, a.yaw, scale, false);
        counts.shown++;
      } else if (surf.kind === 'ash') {
        burst('ash', fx, a.y + 0.05, fz, running ? 3 : 2, running ? 0.44 : 0.28, running ? 0.9 : 0.5);
        print('boot', fx, a.y, fz, a.yaw, scale, false);
        counts.shown++;
      } else if (surf.kind === 'earth') {
        print('boot', fx, a.y, fz, a.yaw, scale, false);
        if (running) {
          burst('dust', fx, a.y + 0.05, fz, 2, 0.32, 0.72);
          counts.shown++;
        }
      }
    }

    if (canHear && distSq <= stepHeard * stepHeard && counts.heard < heardPerFrame) {
      const weight = clamp(0.65 + speed * 0.12, 0.65, 1.15);
      if (surf.kind === 'water') sound.placed(fx, surf.waterY, fz, () => sound.splash(0.32), stepHeard);
      else sound.placed(fx, a.y, fz, () => sound.footstep(surf.audioKind, weight), stepHeard);
      counts.heard++;
    }
  }

  // A hoof's strike, the next of a four-beat gait: fore and hind, left and right, about the mount's middle.
  function hoofStep(a, rec, speed, distSq, canHear) {
    const beat = (rec.beat = (rec.beat + 1) & 3),
      fore = beat < 2 ? 0.46 : -0.46,
      across = beat & 1 ? 0.18 : -0.18,
      cos = Math.cos(a.yaw),
      sin = Math.sin(a.yaw),
      hx = a.x + sin * fore + cos * across,
      hz = a.z + cos * fore - sin * across,
      hy = groundAt(hx, hz),
      surf = surfaceAt(hx, hy, hz),
      gallop = clamp((speed - 2.2) / 4.5, 0, 1);

    wear(a, surf.kind === 'sand' || surf.kind === 'ash' ? 0.014 : surf.kind === 'mud' ? 0.02 : 0.006, 0.004 + 0.01 * gallop);

    if (beat === 0 && gallop > 0.45 && distSq < 28 * 28) shake(hx, hy, hz, clamp((speed - 3.2) * 0.045, 0.08, 0.24));

    if (distSq <= hoofShown * hoofShown && counts.shown < shownPerFrame) {
      if (surf.kind === 'water') {
        burst('spray', hx, surf.waterY + 0.04, hz, 5 + Math.round(6 * gallop), 0.32 + 0.24 * gallop, 2.2 + 1.8 * gallop);
        if (canHear && distSq <= stepHeard * stepHeard) {
          sound.placed(hx, surf.waterY, hz, () => sound.splash(0.45 + 0.3 * gallop), stepHeard);
        }
        counts.shown++;
      } else if (surf.kind === 'mud') {
        burst('mud', hx, hy + 0.06, hz, 4 + Math.round(5 * gallop), 0.28 + 0.14 * gallop, 1.9 + 1.6 * gallop);
        print('hoof', hx, hy, hz, a.yaw, 1.05, true);
        counts.shown++;
      } else if (surf.kind === 'sand' || surf.kind === 'ash') {
        burst(
          surf.kind === 'ash' ? 'ash' : 'dust',
          hx,
          hy + 0.08,
          hz,
          2 + Math.round(4 * gallop),
          0.38 + 0.38 * gallop,
          0.85 + 1.1 * gallop,
        );
        print('hoof', hx, hy, hz, a.yaw, 1, false);
        counts.shown++;
      } else if (surf.kind === 'earth') {
        print('hoof', hx, hy, hz, a.yaw, 0.96, false);
        if (speed > 2.1) {
          burst('dust', hx, hy + 0.07, hz, 2 + Math.round(3 * gallop), 0.32 + 0.3 * gallop, 0.75 + 0.95 * gallop);
          counts.shown++;
        }
      } else if (surf.kind === 'stone' && gallop > 0.4 && beat === 0) {
        burst('gold', hx, hy + 0.04, hz, 3, 0.04, 2.2);
        counts.shown++;
      }
    }
  }

  return {
    /** Starts a new scene: no walker is followed until `follow`, and the timbers' next creak is a second or two off. */
    begin() {
      cast.length = 0;
      creakIn = 1.2 + random() * 1.5;
    },

    /**
     * Follows a walker of the scene from where it stands now, its first footfall half a stride off.
     * @param {object} walker
     */
    follow(walker) {
      cast.push(walker);
      let rec = followed.get(walker);
      if (!rec) {
        rec = { x: walker.x, z: walker.z, gone: stepStride * 0.5, side: 1, beat: 0 };
        followed.set(walker, rec);
      } else {
        rec.x = walker.x;
        rec.z = walker.z;
        rec.gone = stepStride * 0.5;
        rec.side = 1;
        rec.beat = 0;
      }
    },

    /**
     * Once a frame: the footfalls of every walker that covered a stride, a storm's dust on the cast, and the timbers aboard.
     * @param {number} dt Seconds since the last frame.
     */
    update(dt) {
      const canHear = sound.ready(),
        at = listenerAt(),
        cx = at.x,
        cz = at.z,
        storm = dustStorm(),
        stormDust = storm > 0 ? storm * dt * 0.025 : 0;
      counts.heard = 0;
      counts.shown = 0;

      for (let i = 0; i < cast.length; i++) {
        const a = cast[i],
          rec = followed.get(a);
        if (!rec) continue;
        if (stormDust && active(a)) wear(a, stormDust, 0);
        const dx = a.x - rec.x,
          dz = a.z - rec.z;
        rec.x = a.x;
        rec.z = a.z;
        if (!tracks(a)) continue;
        const moved = Math.hypot(dx, dz);
        if (moved < 0.004 || moved > 2.8) continue; // idle jitter, or a walker set down somewhere else at once
        const way = gait(a),
          stride = way === 'hooves' ? hoofStride : stepStride;
        rec.gone += moved;
        if (rec.gone < stride) continue;
        rec.gone -= stride;
        if (rec.gone > stride) rec.gone = 0;
        const distSq = (a.x - cx) * (a.x - cx) + (a.z - cz) * (a.z - cz),
          speed = moved / Math.max(dt, 0.016);
        if (way === 'hooves') hoofStep(a, rec, speed, distSq, canHear);
        else if (way === 'feet') bootStep(a, rec, speed, distSq, canHear);
      }

      // The timbers and rigging of a ship creak now and then, more often in a gust, somewhere along its deck: the deck lies
      // along z with its middle at the origin, as a ship's own space is built.
      if (canHear && aboard()) {
        const g = gust();
        creakIn -= dt * (1 + 0.5 * g);
        if (creakIn <= 0) {
          creakIn = 2.6 + random() * 2.8;
          const side = random() < 0.5 ? -1 : 1,
            along = (random() - 0.5) * 18,
            height = random() < 0.45 ? 4.5 : 0.6,
            strength = 0.65 + 0.5 * gust();
          sound.placed(side * 2.8, height, along, () => sound.timberCreak(strength), 60);
        }
      }
    },

    /** Ends the scene: no walker is followed. */
    clear() {
      cast.length = 0;
    },

    /**
     * The ground's answer to a foot planted hard at (x, y, z), in a lunge, a parry or a dodge: a splash, mud and a wet print,
     * ash or dust and a print; nothing on boards, a little grit off stone only at full force.
     * @param {number} x Metres.
     * @param {number} y Metres.
     * @param {number} z Metres.
     * @param {number} [intensity=1] 0 to 1.
     */
    scuff(x, y, z, intensity = 1) {
      const surface = surfaceAt(x, y, z);
      if (surface.kind === 'wood') return;
      if (surface.kind === 'water') {
        burst('spray', x, surface.waterY + 0.03, z, Math.ceil(5 * intensity), 0.28 * intensity, 2.1);
      } else if (surface.kind === 'mud') {
        burst('mud', x, y + 0.06, z, Math.ceil(5 * intensity), 0.26 * intensity, 1.9);
        print('boot', x, y, z, random() * 6.28, 1.05, true);
      } else if (surface.kind === 'ash') {
        burst('ash', x, y + 0.09, z, Math.ceil(4 * intensity), 0.52 * intensity, 0.9);
        print('boot', x, y, z, random() * 6.28, 1.05, false);
      } else if (surface.kind === 'sand') {
        burst('dust', x, y + 0.09, z, Math.ceil(4 * intensity), 0.55 * intensity, 0.95);
        print('boot', x, y, z, random() * 6.28, 1.05, false);
      } else if (surface.kind === 'earth') {
        burst('dust', x, y + 0.08, z, Math.ceil(3 * intensity), 0.46 * intensity, 0.85);
        print('boot', x, y, z, random() * 6.28, 1, false);
      } else if (intensity > 0.85) {
        burst('stoneDust', x, y + 0.06, z, 2, 0.34, 0.7);
      }
    },

    /**
     * The ground's answer to a body falling at (x, y, z): a great splash, mud thrown up, a plume of ash or dust. Boards and
     * stone give only the grit that lies on them, in its own pale colour: 'dust' has that of the land around.
     * @param {number} x Metres.
     * @param {number} y Metres.
     * @param {number} z Metres.
     */
    bodyFall(x, y, z) {
      const surface = surfaceAt(x, y, z);
      if (surface.kind === 'water') {
        burst('spray', x, surface.waterY + 0.04, z, 16, 0.65, 3.2);
      } else if (surface.kind === 'mud') {
        burst('mud', x, y + 0.1, z, 12, 0.48, 2.5);
        burst('dust', x, y + 0.12, z, 4, 0.75, 0.75);
      } else if (surface.kind === 'ash') {
        burst('ash', x, y + 0.14, z, 9, 1.15, 0.95);
      } else if (surface.kind === 'wood') {
        burst('stoneDust', x, y + 0.1, z, 2, 0.3, 0.55);
      } else if (surface.kind === 'stone') {
        burst('stoneDust', x, y + 0.1, z, 4, 0.6, 0.75);
      } else {
        burst('dust', x, y + 0.14, z, 8, 1.18, 0.95);
      }
    },
  };
}
