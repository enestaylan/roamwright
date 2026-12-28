/**
 * The tower as it stands today, plain: its shaft with two bands of brick, the gallery, the drum with its windows and the cone of lead.
 * @module
 */
import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { HEAD_TODAY, TOWER } from '../galata-ground/tower.js';

const ROUND = { sides: 64 };

/** @returns {object} Its faces, for `cityMesh`. */
export function raiseTower() {
  const faces = new CityFaces(),
    { x, z, foot, radius, topRadius, shaft, bricks, stone } = TOWER,
    { masonry, cone, tip, windows, wall, lead, gold } = HEAD_TODAY,
    drum = topRadius - 1.2,
    at = up => radius + ((topRadius - radius) * up) / shaft;
  faces.place({ x, y: foot, z, ax: 1, az: 0, nx: 0, nz: 1 });
  const ring = (surface, colour, wear, profile) => {
      faces.use(SURFACE[surface], C(colour), wear, 11);
      faces.turned([0, 0, 0], profile, ROUND);
    },
    // openings round it, one every so many: dark, in a frame that stands out a little
    openings = (count, up, [wide, high], out, skip = 0) => {
      for (let i = 0; i < count; i++) {
        const turn = ((i + skip) / count) * 2 * Math.PI,
          [sin, cos] = [Math.sin(turn), Math.cos(turn)];
        faces.place({ x: x + sin * out, y: foot + up, z: z + cos * out, ax: cos, az: -sin, nx: sin, nz: cos });
        faces.use(SURFACE.stone, C(0xa8745a), 0.6);
        faces.slab([-wide / 2 - 0.18, wide / 2 + 0.18], [-0.18, high + 0.25], [-0.5, 0.05]);
        faces.use(SURFACE.paint, C(0x15171a), 0.2);
        faces.panel(-wide / 2, 0, wide / 2, high, 0.06);
      }
      faces.place({ x, y: foot, z, ax: 1, az: 0, nx: 0, nz: 1 });
    };
  ring('stone', stone[0], 0.95, [[radius, -4], [radius, 0], [topRadius, shaft]]); // prettier-ignore
  for (const up of bricks) ring('brick', 0x9a5a44, 0.9, [[at(up) + 0.04, up], [at(up + 0.6) + 0.04, up + 0.6]]); // prettier-ignore
  ring('stone', wall, 0.6, [[topRadius, shaft - 1.6], [topRadius + 0.9, shaft - 0.2], [topRadius + 0.9, shaft], [drum, shaft]]); // prettier-ignore
  ring('render', wall, 0.6, [[drum, shaft], [drum, masonry], [drum + 0.7, masonry + 0.4], [drum + 0.7, masonry + 0.7]]); // prettier-ignore
  ring('metal', lead, 0.8, [[drum + 0.7, masonry + 0.7], [0.25, cone]]); // prettier-ignore
  ring('metal', gold, 0.1, [[0.25, cone], [0.1, cone + 1.5], [0.5, cone + 2.4], [0.1, cone + 3.4], [0.04, tip]]); // prettier-ignore
  openings(windows, shaft + 1.1, [1.5, 4.6], drum);
  openings(windows, shaft + 7.4, [0.9, 1.5], drum, 0.5);
  for (const [up, count, skip] of [[8, 7, 0.3], [21, 7, 0.8], [27, 9, 0.1], [34, 9, 0.6]]) openings(count, up, [0.6, 1.4], at(up), skip); // prettier-ignore
  // the rail of the gallery
  faces.use(SURFACE.metal, C(0x2b2f31), 0.4);
  const rail = topRadius + 0.75;
  for (let i = 0; i < 64; i++) {
    const [a, b] = [i, i + 1].map(k => (k / 64) * 2 * Math.PI),
      point = (turn, up) => [Math.sin(turn) * rail, up, Math.cos(turn) * rail];
    for (const up of [0.4, 0.75, 1.15]) faces.bar(point(a, shaft + up), point(b, shaft + up), 0.02);
    faces.bar(point(a, shaft), point(a, shaft + 1.15), 0.025);
  }
  return faces;
}
