/**
 * The tower as it stands today: its shaft with two bands of brick, the gallery on its corbels, the drum with its windows, alight by night, the cone of
 * lead; the stair that climbs round its foot to the door, and who waits there. The great tower of the engine takes its place when that is there.
 * @module
 */
import { CityFaces, ROOM, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { addPane } from 'roamwright/geometry/towns/city-window.js';
import { ringOfFloods } from 'roamwright/rendering/light/flood-light.js';
import { HEAD_TODAY, TOWER } from '../galata-ground/tower.js';

const ROUND = { sides: 64 },
  GLOW = 0xffb765,
  FRAME = 0x9a5f48,
  RIM = 0.19, // metres of brick about an opening
  WAITING = 13; // people before the door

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

/** @param {(x: number, z: number) => number} heightAt The ground's height. @returns {{ walls: CityFaces, glass: CityFaces, lit: object[] }} For `cityMesh`, and what it throws on the ground, for `lightStreets`. */
export function raiseTower(heightAt) {
  const faces = new CityFaces(),
    glass = new CityFaces(),
    { masonry, cone, tip, windows, wall, lead, gold } = HEAD_TODAY,
    drum = topRadius - 1.2,
    at = up => radius + ((topRadius - radius) * up) / shaft,
    use = (surface, colour, wear) => faces.use(SURFACE[surface], C(colour), wear, 11),
    centre = () => faces.place({ x, y: foot, z, ax: 1, az: 0, nx: 0, nz: 1 }),
    // the frame of a place on its face, `turn` as the plan counts it
    facing = (turn, up, out) => {
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      faces.place({ x: x + cos * out, y: foot + up, z: z + sin * out, ax: sin, az: -cos, nx: cos, nz: sin });
    },
    ring = (surface, colour, wear, profile) => {
      use(surface, colour, wear);
      faces.turned([0, 0, 0], profile, ROUND);
    },
    // a flat face with a round head
    arched = (half, high, out) => {
      faces.panel(-half, 0, half, high - half, out);
      const point = i => [Math.cos((i / 8) * Math.PI) * half, high - half + Math.sin((i / 8) * Math.PI) * half, out];
      for (let i = 0; i < 8; i++) faces.face([point(i), point(i + 1), [0, high - half, out], [0, high - half, out]]);
    },
    // openings round it, one every so many, each a lit room behind a pane under a round head
    openings = (count, up, [wide, high], out, { skip = 0, isLit = true } = {}) => {
      const half = wide / 2;
      for (let i = 0; i < count; i++) {
        facing(((i + skip) / count) * 2 * Math.PI, up, out);
        use('stone', wall, 0.6);
        faces.slab([-half - 0.24, half + 0.24], [-0.16, 0], [-0.5, 0.17]);
        use('brick', FRAME, 0.6);
        // brick on edge about it: up both sides, and stone by stone round its head
        for (const side of [-1, 1]) faces.slab([side * half + Math.min(0, side * RIM), side * half + Math.max(0, side * RIM)], [0, high - half], [0, 0.11]); // prettier-ignore
        const away = (k, r, out) => [
          Math.cos((k / 10) * Math.PI) * (half + r),
          high - half + Math.sin((k / 10) * Math.PI) * (half + r),
          out,
        ];
        for (let k = 0; k < 10; k++) {
          faces.face([away(k + 1, 0, 0.11), away(k, 0, 0.11), away(k + 1, RIM, 0.11), away(k, RIM, 0.11)]);
          faces.face([away(k + 1, RIM, 0.11), away(k, RIM, 0.11), away(k + 1, RIM, 0), away(k, RIM, 0)]);
        }
        glass.place(faces.frame);
        addPane(glass, [-half, half], [0, high], 0.06, { kind: isLit ? ROOM.hall : ROOM.stair, u: -half - 1, v: -0.8, width: wide + 2, height: high + 1.4, seed: (i * 37 + up * 5) & 255, colour: [0.5, 0.42, 0.3] }); // prettier-ignore
        // what closes the pane's upper corners over its round head, of the wall's own stuff
        use(isLit ? 'render' : 'rubble', isLit ? wall : stone[0], 0.6);
        const bow = k => [Math.cos((k / 10) * Math.PI) * half, high - half + Math.sin((k / 10) * Math.PI) * half];
        for (let k = 0; k < 10; k++) {
          const [[u0, v0], [u1, v1]] = [bow(k + 1), bow(k)];
          faces.face([[u0, v0, 0.07], [u1, v1, 0.07], [u0, high, 0.07], [u1, high, 0.07]]); // prettier-ignore
        }
        if (wide < 1) continue;
        use('metal', 0x2b2f31, 0.3);
        faces.slab([-0.03, 0.03], [0, high - 0.02], [0.05, 0.1]);
        for (const v of [high * 0.33, high * 0.66]) faces.slab([-half, half], [v - 0.02, v + 0.02], [0.05, 0.09]);
      }
      centre();
    };
  centre();
  ring('rubble', stone[0], 0.8, [[radius + 0.3, -6], [radius + 0.3, 0.5], [radius, 0.9], [topRadius, shaft]]); // prettier-ignore
  for (const up of bricks) ring('brick', 0x9a5a44, 0.9, [[at(up) + 0.04, up], [at(up + 0.6) + 0.04, up + 0.6]]); // prettier-ignore
  ring('stone', wall, 0.6, [[topRadius, shaft - 0.7], [topRadius + 0.9, shaft - 0.45], [topRadius + 0.9, shaft], [drum, shaft]]); // prettier-ignore
  ring('render', wall, 0.6, [[drum, shaft], [drum, shaft + 6.4], [drum + 0.25, shaft + 6.55], [drum + 0.25, shaft + 6.8], [drum, shaft + 6.95], [drum, masonry], [drum + 0.7, masonry + 0.4], [drum + 0.7, masonry + 0.7]]); // prettier-ignore
  ring('metal', lead, 0.8, [[drum + 0.7, masonry + 0.7], [0.25, cone]]); // prettier-ignore
  ring('metal', gold, 0.1, [[0.25, cone], [0.1, cone + 1.5], [0.5, cone + 2.4], [0.1, cone + 3.4], [0.04, tip]]); // prettier-ignore
  // the seams of the lead, and the corbels that carry the gallery
  use('metal', lead, 0.5);
  for (let i = 0; i < 40; i++) {
    const [sin, cos] = [Math.sin((i / 40) * 2 * Math.PI), Math.cos((i / 40) * 2 * Math.PI)];
    faces.bar([sin * (drum + 0.68), masonry + 0.75, cos * (drum + 0.68)], [sin * 0.3, cone, cos * 0.3], 0.035);
  }
  for (let i = 0; i < 56; i++) {
    facing((i / 56) * 2 * Math.PI, shaft, topRadius);
    use('stone', wall, 0.7);
    faces.slab([-0.17, 0.17], [-1.1, -0.45], [-0.1, 0.75]);
    faces.slab([-0.15, 0.15], [-1.7, -1.1], [-0.1, 0.35]);
  }
  centre();
  openings(windows, shaft + 1.1, [1.5, 4.6], drum);
  openings(windows, shaft + 7.5, [0.9, 1.6], drum, { skip: 0.5 });
  for (const [up, count, skip] of [[8, 7, 0.3], [21, 7, 0.8], [27, 9, 0.1], [34, 9, 0.6]]) openings(count, up, [0.6, 1.4], at(up), { skip, isLit: false }); // prettier-ignore
  // the rail of the gallery
  use('metal', 0x2b2f31, 0.4);
  const rail = topRadius + 0.75;
  for (let i = 0; i < 64; i++) {
    const [a, b, c] = [i, i + 1, i + 0.5].map(k => (k / 64) * 2 * Math.PI),
      point = (turn, up) => [Math.sin(turn) * rail, up, Math.cos(turn) * rail];
    for (const up of [0.12, 1.15]) faces.bar(point(a, shaft + up), point(b, shaft + up), 0.022);
    for (const turn of [a, (a + c) / 2, c, (b + c) / 2]) faces.bar(point(turn, shaft), point(turn, shaft + 1.15), 0.013);
  }
  // the door at the head of its stair, which climbs round the western side
  facing(door.angle, door.height, radius);
  use('stone', wall, 0.5);
  arched(door.width / 2 + 0.35, 2.95, 0.1);
  use('wood', 0x4a3020, 0.5);
  arched(door.width / 2, 2.6, 0.12);
  use('lamp', GLOW, 0.1);
  faces.slab([-0.12, 0.12], [3.15, 3.5], [0.15, 0.4], 63);
  const { from, to, steps, width } = stair,
    wide = ((from - to) / steps) * (radius + width),
    start = heightAt(...round(from, radius + width / 2)) - foot;
  for (let i = 0; i <= steps; i++) {
    // the last is the landing before the door
    const isLast = i === steps,
      turn = isLast ? door.angle : from + ((to - from) * (i + 0.5)) / steps,
      top = start + ((door.height - start) * (i + 1)) / (steps + 1),
      half = isLast ? 1.85 : wide / 2 + 0.02;
    facing(turn, 0, radius);
    use('stone', stone[2], 0.6);
    faces.slab([-half, half], [-3, top], [-0.2, width]);
    use('metal', 0x2b2f31, 0.4);
    faces.bar([0, top, width - 0.08], [0, top + 0.95, width - 0.08], 0.018);
    if (!isLast) faces.bar([-half, top + 0.9, width - 0.08], [half, top + 0.9 + (door.height - start) / (steps + 1), width - 0.08], 0.022);
    else faces.bar([half, top + 0.95, width - 0.08], [-half, top + 0.95, width - 0.08], 0.022);
  }
  // what the lamp over the door throws on the ground, and the washed stone all round the square
  const lit = [
    ...[round(door.angle, radius + 2.4), round(stair.from + 0.4, radius + 2)].map(([px, pz]) => ({ x: px, z: pz, height: 3.5, reach: 13, strength: 0.7 })),
    ...Array.from({ length: 8 }, (_, i) => round((i / 8) * 2 * Math.PI, radius + 9)).map(([px, pz]) => ({ x: px, z: pz, height: 9, reach: 22, strength: 0.55 })),
  ]; // prettier-ignore
  return { walls: faces, glass, lit };
}
