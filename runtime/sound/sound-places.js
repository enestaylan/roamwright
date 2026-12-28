/**
 * What sounds where in a place, how often and at which hours: a ship's horn at its landing, a bell at its stop, a player on his stool, glasses at the café tables. Each
 * is a row of data; one that moves gives its place anew each time.
 *
 * ```js
 * const sound = createSoundscape({ host: {}, listenerAt: () => camera.position }),
 *   tram = { position: [4, 2, 9], speed: 3 };
 * const places = createSoundPlaces([
 *   { voice: 'shipHorn', with: { pitch: 120 }, at: [104, 8, 452], every: [70, 140], heard: 900 }, // one place
 *   { voice: 'gull', at: [[-40, 6, 420], [60, 8, 440]], every: [3, 9], hours: [6, 20] }, // any one of several, by day
 *   { voice: 'bell', at: () => tram.position, every: [20, 40], when: () => tram.speed > 0 }, // where it is just now
 * ]);
 * places.play(sound, sky.getHour()); // each frame, or as `also` of `createWorldSound`
 * ```
 *
 * @level part
 * @need a horn heard from the landing, a bell from the tram, music from who plays it
 * @module
 */

/** Whether an hour lies between two; from evening on into the morning where the first is the later. */
export const isBetween = (hour, [from, to]) => (from <= to ? hour >= from && hour < to : hour >= from || hour < to);

const placeOf = (at, random) => {
  const place = typeof at === 'function' ? at() : Array.isArray(at[0]) ? at[Math.floor(random() * at.length)] : at;
  return Array.isArray(place) ? { x: place[0], y: place[1], z: place[2] } : place;
};

/**
 * @typedef {object} SoundPlace
 * @property {string} voice The name of a voice of the soundscape.
 * @property {number[] | number[][] | (() => { x: number, y: number, z: number } | number[] | null)} at Where: a place, several of which one is taken each time, or a function; null keeps it silent.
 * @property {number[]} every The least and the most seconds from one time to the next. @property {number} [heard=160] Metres.
 * @property {number} [strength=1] @property {object | ((random: () => number) => object)} [with] What the voice is given besides, or what gives it.
 * @property {number[]} [hours] From when to when, 0 to 24; at any hour if not given. @property {() => boolean} [when] Whether it may sound just now.
 */

/**
 * @param {SoundPlace[]} rows
 * @returns {{ play: (sound: object, hour?: number) => void }} `play`, a few times a second while the soundscape sounds.
 */
export function createSoundPlaces(rows) {
  const next = rows.map(() => null); // the context's time at which each is due
  return {
    play(sound, hour = 12) {
      if (!sound.ready()) return;
      const now = sound.ctx.currentTime,
        { random } = sound;
      rows.forEach(({ voice, at, every: [least, most], heard = 160, strength = 1, with: more, hours, when }, i) => {
        const wait = least + (most - least) * random();
        // none begins as the sound does, all at once
        next[i] ??= now + wait * random();
        if (now < next[i]) return;
        next[i] = now + wait;
        if ((hours && !isBetween(hour, hours)) || (when && !when())) return;
        const place = placeOf(at, random);
        if (!place) return;
        sound.placed(place.x, place.y, place.z, () => sound[voice](strength, typeof more === 'function' ? more(random) : more), heard);
      });
    },
  };
}
