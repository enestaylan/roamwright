/**
 * What the parts of `createWorld` do in each frame, in order, as rows for `createWorldLoop`: the visitor or the film, the sky, the land, what
 * the wind and the hour move and light, the people, the page and the sound. A part a world does not have is passed over.
 * @level world
 * @module
 */
import * as THREE from 'three';

const UP = new THREE.Vector3(0.3, 0.9, 0.3).normalize(), // where the light comes from in a world without a sky
  NOON = 12; // and its hour

/**
 * @param {object} world What `createWorld` holds: each part by its name, null where there is none (yet).
 * @param {{ page: { elapsed: number }, onFrame?: (seconds: number, world: object) => void }} options The page's own state, and what the world's
 *   author does in each frame, once all but the page has moved.
 * @returns {Array<(seconds: number) => void>} The rows, for `steps` of `createWorldLoop`.
 */
export function worldSteps(world, { page, onFrame = () => {} }) {
  const moment = { hour: NOON, breeze: null }; // what the machines are told of it
  return [
    () => world.newcomers?.step(),
    function moveTheEye(seconds) {
      if (world.films?.update(seconds) || world.views?.update(seconds)) world.visitor?.bird?.hide?.();
      else world.visitor?.update(seconds);
    },
    seconds => world.camera && world.comers?.follow(seconds, world.camera.position),
    seconds => world.sky?.update(seconds),
    seconds => world.land.update?.(page.elapsed, world.sky?.env, world.camera?.position, seconds),
    () => world.houses?.update?.(page.elapsed, world.sky?.wind),
    function turnMachines() {
      if (!world.machines) return;
      moment.hour = world.sky?.getHour?.() ?? NOON;
      moment.breeze = world.sky?.wind ?? null;
      world.machines.update(page.elapsed, moment);
    },
    () => world.stuffs?.update(page.elapsed, world.sky ? 1 - world.sky.env.day : 0, world.sky?.getHour?.()),
    () => world.sky && world.houses?.light?.(1 - world.sky.env.day),
    seconds => world.sky && world.lamps?.update?.(seconds, 1 - world.sky.env.day),
    seconds => world.free?.pass(seconds),
    seconds =>
      world.people?.update(
        seconds,
        world.sky ? world.sky.env.lightDir : UP,
        world.sky?.getHour?.(),
        world.sky?.wind?.wind,
        world.sky?.env.rain,
      ),
    () => world.trees?.update(page.elapsed),
    () => world.grass?.update(page.elapsed),
    seconds => onFrame(seconds, world),
    seconds => world.tells?.update(seconds),
    seconds => world.names?.update(seconds),
    seconds => world.page.update(seconds, world.sky ? world.sky.env.day : 1),
    seconds => world.sound?.update(seconds),
  ];
}
