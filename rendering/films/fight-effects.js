/**
 * What a fight throws up, shakes and sounds like: sparks off steel, blood and its stain, the swish of a miss, dust where a foot digs in, a
 * shaft that lodges, and a beam of light that lands. It answers what the engine's fights, projectiles and beams ask of a world, so that
 * one spread of each is the whole of the binding.
 *
 * ```js
 * import { createFightEffects } from 'roamwright/rendering/films/fight-effects.js';
 * import { createSoundscape } from 'roamwright/runtime/sound/soundscape.js';
 *
 * const sound = createSoundscape({ host: globalThis }),
 *   { blows, shafts, beams } = createFightEffects({ sound, burst: (kind, x, y, z, count) => console.log(count, kind) });
 * blows.onParry(0, 1.2, 0, { x: 0, y: 0, z: 0.5 }, 0, 1, false, false); // 18 white, 12 gold, and steel is heard
 * // a world's fights ask by themselves: createSceneCombat({ ...blows, ... }), createProjectilePool({ ...shafts, ... }), createEnergyBeams({ ...beams, ... })
 * ```
 * @level part
 * @need sparks, blood and sound for the fights of a film
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { fightFx } from '../../motion/fights/melee-state.js';

const SHAFT_HEARD = { shield: 95, body: 85, ground: 85 }; // metres
const GLINTS = { most: 2, each: 40 }; // motes off a shaft's head in one frame, and in a second

/**
 * @param {object} options
 * @param {(kind: string, x: number, y: number, z: number, count: number, size: number, speed: number, dx?: number, dz?: number, lit?: boolean) => void} options.burst
 *   Throws out particles (`createParticleBursts`): `gold`, `white`, `dust`, the blood of whoever is struck and the kinds of the beams.
 * @param {(kind: string, x: number, y: number, z: number, size: number, burns?: boolean) => void} [options.scar] Marks the ground (`createGroundMarks`).
 * @param {object} options.sound A soundscape (`createSoundscape`).
 * @param {(x: number, y: number, z: number, hard?: number) => void} [options.scuff] A foot planted hard (`createSceneFoley`).
 * @param {(x: number, y: number, z: number) => void} [options.bodyFalls] What the ground throws up under a body.
 * @param {(x: number, y: number, z: number, strength: number) => void} [options.impulse] Shakes the film's camera from a point.
 * @param {{ shake: number, shakeT: number, shakeDur: number }} [options.shaken] The record of a longer shake: a wing's blow, a beam that lands.
 * @param {(struck: object) => string} [options.bloodOf] The burst a wound bleeds in; `blood` unless a creature's is another.
 * @param {(x: number, z: number) => boolean} [options.onStone] Whether a shaft strikes stone there, and sparks.
 * @param {{ spawn: object, put: (pool: object) => void, pool: () => object, share?: () => number }} [options.motes] The particles of light
 *   (`createParticleSystem`): the record one is written into, what takes it, the pool of light and how much of it all is drawn, 0 to 1.
 * @param {(x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, life: number, alpha: number) => void} [options.darkPuff]
 *   One puff of dark smoke, for beams that are dark (`createParticleBursts().darkPuff`).
 * @param {string} [options.darkKind='shadow'] The beam that is smoke: it neither shakes nor raises dust.
 * @param {string[]} [options.gentleKinds=['gold']] Beams that land without a shake.
 * @param {() => number} [options.random]
 * @returns {{ blows: object, shafts: object, beams: object }} Options for `createSceneCombat`, `createProjectilePool` and `createEnergyBeams`.
 */
