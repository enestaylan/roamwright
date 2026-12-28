/**
 * The tower as it stands today: its shaft with two bands of brick, the gallery on its corbels, the drum with its windows, alight by night, the cone of
 * lead; the stair that climbs round its foot to the door, and who waits there. What it is made of is the engine's.
 * @module
 */
import { buildRoundTower } from 'roamwright/geometry/towns/landmark-round-tower.js';
import { ringOfFloods } from 'roamwright/rendering/light/flood-light.js';
import { HEAD_TODAY, TOWER } from '../galata-ground/tower.js';

const WAITING = 13; // people before the door

const { x, z, foot, radius, topRadius, shaft, bricks, stone, door, stair } = TOWER;
// A place round it, `turn` as the plan counts it: 0 to the east, a quarter to the south.
const round = (turn, away) => [x + Math.cos(turn) * away, z + Math.sin(turn) * away];

/** The lamps that wash it by night. @param {(x: number, z: number) => number} heightAt @returns {object[]} For `createCityMaterial`. */
export const towerFloods = heightAt => ringOfFloods({ x, z, away: 15, count: 6, up: 24, heightAt, strength: 7.5, reach: 40, spread: 0.85 });

/** The rope along the queue. @param {(x: number, z: number) => number} heightAt @returns {object[]} Rows for `buildGarland`. */
export function queueRopes(heightAt) {
  const posts = Array.from({ length: 7 }, (_, i) => round(stair.from + 0.12 + i * 0.16, radius + 2.5));
  return posts.slice(1).map(([bx, bz], i) => {
    const [ax, az] = posts[i];
    return { from: [ax, heightAt(ax, az) + 0.95, az], to: [bx, heightAt(bx, bz) + 0.95, bz], hangs: 'none', sag: 0.22, thick: 0.02, line: 0x7a1f28, posts: 0.95 }; // prettier-ignore
  });
}

/** Who waits to go up, one behind the other. @returns {{ x: number, z: number, yaw: number, role: string }[]} Rows of a crowd's `seats`. */
export const queue = () =>
  Array.from({ length: WAITING }, (_, i) => {
    const turn = stair.from + 0.1 + i * 0.075 + (i % 3) * 0.012,
      [px, pz] = round(turn, radius + 1.3 + (i % 2) * 0.55);
    // they look along the ring, towards the stair, some at who is with them
    return { x: px, z: pz, yaw: Math.atan2(Math.sin(turn), -Math.cos(turn)) + ((i % 4) - 1.5) * 0.35, role: ['wait', 'talk', 'phone', 'talk', 'wait'][i % 5] }; // prettier-ignore
  });

const RED = ['brick', 0x9a5a44, 0.8],
  PALE = colour => ['stone', colour, 0.6],
  SLITS = [
    [8, 7, 0.3],
    [21, 7, 0.8],
    [27, 9, 0.1],
    [34, 9, 0.6],
  ]; // up its shaft: how high, how many, how far turned (estimate)

/** The tower as `buildRoundTower` takes it, `start` metres of the stair's foot over the tower's. */
const formOf = start => {
  const { masonry, cone, tip, windows, wall, lead, gold } = HEAD_TODAY;
  return {
    shaft: {
      radius,
      topRadius,
      high: shaft,
      stuff: ['rubble', stone[0], 0.8],
      plinth: 0.3,
      bands: bricks.map(up => ({ up, high: 0.6, stuff: RED })),
    },
    gallery: { out: 0.9, stuff: PALE(wall), corbels: 56, rail: 1.15 },
    drum: { setBack: 1.2, high: masonry - shaft, stuff: ['render', wall, 0.6], courses: [6.5], eave: 0.7 },
    roof: { rise: cone - masonry - 0.7, stuff: ['metal', lead, 0.8], seams: 40, finial: tip - cone, gold },
    openings: [
      ...SLITS.map(([up, count, turned]) => ({ up, count, turned, size: [0.6, 1.4], room: 'stair', trim: RED })),
      { on: 'drum', up: 1.1, count: windows, size: [1.5, 4.6], trim: RED, bars: [0.33, 0.66] },
      { on: 'drum', up: 7.5, count: windows, turned: 0.5, size: [0.9, 1.6], trim: RED },
    ],
    door: { turn: door.angle, up: door.height, size: [door.width, 2.6], stuff: ['wood', 0x4a3020, 0.5], trim: PALE(wall) },
    stair: { from: stair.from, steps: stair.steps, wide: stair.width, stuff: PALE(stone[2]), foot: start },
  };
};

/**
 * Raises the tower where it stands.
 * @param {(x: number, z: number) => number} heightAt - The ground's height, metres.
 * @returns {{ walls: object, glass: object, lit: object[] }} For `cityMesh`, and what it throws on the ground, for `lightStreets`.
 */
export function raiseTower(heightAt) {
  const { walls, glass } = buildRoundTower({ x, y: foot, z }, formOf(heightAt(...round(stair.from, radius + stair.width / 2)) - foot)),
    // the lamp over the door, and the washed stone all round the square
    lit = [
      ...[round(door.angle, radius + 2.4), round(stair.from + 0.4, radius + 2)].map(([px, pz]) => ({
        x: px,
        z: pz,
        height: 3.5,
        reach: 13,
        strength: 0.7,
      })),
      ...Array.from({ length: 8 }, (_, i) => round((i / 8) * 2 * Math.PI, radius + 9)).map(([px, pz]) => ({ x: px, z: pz, height: 9, reach: 22, strength: 0.55 })), // prettier-ignore
    ];
  return { walls, glass, lit };
}
