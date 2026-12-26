/**
 * The skeleton of a grown tree: a stem that feeds towards points of light, forks where the light parts it, and thickens from its tips
 * down by the pipe rule, so taper, forks and gaps are what growth leaves and never set by hand. After Runions, Lane and Prusinkiewicz,
 * "Modeling Trees with a Space Colonization Algorithm" (2007). Worker-safe: plain arithmetic.
 *
 * @level part
 * @module
 */

import { lerp, TAU } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';

/**
 * The lobes of a crown: the masses of leaf its great limbs carry, each an ellipsoid `{ at, size }` (its middle and half-axes).
 * They stand by the golden angle round the stem and climb from the crown's foot to its top, so a crown is several masses with
 * shade between them.
 * @param {object} crown - A species' crown, in metres (tree-species.js).
 * @param {number} crown.foot - Height of its lowest lobes' middles.
 * @param {number} crown.top - Height of its highest lobe's middle.
 * @param {number} crown.reach - How far from the stem its widest lobes' middles stand.
 * @param {number} crown.lobes - How many lobes.
 * @param {number[]} crown.size - [least, most] half-width of a lobe.
 * @param {number} crown.flat - A lobe's height as a share of its width.
 * @param {number[]} crown.profile - The crown's reach from its foot to its top, as shares of `reach` at even steps.
 * @param {() => number} random - The tree's own stream.
 * @param {number[]} [lean=[0, 0]] - Metres the crown's top stands off its foot, [x, z]: a tree bent from the wind.
 * @returns {Array<{at: number[], size: number[]}>}
 */
export function crownLobes(crown, random, lean = [0, 0]) {
  const { foot, top, reach, lobes, size, flat, profile } = crown,
    turn = random() * TAU,
    made = [];
  for (let k = 0; k < lobes; k++) {
    const t = lobes > 1 ? k / (lobes - 1) : 1,
      place = t * (profile.length - 1),
      step = Math.min(profile.length - 2, Math.floor(place)),
      share = lerp(profile[step], profile[step + 1], place - step),
      spread = reach * share * lerp(0.82, 1.12, random()),
      angle = turn + k * 2.39996 + (random() - 0.5) * 0.7,
      wide = lerp(size[0], size[1], random()) * lerp(1, 0.82, t),
      out = k === lobes - 1 ? Math.min(spread, wide * 0.45) : spread; // the highest closes the crown over the stem
    made.push({
      at: [Math.cos(angle) * out + lean[0] * t, lerp(foot, top, t) + (random() - 0.5) * wide * 0.4, Math.sin(angle) * out + lean[1] * t],
      size: [wide, wide * flat, wide],
    });
  }
  return made;
}

/**
 * Points of light within a crown's lobes, thicker towards each lobe's shell, where leaves live.
 * @param {Array<{at: number[], size: number[]}>} lobes - The crown's lobes (`crownLobes`).
 * @param {number} count - How many points, shared among the lobes by their volume.
 * @param {() => number} random - The tree's own stream.
 * @returns {number[][]} Points [x, y, z].
 */
export function lightPoints(lobes, count, random) {
  const volume = lobes.map(({ size }) => size[0] * size[1] * size[2]),
    whole = volume.reduce((sum, v) => sum + v, 0),
    points = [];
  lobes.forEach(({ at, size }, k) => {
    for (let n = Math.max(4, Math.round((count * volume[k]) / whole)); n > 0; n--) {
      const y = random() * 1.7 - 0.7, // few under the lobe: its underside is in its own shade
        a = random() * TAU,
        flat = Math.sqrt(Math.max(0, 1 - y * y)),
        depth = Math.pow(random(), 0.42);
      points.push([
        at[0] + Math.cos(a) * flat * depth * size[0],
        at[1] + y * depth * size[1],
        at[2] + Math.sin(a) * flat * depth * size[2],
      ]);
    }
  });
  return points;
}

/**
 * A bare bole from under the ground to where its crown begins: nodes a step apart, leaning and wandering as it climbs.
 * @param {object} o
 * @param {number} o.height - Metres from the ground to the bole's top.
 * @param {number} o.step - Metres between nodes.
 * @param {number[]} o.lean - Metres its top stands off its foot, [x, z].
 * @param {number} o.wander - Metres it strays from that line.
 * @param {() => number} o.random - The tree's own stream.
 * @param {number} [o.depth=0.4] - Metres its foot stands under the ground.
 * @returns {Array<{p: number[], parent: number, way: number[]}>}
 */
