/**
 * A light left NaN draws every lit surface black, with no error of its own: this says so, once, so that a page's checks fail on it rather
 * than ship a black world.
 *
 * ```js
 * const sun = { intensity: 2 }; // or a light of Three.js
 * const watch = createLightWatch({ sun });
 * watch(); // each frame, after the lights are set
 * ```
 *
 * @level page
 * @need a word in the log where a broken light would draw the world black
 * @module
 */

/**
 * @param {Record<string, { intensity: number }>} lights By the name they are called in what is said.
 * @param {(text: string) => void} [say]
 * @returns {() => void} Asked once a frame, after the lights are set.
 */
export function createLightWatch(lights, say = text => console.error(text)) {
  const watched = Object.entries(lights);
  let hasSaid = false;
  return () => {
    if (hasSaid || watched.every(([, light]) => Number.isFinite(light.intensity))) return;
    hasSaid = true;
    const read = watched.map(([name, light]) => `${name} ${light.intensity}`).join(', ');
    say(`environment: a light is not a number (${read}): every lit surface draws black`);
  };
}
