/**
 * A rail of a stair as faces: its round hand, the straight bars between posts under it, and its posts; a closed sheet or panes in their place; or the hand alone, on
 * brackets along a wall. Worker-safe.
 *
 * @level part
 * @module
 */
import { OPEN_SKY, SURFACE } from '../builder/city-surface.js';
import { layBentBoard, layTube } from '../builder/city-tube.js';
import { C } from '../builder/primitives.js';

const HAND = 0.024, // half as thick as a hand is, metres
  BAR = 0.007,
  POST = 0.018,
  BARS = 5,
  LOWEST = 0.1, // metres over the steps of the lowest bar, and the foot of a pane
  SHEET = 0.05, // half as thick as a closed one is
  PAST = 0.003, // metres its two ends are closed past the end of its line
  UNDER = 0.42; // metres a closed one goes down past the front of the steps, over their side

/**
 * @param {import('../builder/city-surface.js').CityFaces} faces
 * @param {import('./stair-rails.js').StairRail} rail Whether it is a hand along a wall (`byWall`), how `high` it is, its colours and what fills it (`look`), the `line` of its hand
 *   with its bent ends, the `body` it guards, along which its panes go, its `posts` by straight run and its `brackets`.
 *   At a floor opening an optional `parapet` replaces the bars with a low wall and short posts above its timber cap.
 * @param {{ panes?: import('../builder/city-surface.js').CityFaces }} [o] Where its glass goes; with none, it has bars.
 */
export function buildStairRail(faces, { byWall, high, look, body, line, posts, brackets, parapet }, { panes } = {}) {
  const { colour, hand, filled = false, glass = false, bars = BARS } = look,
    level = { x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 };
  faces.place(level, OPEN_SKY);
  faces.use(SURFACE.wood, C(hand), 0.2, 0);
  layTube(faces, line, HAND, { sides: 10 });
  faces.use(SURFACE.metal, C(colour), 0.2, 0);
  if (byWall) {
    for (const bracket of brackets) layTube(faces, bracket, 0.007, { sides: 5 });
    return;
  }
  if (parapet) {
    // The hand may already be rising to the next flight. The wall and its cap stay level.
    const gap = Math.max(0.08, Math.min(high - 0.12, parapet.gap ?? 0.25)),
      cap = Math.min(...body.map(point => point[1])) - gap,
      edge = body.map(([x, , z]) => [x, cap, z]);
    for (const { at: [x, z], top } of posts) layTube(faces, [[x, cap - 0.01, z], [x, top, z]], POST, { closed: false }); // prettier-ignore
    faces.use(SURFACE.paint, C(parapet.colour), 0.12, 0);
    sheet(faces, edge, [gap - high - 0.01, -0.025], SHEET);
    faces.use(SURFACE.wood, C(hand), 0.2, 0);
    layBentBoard(faces, edge, [-0.035, 0], [-SHEET - 0.012, SHEET + 0.012]);
    return;
  }
  if (filled) {
    faces.use(SURFACE.paint, C(colour), 0.12, 0);
    sheet(faces, body, [-high - UNDER, -HAND], SHEET);
    return;
  }
  for (const { at: [x, z], foot, top } of posts) layTube(faces, [[x, foot - 0.02, z], [x, top, z]], POST, { closed: false }); // prettier-ignore
  if (glass && panes) {
    panes.place(level, OPEN_SKY);
    sheet(panes, body, [LOWEST - high, -0.09], 0);
    return;
  }
  // The hand can turn over a landing or into a wall, but a bar must have a post at both ends.
  for (let first = 0; first < posts.length; ) {
    let last = first;
    while (last + 1 < posts.length && posts[last + 1].run === posts[first].run) last++;
    if (last > first) {
      const ends = [posts[first], posts[last]];
      for (let k = 1; k <= bars; k++) {
        const drop = ((high - LOWEST) * k) / bars;
        layTube(
          faces,
          ends.map(({ at: [x, z], top }) => [x, top - drop, z]),
          BAR,
          { sides: 5, closed: false },
        );
      }
    }
    first = last + 1;
  }
}

// An upright sheet under a line, `half` as thick to either side, its ends closed.
function sheet(faces, line, [low, top], half) {
  const sides = line.map(([x, , z], i) => {
    const [before, after] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]],
      long = Math.hypot(after[0] - before[0], after[2] - before[2]) || 1,
      out = [-(after[2] - before[2]) / long, 0, (after[0] - before[0]) / long];
    return { x, z, out, y: line[i][1] };
  });
  const at = ({ x, y, z, out }, by, up) => [x + out[0] * by, y + up, z + out[2] * by];
  for (let i = 0; i + 1 < sides.length; i++) {
    const [from, to] = [sides[i], sides[i + 1]];
    faces.face([at(from, half, low), at(to, half, low), at(from, half, top), at(to, half, top)], null, [
      from.out,
      to.out,
      from.out,
      to.out,
    ]);
    if (!half) continue;
    const [back, on] = [from.out, to.out].map(way => way.map(value => -value));
    faces.face([at(to, -half, low), at(from, -half, low), at(to, -half, top), at(from, -half, top)], null, [on, back, on, back]);
    faces.face([at(from, half, top), at(to, half, top), at(from, -half, top), at(to, -half, top)]);
    faces.face([at(from, -half, low), at(to, -half, low), at(from, half, low), at(to, half, low)]);
  }
  if (!half) return;
  // a hair past its line, whose end lies in the plane of the landing's edge
  const [first, last] = [
    [sides[0], sides[1]],
    [sides.at(-1), sides.at(-2)],
  ].map(([end, before]) => {
    const long = Math.hypot(end.x - before.x, end.z - before.z) || 1;
    return { ...end, x: end.x + ((end.x - before.x) / long) * PAST, z: end.z + ((end.z - before.z) / long) * PAST };
  });
  faces.face([at(first, -half, low), at(first, half, low), at(first, -half, top), at(first, half, top)]);
  faces.face([at(last, half, low), at(last, -half, low), at(last, half, top), at(last, -half, top)]);
}
