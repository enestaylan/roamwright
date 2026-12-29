/**
 * What the wind takes off all at once: the dust about a ship's prow, a smoke, a swarm. It lifts, draws away faster and faster, and is out of sight
 * after a few seconds; it can be put back.
 *
 * ```js
 * const dust = new THREE.Group(); // what hangs in the air
 * scene.add(dust);
 * const blown = createBlownOff(dust, { lasts: 6 });
 * blown.set(true); // it goes
 * blown.step(dt); // each frame
 * ```
 *
 * @level matter
 * @need smoke, dust or a swarm that the wind carries off at once
 * @module
 */

/**
 * Makes it.
 *
 * @param {Object3D} group What is blown off, at its own origin until then.
 * @param {object} [options]
 * @param {number} [options.up=0.9] How fast it rises, metres a second.
 * @param {number} [options.gains=0.55] How it gathers way along z: metres by the square of the seconds.
 * @param {number} [options.lasts=6] The seconds until it is out of sight.
 * @returns {{ set: (isGone: boolean) => void, isGone: () => boolean, step: (delta: number) => void }} What sends it off or puts it back, whether it
 *   has been sent, and what moves it.
 */
export function createBlownOff(group, { up = 0.9, gains = 0.55, lasts = 6 } = {}) {
  let gone = false,
    since = 0;
  const place = () => group.position.set(0, up * since, gains * since * since);
  return {
    set(isGone) {
      [gone, since] = [isGone, 0];
      group.visible = true;
      place();
    },
    isGone: () => gone,
    step(delta) {
      if (!gone || !group.visible) return;
      since += delta;
      place();
      group.visible = since < lasts;
    },
  };
}