export function boleNodes({ height, step, lean, wander, random, depth = 0.4 }) {
  const count = Math.max(2, Math.round(height / step)),
    phase = random() * TAU,
    turns = lerp(2.2, 3.8, random()),
    nodes = [{ p: [0, -depth, 0], parent: -1, way: [0, 1, 0] }];
  for (let k = 0; k <= count; k++) {
    const t = k / count,
      stray = wander * Math.sin(t * Math.PI), // none at the foot, where the tree is planted, nor at the top
      p = [lean[0] * t * t + Math.cos(phase + turns * t) * stray, height * t, lean[1] * t * t + Math.sin(phase + turns * t) * stray],
      from = nodes[nodes.length - 1].p;
    nodes.push({ p, parent: nodes.length - 1, way: unit([p[0] - from[0], p[1] - from[1], p[2] - from[2]]) });
  }
  return nodes;
}

/**
 * Parts a bole's top into great limbs that climb apart, for a tree that forks low however high its leaves are. Adds to `nodes`.
 * @param {Array<{p: number[], parent: number, way: number[]}>} nodes - The bole (`boleNodes`).
 * @param {object} o
 * @param {number} o.count - How many limbs.
 * @param {number} o.length - Metres each climbs before the light takes it over.
 * @param {number} o.pitch - Radians it rises from level.
 * @param {number} step - Metres between nodes.
 * @param {() => number} random - The tree's own stream.
 */
export function forkNodes(nodes, { count, length, pitch }, step, random) {
  const top = nodes.length - 1,
    turn = random() * TAU;
  for (let k = 0; k < count; k++) {
    let from = Math.max(1, top - Math.floor(random() * 3)),
      angle = turn + ((k + (random() - 0.5) * 0.5) / count) * TAU,
      rise = pitch + (random() - 0.5) * 0.3;
    for (let run = 0; run < length * lerp(0.7, 1.15, random()); run += step) {
      angle += (random() - 0.5) * 0.3;
      rise += (random() - 0.5) * 0.22;
      const way = [Math.cos(angle) * Math.cos(rise), Math.sin(rise), Math.sin(angle) * Math.cos(rise)];
      nodes.push({ p: nodes[from].p.map((v, a) => v + way[a] * step), parent: from, way });
      from = nodes.length - 1;
    }
  }
}

/**
 * Grows nodes towards the light: each step, every point of light draws the nearest node, a drawn node grows one step towards
 * the middle of what draws it, and a point reached is used up. Adds to `nodes` and returns it, parents always before children.
 * @param {Array<{p: number[], parent: number, way: number[]}>} nodes - The stem to grow from (`boleNodes`).
 * @param {number[][]} light - Points of light.
 * @param {object} o
 * @param {number} o.step - Metres a node grows.
 * @param {number} o.sight - Metres from which a point draws a node.
 * @param {number} o.reached - Metres at which a point is used up.
 * @param {number} o.clear - Height under which the stem stays bare.
 * @param {number} [o.inertia=0.7] - How far a shoot keeps its way against the light's draw.
 * @param {number} [o.rise=0.1] - How far it turns up (or, under 0, sags).
 * @param {number} [o.wander=0.2] - How far it strays.
 * @param {number} [o.most=1500] - Nodes at which growth stops.
 * @param {() => number} o.random - The tree's own stream.
 */
export function growToLight(nodes, light, { step, sight, reached, clear, inertia = 0.7, rise = 0.1, wander = 0.2, most = 1500, random }) {
  const nearest = new Int32Array(light.length).fill(-1),
    distance = new Float64Array(light.length).fill(Infinity),
    used = new Uint8Array(light.length),
    grown = nodes.map(() => []);
  const show = index => {
    const { p } = nodes[index];
    if (p[1] < clear) return;
    for (let i = 0; i < light.length; i++) {
      if (used[i]) continue;
      const x = light[i][0] - p[0],
        y = light[i][1] - p[1],
        z = light[i][2] - p[2],
        d = x * x + y * y + z * z;
      if (d >= distance[i]) continue;
      distance[i] = d;
      nearest[i] = index;
      if (d < reached * reached) used[i] = 1;
    }
  };
  nodes.forEach((_, index) => show(index));
  while (nodes.length < most) {
    const draws = new Map();
    for (let i = 0; i < light.length; i++) {
      if (used[i] || nearest[i] < 0 || distance[i] > sight * sight) continue;
      const { p } = nodes[nearest[i]],
        d = Math.sqrt(distance[i]),
        pull = draws.get(nearest[i]) ?? [0, 0, 0, []];
      for (let a = 0; a < 3; a++) pull[a] += (light[i][a] - p[a]) / d;
      pull[3].push(i);
      draws.set(nearest[i], pull);
    }
    if (!draws.size) break;
    for (const [index, pull] of draws) {
      const { p, way } = nodes[index],
        to = unit(pull),
        next = unit([
          to[0] + way[0] * inertia + (random() - 0.5) * wander * 2,
          to[1] + way[1] * inertia + (random() - 0.5) * wander * 2 + rise,
          to[2] + way[2] * inertia + (random() - 0.5) * wander * 2,
        ]),
        at = [p[0] + next[0] * step, p[1] + next[1] * step, p[2] + next[2] * step];
      // a node drawn two ways at once would grow the same shoot for ever: give up the points it cannot get nearer to
      if (grown[index].some(k => Math.hypot(nodes[k].p[0] - at[0], nodes[k].p[1] - at[1], nodes[k].p[2] - at[2]) < step * 0.6)) {
        for (const i of pull[3]) used[i] = 1;
        continue;
      }
      grown[index].push(nodes.length);
      grown.push([]);
      nodes.push({ p: at, parent: index, way: next });
      show(nodes.length - 1);
    }
  }
  return nodes;
}

