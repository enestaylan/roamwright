/**
 * What a small world sounds like: wind that grows with height and with the speed one flies at, the sea at its shore, rain, talk among the houses by day, songbirds in the
 * open, crickets and an owl at night, and the visitor's own steps. It is `createSoundscape` with those rules in it.
 *
 * ```js
 * const sound = createWorldSound({ camera, groundAt, air: sky.env, player: visitor.player, homes });
 * sound.mute(false); // in the visitor's own click
 * sound.update(1 / 60); // each frame
 * ```
 *
 * @level world
 * @need sound: wind, sea, rain, birds, talk and steps
 * @module
 */
import { clamp, sstep } from '../../math/numbers/scalar.js';
import { SOUND_BEDS, createSoundscape } from './soundscape.js';

const MOTOR = { name: 'motor', type: 'bandpass', frequency: 84, q: 2.6, pink: true };
const HIGH = 120, // metres up, where only the wind is left
  TOWN = 70, // metres from a house within which its street is heard
  RUSH = [6, 60], // metres a second through the air from which the wind of one's own way is heard, and at which it is loudest
  SHORE = [1.5, 14]; // metres the ground stands over the sea where the surf is heard fully, and no more

/**
 * @param {object} options
 * @param {{ position: { x: number, y: number, z: number }, matrixWorld: { elements: ArrayLike<number> } }} options.camera The ears.
 * @param {(x: number, z: number) => number} options.groundAt
 * @param {{ day: number, rain: number, gust?: number }} options.air The sky's state (`createWorldSky`): how much day it is and how much it rains.
 * @param {{ grounded: boolean, vx: number, vy?: number, vz: number } | null} [options.player=null] The visitor (`createWalkAndFly`), whose steps are heard, and whose flight.
 * @param {{ x: number, z: number }[]} [options.homes=[]] Where people live.
 * @param {number | null} [options.seaLevel=null] Height of the sea, metres.
 * @param {(x: number, z: number, inside: boolean) => string} [options.surfaceAt] What a foot falls on there, a name `footstep` knows; earth unless given.
 * @param {(sound: object, about: { low: number, town: number, day: number, dry: number }) => void} [options.also] More of the place's own, four
 *   times a second: `low` 1 on the ground and 0 high up, `town` how near the houses are, `dry` 0 in the rain.
 * @param {ReturnType<import('./life-sounds.js').createLifeSounds>} [options.life] Nearby people, games, buses and fountains. Replaces the distant murmur of houses and quiets the street indoors.
 * @param {object} [options.soundscape] More for `createSoundscape`.
 * @returns {object} The soundscape, silent until `mute(false)`; `update(seconds)`, once a frame.
 */
export function createWorldSound({
  camera,
  groundAt,
  air,
  player = null,
  homes = [],
  seaLevel = null,
  surfaceAt = () => 'earth',
  also = () => {},
  life,
  soundscape = {},
}) {
  const about = { low: 1, town: 0, day: 1, dry: 1 };

  let inside = false;
  function soundOfThePlace(sound, now) {
    const { x, y, z } = camera.position,
      ground = groundAt(x, z),
      up = clamp((y - ground) / HIGH, 0, 1),
      gust = air.gust ?? 0,
      rush = player && !player.grounded ? sstep(RUSH[0], RUSH[1], Math.hypot(player.vx, player.vy ?? 0, player.vz)) : 0,
      { random } = sound;
    let near = Infinity;
    for (const home of homes) near = Math.min(near, Math.hypot(home.x - x, home.z - z));
    about.low = 1 - up;
    about.town = clamp(1 - near / TOWN, 0, 1) * about.low;
    about.day = air.day;
    about.dry = 1 - air.rain;
    const { low, town, day, dry } = about,
      heard = life?.mix(sound),
      outside = heard?.inside ? 0.12 : 1,
      shore = seaLevel === null ? 0 : low * sstep(SHORE[1], SHORE[0], ground - seaLevel);
    inside = heard?.inside ?? false;
    sound.bedTo('wind', outside * (0.03 + 0.07 * up + 0.04 * gust * gust + 0.13 * rush), rush > 0 ? 0.35 : 1.2, now);
    sound.bedFilterTo('wind', 260 + 420 * up + 180 * gust + 700 * rush, rush > 0 ? 0.4 : 1.5, now);
    sound.bedTo('water', outside * 0.22 * shore, 0.5, now);
    sound.bedTo('rain', outside * 0.9 * air.rain * (0.45 + 0.55 * low), 0.8, now);
    if (life?.hasBuses) {
      sound.bedTo('motor', heard.motor, 0.19, now);
      if (heard.motor) sound.bedFilterTo('motor', heard.hz, 0.16, now);
    }
    if (heard) sound.bedTo('stream', heard.stream, 0.32, now);
    sound.bedTo('crowd', heard?.crowd ?? 0.05 * town * day, 0.6, now);
    sound.bedTo('talk', heard?.talk ?? 0.03 * town * day, 0.5, now);
    if (!inside && low > 0.2) {
      if (shore > 0.3 && random() < 0.04 * day * dry) sound.around(20, 60, 14, () => sound.gull(low));
      if (random() < 0.05 * day * dry) sound.around(8, 35, 4, () => sound.song(0.9 * low));
      if (town < 0.5 && random() < 0.4 * (1 - day) * dry) sound.around(3, 14, 0, () => sound.crickets(low));
      if (day < 0.4 && random() < 0.006 * dry) sound.around(25, 70, 6, () => sound.hoot(1.6 * low));
      if (!heard && town > 0.3 && random() < 0.008 * day) sound.around(15, 45, 1, () => sound.hammer(0.9 * low));
    }
    also(sound, about);
  }

  return createSoundscape({
    listenerAt: () => camera.position,
    listenerMatrix: () => camera.matrixWorld.elements,
    groundAt,
    walkingSpeed: () => (player?.grounded ? Math.hypot(player.vx, player.vz) : 0),
    onFootfall: sound => sound.footstep(surfaceAt(camera.position.x, camera.position.z, inside), 1),
    onTick: soundOfThePlace,
    ...soundscape,
    ...(life?.hasBuses && { beds: [...(soundscape.beds ?? SOUND_BEDS), MOTOR] }),
  });
}

/**
 * Lets a sound begin with the visitor's first touch or key, since a browser lets no page sound before it; at once where that has been, as on the way in.
 * Opening the device can hold up a frame. Open it silently during loading and connect the voices after the first picture.
 *
 * @param {{ prepare?: () => void, mute?: (isMuted: boolean) => void, ctx?: AudioContext | null }} sound
 * @param {object} [host=globalThis] The browser's window.
 * @param {{ after?: Promise<unknown> }} [when] What the sound waits for, even where the touch has been: a world's first picture.
 * @returns {() => void} Ends it: silent, and the browser's sound closed.
 */
export function soundFromFirstTouch(sound, host = globalThis, { after = null } = {}) {
  const touches = ['click', 'pointerup', 'keydown'],
    still = () => touches.forEach(touch => host.removeEventListener(touch, wake, true));
  let isOver = false;
  const begin = () => isOver || sound.mute?.(false);
  function wake() {
    still();
    if (after) {
      sound.prepare?.();
      void after.then(begin);
    } else begin();
  }
  if (host.navigator?.userActivation?.hasBeenActive) wake();
  else touches.forEach(touch => host.addEventListener(touch, wake, true));
  return () => {
    isOver = true;
    still();
    sound.mute?.(true);
    void sound.ctx?.close?.();
  };
}
