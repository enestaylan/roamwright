/**
 * A force-directed layout of a graph on typed arrays: ForceAtlas2 (Jacomy, Venturini, Heymann and Bastian, 2014), with its
 * repulsion approximated through a Barnes-Hut quadtree. Joined nodes pull together along their edges, every pair pushes apart by
 * how connected both are, and a gravity holds loose parts near the middle; each node's step shrinks as it starts to swing, so the
 * picture settles. Seeded and run for a fixed number of steps, it lays the same graph out the same way every time.
 *
 * Worker-safe: plain numbers and typed arrays in, typed arrays out (hand them over without copying).
 * @module
 */

import { mulberry32 } from '../math/random.js';

const MAX_DEPTH = 32; // past this many halvings, nodes that share a spot share a leaf instead of splitting it again
const OVERLAP_PUSH = 100; // how much harder overlapping nodes push apart than ones that merely touch (ForceAtlas2's own)

/**
 * Lays out a graph of `count` nodes joined by `from[i]`-`to[i]` edges.
 *
 * @param {object} input
 * @param {number} input.count The number of nodes.
 * @param {Uint32Array | number[]} input.from Each edge's first node.
 * @param {Uint32Array | number[]} input.to Each edge's second node.
 * @param {Float32Array | number[]} [input.weight] Each edge's pull (1 when left out): a lighter edge holds its ends less close.
 * @param {Float32Array | number[]} [input.size] Each node's drawn radius, in the layout's units; with `spread`, the last steps
 *   keep nodes this far apart.
 * @param {number} [input.iterations=500] Steps to run.
 * @param {number} [input.spread=0] Of the steps, how many at the end keep nodes from overlapping.
 * @param {number} [input.seed=1] Seed of the starting spots.
 * @param {number} [input.scaling=10] How hard nodes push apart; larger spreads the picture.
 * @param {number} [input.gravity=0.05] How hard every node is held towards the middle.
 * @param {boolean} [input.strongGravity=true] Gravity grows with distance, so loose parts stay near.
 * @param {boolean} [input.linLog=false] Logarithmic attraction: tighter clusters, further apart.
 * @param {boolean} [input.hubsOutside=true] Pull shared out by degree, so hubs sit between their neighbours, not on top of them.
 * @param {number} [input.theta=1] Barnes-Hut accuracy: a cell this many times smaller than its distance counts as one body.
 * @returns {{ x: Float32Array, y: Float32Array }} Each node's position.
 */
export function layOutGraph(input) {
  const layout = createGraphLayout(input);
  while (!layout.step(Infinity));
  return layout.positions();
}

/**
 * Lays a graph out step by step, so a page can spread the work over frames (`layOutGraphInSlices`) and a worker can run it
 * at once (`layOutGraph`): the same steps give the same picture either way.
 *
 * @param {Parameters<typeof layOutGraph>[0]} input As `layOutGraph`'s.
 * @returns {{ step: (most?: number) => boolean, positions: () => { x: Float32Array, y: Float32Array } }} `step(most)` runs up to
 *   `most` steps (one when left out) and tells whether the layout is done; `positions()` gives where the nodes stand now.
 */