/**
 * Bends a grown tree under its own weight and rounds the kinks of its steps: every shoot sinks by the square of how far it
 * stands out from the stem, as a loaded beam does.
 * @param {Array<{p: number[], parent: number}>} nodes - The tree's nodes; moved in place.
 * @param {number} sag - Metres a shoot sinks for each metre squared it stands out.
 */
export function settle(nodes, sag) {
  const heir = new Int32Array(nodes.length).fill(-1); // the child each node runs on into: its first grown
  for (let i = nodes.length - 1; i > 0; i--) heir[nodes[i].parent] = i;
  const smooth = nodes.map(({ p, parent }, i) =>
    parent < 1 || heir[i] < 0 ? p : p.map((v, a) => v * 0.5 + (nodes[parent].p[a] + nodes[heir[i]].p[a]) * 0.25),
  );
  nodes.forEach((node, i) => {
    const [x, y, z] = smooth[i];
    node.p = [x, y - sag * (x * x + z * z), z];
  });
}

/**
 * Parts nodes into limbs and thickens them by the pipe rule: a limb's radius to the power `exponent` is the sum of those it
 * parts into, and the bole's is `girth`. A limb runs on into its stoutest shoot, and every other shoot begins a limb of its own
 * at the heart of the wood it leaves, so no joint stands open.
 * @param {Array<{p: number[], parent: number, stem?: boolean}>} nodes - Nodes, parents before children; a `stem` one runs on first.
 * @param {{girth: number, exponent: number}} o - The bole's radius in metres, and the pipe rule's exponent.
 * @returns {{axes: Array<{path: number[][], radii: number[], rank: number, from: number, nodes: number[]}>, radius: Float64Array}}
 *   Each limb's points and radii from its foot out, how many limbs lie between it and the bole, the radius of the wood it leaves
 *   (0 for the bole) and its nodes; and every node's radius.
 */
export function limbsOf(nodes, { girth, exponent }) {
  const tips = new Float64Array(nodes.length),
    heirs = nodes.map(() => []);
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (!tips[i]) tips[i] = 1;
    if (nodes[i].parent < 0) continue;
    tips[nodes[i].parent] += tips[i];
    heirs[nodes[i].parent].push(i);
  }
  const twig = girth / Math.pow(tips[0], 1 / exponent),
    radius = tips.map(n => twig * Math.pow(n, 1 / exponent)),
    axes = [],
    starts = [{ at: 0, parent: -1, rank: 0 }];
  for (const start of starts) {
    const axis = { path: [], radii: [], rank: start.rank, from: start.parent < 0 ? 0 : radius[start.parent], nodes: [] };
    if (start.parent >= 0) {
      axis.path.push(nodes[start.parent].p);
      axis.radii.push(radius[start.at]); // its own girth, within the wood it leaves
      axis.nodes.push(start.parent);
    }
    for (let i = start.at; i >= 0; ) {
      axis.path.push(nodes[i].p);
      axis.radii.push(radius[i]);
      axis.nodes.push(i);
      const next = heirs[i].sort((a, b) => !!nodes[b].stem - !!nodes[a].stem || tips[b] - tips[a] || a - b); // a leader stays the leader
      for (const side of next.slice(1)) starts.push({ at: side, parent: i, rank: start.rank + 1 });
      i = next.length ? next[0] : -1;
    }
    axes.push(axis);
  }
  return { axes, radius };
}
