/**
 * What is heard in the streets of a large town of today, as rows for `createSoundPlaces`: horns out of the traffic, each from the car that sounds it, a siren that goes by behind the
 * houses, cups at the tables outside.
 *
 * ```js
 * const sound = createSoundscape({ host: {}, listenerAt: () => camera.position }),
 *   streets = { traffic: null }; // a `createStreetTraffic`, once it is there
 * const places = createSoundPlaces(streetSounds({ traffic: () => streets.traffic, heightAt: () => 0, sirens: [[90, 3, -30]], tables: [[4, 0.8, 9]] }));
 * places.play(sound, 18.5); // as `also` of `createWorldSound`
 * ```
 *
 * @level place
 * @need the noise of a city's streets: horns, a siren far off, cups at the tables
 * @module
 */

const TAPS = [[0.1], [0.12, 0.12], [0.5], [0.1, 0.6]], // seconds: how a horn is pressed
  WAILS = [3.4, 3.4, 0.5]; // seconds from one wail of a siren to the next; now and then it yelps

const pick = (list, random) => list[Math.floor(random() * list.length)];

/**
 * @param {object} o
 * @param {() => { vehicles: object[], behind: (vehicle: object, metres: number, into: object) => { x: number, z: number } | null } | null | undefined} [o.traffic] What drives
 *   (`createStreetTraffic`), once it is there. @param {(x: number, z: number) => number} [o.heightAt] The ground's height.
 * @param {number[][]} [o.sirens=[]] `[x, y, z]` places where a siren goes by. @param {number[][]} [o.tables=[]] Those of the tables outside.
 * @param {number[]} [o.patience=[2, 9]] Seconds from one horn to the next, at the least and at the most. @param {number} [o.pitch=420] Hertz, of a horn in the middle of them all.
 * @returns {import('./sound-places.js').SoundPlace[]}
 */
export function streetSounds({ traffic = () => null, heightAt = () => 0, sirens = [], tables = [], patience = [2, 9], pitch = 420 }) {
  const someCar = () => {
    const driving = traffic(),
      car = driving?.vehicles.length ? pick(driving.vehicles, Math.random) : null,
      at = car && driving.behind(car, 0, {});
    return at ? [at.x, heightAt(at.x, at.z) + 1, at.z] : null;
  };
  return [
    { voice: 'carHorn', at: someCar, every: patience, heard: 240, with: random => ({ pitch: pitch * (0.76 + 0.5 * random()), taps: pick(TAPS, random) }) }, // prettier-ignore
    ...(sirens.length ? [{ voice: 'siren', at: sirens, every: [50, 130], heard: 520, strength: 1.4, with: random => ({ every: pick(WAILS, random), long: 8 + 6 * random() }) }] : []), // prettier-ignore
    ...(tables.length ? [{ voice: 'glass', at: tables, every: [0.6, 2.4], heard: 30, hours: [7, 24] }] : []),
  ];
}
