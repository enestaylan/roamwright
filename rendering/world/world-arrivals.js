/**
 * Prepare what a visitor will see on arrival. A jump waits for the ground and nearby rooms. A lookout also needs the distant land and its materials.
 *
 * ```js
 * const world = { comers: { readyBefore: () => null, foresee: () => {} } };
 * const arrivals = createWorldArrivals(world, { places: [], isOpening: () => false });
 * arrivals.foresee({ x: 3, y: 2, z: 8 });
 * await arrivals.readyBefore({ x: 3, y: 2, z: 8 });
 * ```
 *
 * @level world
 * @need keep a visitor at the previous view until the new one can be drawn
 * @module
 */

/**
 * @param {object} world The camera, comers and land of `createWorld`, read when needed.
 * @param {object} options
 * @param {object[]} options.places Places with a `sight` overlook the distant country.
 * @param {() => boolean} options.isOpening Whether the first picture is still covered.
 * @returns {object} `foresee(at)` starts work in advance. `first()` and `readyBefore(at)` give a promise or null when ready.
 */
export function createWorldArrivals(world, { places, isOpening }) {
  const overlooks = target => world.farLand && target && places.some(place => place.name === target && place.sight);
  const readyBefore = at => {
    const waits = [world.land?.laidBefore?.(at), world.comers.readyBefore(at)].filter(Boolean);
    if (overlooks(at.place)) {
      // The last trees can be hung but still hidden while the card links their material.
      const country = world.farLand,
        visible = country.beforeView(isOpening()),
        linked = () => world.newcomers?.whenLinked(country.group),
        ready = visible ? visible.then(linked) : linked();
      if (ready) waits.push(ready);
    }
    return waits.length ? Promise.all(waits).then(() => {}) : null;
  };
  const foresee = at => {
    world.land?.foresee?.(at);
    world.comers.foresee(at);
  };
  function first() {
    const { camera } = world,
      { x, y, z } = camera.position,
      place = world.views?.now?.()?.place;
    if (!overlooks(place) && !world.comers.isWithin({ x, y, z })) return null;
    const ahead = camera.getWorldDirection(camera.position.clone());
    return readyBefore({ x, y, z, place, look: ahead.add(camera.position) });
  }
  return { first, readyBefore, foresee };
}