export function createGraphLayout({
  count,
  from,
  to,
  weight = null,
  size = null,
  iterations = 500,
  spread = 0,
  seed = 1,
  scaling = 10,
  gravity = 0.05,
  strongGravity = true,
  linLog = false,
  hubsOutside = true,
  theta = 1,
}) {
  const n = count | 0;
  const x = new Float64Array(n),
    y = new Float64Array(n),
    dx = new Float64Array(n),
    dy = new Float64Array(n),
    oldDx = new Float64Array(n),
    oldDy = new Float64Array(n),
    mass = new Float64Array(n).fill(1),
    convergence = new Float64Array(n).fill(1),
    radius = new Float64Array(n);
  const edges = Math.min(from.length, to.length);
  for (let e = 0; e < edges; e++) {
    mass[from[e]]++;
    mass[to[e]]++;
  }
  if (size) for (let i = 0; i < n; i++) radius[i] = size[i];

  // Seeded spots in a disc as wide as the settled picture roughly is, so few steps go on spreading a clump.
  const random = mulberry32(seed >>> 0);
  const startRadius = Math.sqrt(n) * scaling;
  for (let i = 0; i < n; i++) {
    const r = startRadius * Math.sqrt(random()),
      angle = random() * Math.PI * 2;
    x[i] = Math.cos(angle) * r;
    y[i] = Math.sin(angle) * r;
  }

  let massMean = 0;
  for (let i = 0; i < n; i++) massMean += mass[i];
  massMean = n ? massMean / n : 1;
  const slowDown = 1 + Math.log(Math.max(n, 1));
  const tree = createQuadtree(n);
  let step = 0;

  function one() {
    const keepApart = step >= iterations - spread;
    for (let i = 0; i < n; i++) {
      oldDx[i] = dx[i];
      oldDy[i] = dy[i];
      dx[i] = dy[i] = 0;
    }

    // Repulsion, every node from every other, far cells taken whole.
    tree.build(x, y, mass);
    for (let i = 0; i < n; i++) tree.repel(i, x, y, mass, radius, keepApart, scaling, theta, dx, dy);

    // Gravity towards the middle.
    const pull = gravity / scaling;
    for (let i = 0; i < n; i++) {
      const distance = Math.sqrt(x[i] * x[i] + y[i] * y[i]);
      if (distance <= 0) continue;
      const factor = strongGravity ? scaling * mass[i] * pull : (scaling * mass[i] * pull) / distance;
      dx[i] -= x[i] * factor;
      dy[i] -= y[i] * factor;
    }

    // Attraction along each edge.
    const coefficient = hubsOutside ? massMean : 1;
    for (let e = 0; e < edges; e++) {
      const a = from[e],
        b = to[e];
      if (a === b) continue;
      const xDist = x[a] - x[b],
        yDist = y[a] - y[b];
      let distance = Math.sqrt(xDist * xDist + yDist * yDist);
      if (keepApart) distance -= radius[a] + radius[b];
      if (distance <= 0) continue;
      const w = weight ? weight[e] : 1;
      let factor = -coefficient * w;
      if (linLog) factor *= Math.log(1 + distance) / distance;
      if (hubsOutside) factor /= mass[a];
      dx[a] += xDist * factor;
      dy[a] += yDist * factor;
      dx[b] -= xDist * factor;
      dy[b] -= yDist * factor;
    }

    // Each node moves as far as its own steadiness allows.
    for (let i = 0; i < n; i++) {
      const swingX = oldDx[i] - dx[i],
        swingY = oldDy[i] - dy[i],
        pullX = oldDx[i] + dx[i],
        pullY = oldDy[i] + dy[i];
      const swinging = mass[i] * Math.sqrt(swingX * swingX + swingY * swingY),
        traction = Math.sqrt(pullX * pullX + pullY * pullY) / 2;
      let speed = (convergence[i] * Math.log(1 + traction)) / (1 + Math.sqrt(swinging));
      if (keepApart) speed = Math.min(speed, (0.1 * Math.log(1 + traction)) / (1 + Math.sqrt(swinging)));
      convergence[i] = Math.min(1, Math.sqrt((speed * (dx[i] * dx[i] + dy[i] * dy[i])) / (1 + Math.sqrt(swinging))));
      x[i] += dx[i] * (speed / slowDown);
      y[i] += dy[i] * (speed / slowDown);
    }
    step++;
  }

  return {
    step(most = 1) {
      for (let k = 0; k < most && step < iterations; k++) one();
      return step >= iterations;
    },
    positions: () => ({ x: Float32Array.from(x), y: Float32Array.from(y) }),
  };
}

/**
 * Lays a graph out on the page's own thread a slice at a time: steps run until `budget` milliseconds have gone, then a frame is
 * given back, so the page stays smooth while the picture forms.
 *
 * @param {Parameters<typeof layOutGraph>[0]} input As `layOutGraph`'s.
 * @param {{ budget?: number, host?: { requestAnimationFrame: Function, performance: { now: () => number } } }} [options]
 *   `budget`: milliseconds of steps a frame (8 leaves half a 60 Hz frame for drawing); `host`: the window.
 * @returns {Promise<{ x: Float32Array, y: Float32Array }>}
 */
export async function layOutGraphInSlices(input, { budget = 8, host = globalThis } = {}) {
  const layout = createGraphLayout(input);
  for (;;) {
    const start = host.performance.now();
    let done = false;
    while (!done && host.performance.now() - start < budget) done = layout.step();
    if (done) return layout.positions();
    await new Promise(resolve => host.requestAnimationFrame(resolve));
  }
}

