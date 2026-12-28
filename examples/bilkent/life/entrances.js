/**
 * Where people go into the houses of the campus: at the ends of the map's paths, as far as the floor behind lies there.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { nearestSide } from 'roamwright/geometry/premises/level-faces.js';
import { HOUSES } from '../data/houses.js';

const NEAR = 1; // metres a door may be from the wall it is told for

/** By how much each is used, `x,z`: the ones of the library, the refectory and the lecture blocks the most. */
const ENTRANCES = [
  { busy: 4, at: '46.9,-103.3 45.4,-128 -60,155.3 22.3,115.2 -48.3,314.6' },
  { busy: 3, at: '-78.2,53.1 -84.7,122.1 9.4,111.2 34.4,32.7 52.2,130.2 33.1,278.3 -48.5,336.6' },
  { busy: 2, at: '50.1,-125.3 -88.6,150.9 59.3,-19.1 103.4,98 89,222.3 18.7,266 54.3,307.9 12.6,307.4 -44.3,282.8 -43.3,264.8 -46.8,200.6 29.3,51.2' },
  { busy: 1, at: '91.6,111.1 81.4,70.1 -96,150.5 83.1,292.6 82.5,313.4 33.7,324.1 24.9,324.8 10.5,315.8 21.3,307.5 11.6,287.7 62.8,266.2 -74,251.6 52.6,103' },
]; // prettier-ignore

const houses = HOUSES.map(house => ({ ...house, outline: readMapLine(house.line) }));

/**
 * Each with the wall it stands in.
 * @type {{ x: number, z: number, yaw: number, busy: number, house: object }[]} `yaw` is the way one looks who comes out, radians, 0 to the south.
 */
export const entrances = ENTRANCES.flatMap(({ busy, at }) =>
  readMapLine(at).map(([x, z]) => {
    const [{ house, at: wall, side }] = houses
        .map(each => ({ house: each, ...nearestSide(each.outline, [x, z]) }))
        .sort((a, b) => a.off - b.off),
      { outline } = house,
      [ax, az] = outline[side],
      [bx, bz] = outline[(side + 1) % outline.length],
      area = outline.reduce((sum, [px, pz], i) => sum + outline.at(i - 1)[0] * pz - px * outline.at(i - 1)[1], 0),
      out = Math.sign(area);
    if (Math.hypot(x - wall[0], z - wall[1]) > NEAR) throw new Error(`An entrance at ${x},${z} is in no wall`);
    return { x: wall[0], z: wall[1], yaw: Math.atan2((bz - az) * out, (ax - bx) * out), busy, house };
  }),
);