export function createFightEffects({
  burst,
  scar = () => {},
  sound,
  scuff = () => {},
  bodyFalls = () => {},
  impulse = () => {},
  shaken = { shake: 0, shakeT: 0, shakeDur: 1 },
  bloodOf = () => 'blood',
  onStone = () => false,
  motes = null,
  darkPuff = () => {},
  darkKind = 'shadow',
  gentleKinds = ['gold'],
  random = () => Math.random(),
}) {
  function shakeFor(strength) {
    shaken.shake = Math.max(shaken.shake, strength);
    shaken.shakeT = shaken.shakeDur = 0.6;
  }
  // One glowing mote, its values in the particles' own order: this runs for every mote of every frame, so no record is made for it.
  // `shape` and `heat` are e1 and e2 of rendering/effects/particles.js; left out, those of the last stay.
  function mote(x, y, z, vx, vy, vz, life, size, red, green, blue, drag, fall, shape, heat) {
    if (!motes) return;
    const { spawn } = motes;
    spawn.x = x;
    spawn.y = y;
    spawn.z = z;
    spawn.vx = vx;
    spawn.vy = vy;
    spawn.vz = vz;
    spawn.life = life;
    spawn.size = size;
    spawn.r = red;
    spawn.g = green;
    spawn.b = blue;
    spawn.drag = drag;
    spawn.grav = fall;
    if (shape !== undefined) spawn.e1 = shape;
    if (heat !== undefined) spawn.e2 = heat;
    motes.put(motes.pool());
  }
  function smoke(drag) {
    return (x, y, z, vx, vy, vz, size, life, alpha) => {
      if (motes) motes.spawn.drag = drag;
      darkPuff(x, y, z, vx, vy, vz, size, life, alpha);
    };
  }

  const blows = {
    onBodyLand(x, y, z) {
      bodyFalls(x, y, z);
      sound.placed(x, y, z, () => sound.thud(0.28));
    },
    onParry(x, y, z, struck, nx, nz, heavy, onShield) {
      const more = heavy ? 6 : 0;
      if (onShield) {
        burst('gold', x, y, z, 12 + more, 0.085, 4.8);
        burst('white', x, y, z, 9 + more, 0.065, 5.2);
        burst('dust', x, y - 0.08, z, 3, 0.36, 1.3);
      } else {
        burst('white', x, y, z, 18 + more, 0.095, 6.2);
        burst('gold', x, y, z, 12 + more, 0.07, 4.9);
      }
      scuff(struck.x - nx * 0.16, struck.y, struck.z - nz * 0.16, heavy ? 1.15 : 0.9);
      sound.placed(x, y, z, () => sound.clash(onShield, heavy));
      impulse(x, y, z, heavy ? 0.42 : onShield ? 0.3 : 0.22);
    },
    onHit(struck, y, nx, nz, wingHeight, wing, beast, heavy, kills, aloft) {
      const big = wing ? wingHeight : 0,
        blood = bloodOf(struck);
      burst(blood, struck.x, y, struck.z, (kills ? 26 : 14) + 40 * big, 0.3 + 0.7 * big, 2.6 + 5 * big, nx, nz);
      if (!aloft) scar(blood, struck.x + nx * 0.5, struck.y + 0.1, struck.z + nz * 0.5, 0.8);
      sound.placed(struck.x, y, struck.z, () => sound.thud(beast || wing ? 0.5 : heavy ? 0.38 : 0.3));
      impulse(struck.x, y, struck.z, wing ? 0.85 : beast ? 0.48 : heavy ? 0.38 : 0.22);
      if (wing) shakeFor(0.3);
    },
    onDodge(x, y, z, dodger) {
      scuff(dodger.x, dodger.y, dodger.z, 0.8);
      sound.placed(x, y, z, () => sound.swish());
    },
    onScuff: scuff,
  };

  const shafts = {
    // the light on a head in flight
    onGlint(at, along, dt) {
      const count = Math.min(GLINTS.most, Math.ceil(dt * GLINTS.each * (motes?.share?.() ?? 1)));
      for (let i = 0; motes && i < count; i++) {
        const back = 0.08 + random() * 0.34,
          life = 0.045 + random() * 0.035,
          size = 0.02 + random() * 0.015;
        motes.spawn.e3 = 0;
        const x = at.x - along.x * back,
          y = at.y - along.y * back,
          z = at.z - along.z * back;
        mote(x, y, z, along.x * 1.6, along.y * 1.6, along.z * 1.6, life, size, 0.95, 0.88, 0.74, 2, 0, 2, 1);
      }
    },
    onShieldHit(at) {
      burst('gold', at.x, at.y, at.z, 6, 0.06, 3.4);
      burst('dust', at.x, at.y - 0.04, at.z, 2, 0.25, 0.9);
      sound.placed(at.x, at.y, at.z, () => sound.clash(true, false), SHAFT_HEARD.shield);
    },
    onBodyHit(at) {
      sound.placed(at.x, at.y, at.z, () => sound.thud(0.24), SHAFT_HEARD.body);
    },
    onGroundHit(at) {
      if (onStone(at.x, at.z)) {
        burst('gold', at.x, at.y, at.z, 5, 0.05, 2.8);
        burst('dust', at.x, at.y + 0.04, at.z, 3, 0.32, 0.9);
      } else burst('dust', at.x, at.y + 0.04, at.z, 4, 0.42, 1.1);
      sound.placed(at.x, at.y, at.z, () => sound.thud(0.18), SHAFT_HEARD.ground);
    },
  };

  const beams = {
    onGatherDark: smoke(0),
    onSplashDark: smoke(1),
    onStreamDark: smoke(1),
    onGatherParticle: (x, y, z, vx, vy, vz, life, size, r, g, b) => mote(x, y, z, vx, vy, vz, life, size, r, g, b, 0, 0),
    onSplashParticle: (x, y, z, vx, vy, vz, life, size, r, g, b) => mote(x, y, z, vx, vy, vz, life, size, r, g, b, 1.2, -4, 2, 1),
    onStreamParticle: (x, y, z, vx, vy, vz, life, size, r, g, b, flame) =>
      mote(x, y, z, vx, vy, vz, life, size, r, g, b, 1, flame ? 1.2 : 0, flame ? 1 : 0),
    onWardParticle: (x, y, z, vx, vy, vz, life, size, r, g, b) => mote(x, y, z, vx, vy, vz, life, size, r, g, b, 1, 0, 2, 1),
    onHeadParticle: (x, y, z, vx, vy, vz, life, size, r, g, b) => mote(x, y, z, vx, vy, vz, life, size, r, g, b, 1, 0),
    // `met`: another beam, or a ward; `over`: metres over the ground, Infinity where none is near
    onLand(kind, to, size, met, over) {
      burst(kind, to.x, to.y, to.z, met ? 40 : 22, 0.3 * size, met ? 9 : 5.5, 0, 0, false);
      if (kind === darkKind) return;
      if (over < Infinity) burst('dust', to.x, to.y - over + 0.3, to.z, 8, 2.2 * size, 2.4);
      impulse(to.x, to.y, to.z, met ? clamp(0.5 * size, 0.32, 0.85) : clamp(0.26 * size, 0.18, 0.5));
      if (met && !gentleKinds.includes(kind)) shakeFor(0.16 * Math.min(1.6, size));
    },
    onScar: scar,
    // whoever wards or strains leans against it
    onBrace(actor, x, z) {
      const fight = fightFx(actor);
      fight.br = 0.2;
      fight.bx = x;
      fight.bz = z;
    },
  };
  return { blows, shafts, beams };
}