// A quadtree of the nodes' positions, rebuilt each step into the same arrays: each cell holds its total mass and centre of
// mass; a leaf holds its nodes as a list (`next`), a parent its four children from `child`.
function createQuadtree(count) {
  let capacity = Math.max(16, count * 4 + 1);
  let cellX, cellY, cellSize, cellMass, massX, massY, child, first;
  const next = new Int32Array(count).fill(-1);
  const stack = [];
  let cells = 0;

  function grow(to) {
    const keep = cells;
    const old = { cellX, cellY, cellSize, cellMass, massX, massY, child, first };
    capacity = to;
    cellX = new Float64Array(capacity);
    cellY = new Float64Array(capacity);
    cellSize = new Float64Array(capacity);
    cellMass = new Float64Array(capacity);
    massX = new Float64Array(capacity);
    massY = new Float64Array(capacity);
    child = new Int32Array(capacity);
    first = new Int32Array(capacity);
    if (old.cellX) {
      cellX.set(old.cellX.subarray(0, keep));
      cellY.set(old.cellY.subarray(0, keep));
      cellSize.set(old.cellSize.subarray(0, keep));
      cellMass.set(old.cellMass.subarray(0, keep));
      massX.set(old.massX.subarray(0, keep));
      massY.set(old.massY.subarray(0, keep));
      child.set(old.child.subarray(0, keep));
      first.set(old.first.subarray(0, keep));
    }
  }
  grow(capacity);

  function cell(cx, cy, half) {
    if (cells + 1 > capacity) grow(capacity * 2);
    const c = cells++;
    cellX[c] = cx;
    cellY[c] = cy;
    cellSize[c] = half;
    cellMass[c] = massX[c] = massY[c] = 0;
    child[c] = -1;
    first[c] = -1;
    return c;
  }

  function quarterOf(c, px, py) {
    return (px >= cellX[c] ? 1 : 0) + (py >= cellY[c] ? 2 : 0);
  }

  function split(c) {
    const half = cellSize[c] / 2;
    const base = cells;
    for (let q = 0; q < 4; q++) cell(cellX[c] + (q & 1 ? half : -half), cellY[c] + (q & 2 ? half : -half), half);
    child[c] = base;
  }

  function insert(i, x, y, m) {
    let c = 0,
      depth = 0;
    for (;;) {
      // the cell's centre of mass and mass take the node in on the way down
      const total = cellMass[c] + m;
      massX[c] = (massX[c] * cellMass[c] + x[i] * m) / total;
      massY[c] = (massY[c] * cellMass[c] + y[i] * m) / total;
      cellMass[c] = total;
      if (child[c] >= 0) {
        c = child[c] + quarterOf(c, x[i], y[i]);
        depth++;
        continue;
      }
      if (first[c] < 0 || depth >= MAX_DEPTH) {
        next[i] = first[c];
        first[c] = i;
        return;
      }
      // a leaf with a node already: split it and send that node down before this one
      const held = first[c];
      first[c] = -1;
      split(c);
      const into = child[c] + quarterOf(c, x[held], y[held]);
      // the held node's mass is already in this cell: give it to its quarter alone
      cellMass[into] = mass(held);
      massX[into] = x[held];
      massY[into] = y[held];
      next[held] = -1;
      first[into] = held;
      c = child[c] + quarterOf(c, x[i], y[i]);
      depth++;
    }
  }

  let massOf = null;
  const mass = i => massOf[i];

  function build(x, y, nodeMass) {
    massOf = nodeMass;
    cells = 0;
    let minX = Infinity,
      minY = Infinity,
      maxX = -Infinity,
      maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      if (x[i] < minX) minX = x[i];
      if (x[i] > maxX) maxX = x[i];
      if (y[i] < minY) minY = y[i];
      if (y[i] > maxY) maxY = y[i];
    }
    const half = Math.max(maxX - minX, maxY - minY, 1e-6) / 2 + 1e-6;
    cell((minX + maxX) / 2, (minY + maxY) / 2, half);
    for (let i = 0; i < count; i++) insert(i, x, y, nodeMass[i]);
  }

  function push(i, xDist, yDist, m, mi, ri, rj, keepApart, scaling, dx, dy) {
    let distance2 = xDist * xDist + yDist * yDist;
    if (keepApart) {
      const gap = Math.sqrt(distance2) - ri - rj;
      if (gap < 0) {
        const factor = OVERLAP_PUSH * scaling * mi * m;
        dx[i] += xDist * factor;
        dy[i] += yDist * factor;
        return;
      }
      if (gap === 0) return;
      distance2 = gap * gap;
    }
    if (distance2 <= 0) return;
    const factor = (scaling * mi * m) / distance2;
    dx[i] += xDist * factor;
    dy[i] += yDist * factor;
  }

  function repel(i, x, y, nodeMass, radius, keepApart, scaling, theta, dx, dy) {
    stack.length = 0;
    stack.push(0);
    const mi = nodeMass[i];
    while (stack.length) {
      const c = stack.pop();
      if (cellMass[c] === 0) continue;
      if (child[c] < 0) {
        for (let j = first[c]; j >= 0; j = next[j]) {
          if (j !== i) push(i, x[i] - x[j], y[i] - y[j], nodeMass[j], mi, radius[i], radius[j], keepApart, scaling, dx, dy);
        }
        continue;
      }
      const xDist = x[i] - massX[c],
        yDist = y[i] - massY[c];
      const distance = Math.sqrt(xDist * xDist + yDist * yDist);
      if (distance > 0 && (2 * cellSize[c]) / distance < theta) push(i, xDist, yDist, cellMass[c], mi, 0, 0, false, scaling, dx, dy);
      else for (let q = 0; q < 4; q++) stack.push(child[c] + q);
    }
  }

  return { build, repel };
}
