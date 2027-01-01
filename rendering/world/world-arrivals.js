/**
 * Prepare what a visitor will see on arrival. A jump waits for the ground and nearby rooms. A lookout also needs the distant land and its materials.
 *
 * ```js
 * const world = { comers: { readyBefore: () => null, foresee: () => {} } };
 * const arrivals = createWorldArrivals(world, { places: [], isOpening: () => false });
 * arrivals.waitNear({ x: 0, z: 0, radius: 90, ready: Promise.resolve(), group: new THREE.Group() });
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
 *   In a world's build, `world.waitNear({ x, z, radius, ready, group })` holds arrivals within that many metres until
 *   a landmark's construction promise resolves and the materials in its group are linked. Other arrivals go on as usual.
 */
export function createWorldArrivals(world, { places, isOpening }) {
  const pending = new Set(),
    overlooks = target => world.farLand && target && places.some(place => place.name === target && place.sight),
    near = ({ x, z, radius }, at) => Math.hypot(at.x - x, at.z - z) < radius;
  // Meshes added after the first picture can still be hidden while the card links their materials.
  function whenDrawn(ready, group) {
    const linked = () => world.newcomers?.whenLinked(group);
    return ready ? ready.then(linked) : linked();
  }
  function waitNear({ x, z, radius, ready, group }) {
    const part = { x, z, radius, ready: whenDrawn(ready, group) };
    pending.add(part);
    // A failed build is reported to whoever tries to arrive there.
    part.ready.then(
      () => pending.delete(part),
      () => {},
    );
  }
  const readyBefore = at => {
    const waits = [world.land?.laidBefore?.(at), world.comers.readyBefore(at)].filter(Boolean);
    for (const part of pending) if (near(part, at)) waits.push(part.ready);
    if (overlooks(at.place)) {
      const country = world.farLand,
        ready = whenDrawn(country.beforeView(isOpening()), country.group);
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
    if (!overlooks(place) && !world.comers.isWithin({ x, y, z }) && ![...pending].some(part => near(part, camera.position))) return null;
    const ahead = camera.getWorldDirection(camera.position.clone());
    return readyBefore({ x, y, z, place, look: ahead.add(camera.position) });
  }
  return { first, readyBefore, foresee, waitNear };
}
