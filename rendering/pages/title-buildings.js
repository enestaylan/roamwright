/**
 * What a town on a title's picture is drawn of (the `skyline` of `TITLE_LAYERS`), each told as a row by its `form`: rows of houses, a tower by its
 * profile, domes with minarets, high buildings with lit windows, long low ones, a town wall, a bridge, trees, a statue. All are drawn as
 * shapes at the picture's own size, lit from the left, so that they are sharp on any screen.
 *
 * What goes across is told as a share of the picture's width (`from`, `to`, `x`); the size of a thing as a share of the picture's `size`,
 * the same for all of them, so that a tower keeps its height beside its houses on a wide page and on a narrow one.
 *
 * ```js
 * const forms = Object.keys(TITLE_BUILDINGS);
 * ```
 *
 * @level page
 * @need which houses, towers and domes a title's skyline can have
 * @module
 */
import { TURN, between, box, modelled, pick, rect, round, shape } from './title-shapes.js';
import { TREES_ROW, paintTrees } from './title-trees.js';
import { STATUE_ROW, paintStatue } from './title-statue.js';

// Panes in rows and columns on a wall; a share of them is lit.
function panes({ pen, rng }, [x, y, wide, high], { cell, pane = [0.42, 0.5], glass, lamps, lit }) {
  const across = Math.max(1, Math.round(wide / cell[0])),
    down = Math.max(1, Math.round(high / cell[1])),
    [stepX, stepY] = [wide / across, high / down];
  for (let row = 0; row < down; row++)
    for (let column = 0; column < across; column++) {
      const isLit = rng() < lit;
      if (!isLit && !glass) continue;
      const [w, h] = [stepX * pane[0], stepY * pane[1]];
      rect(pen, [x + stepX * column + (stepX - w) / 2, y + stepY * row + (stepY - h) / 2, w, h], isLit ? pick(rng, lamps) : glass);
    }
}

function paintHouse(frame, [x, y, wide, high], row) {
  const { pen, rng, size, light } = frame,
    top = y - high,
    foot = size * row.foot,
    out = row.jetty * wide,
    split = top + high * 0.58, // where the upper floors begin to stand out over the lane
    wall = pick(rng, row.walls),
    roof = pick(rng, row.roofs),
    eaves = wide * row.eaves + out,
    rise = wide * row.pitch * (0.85 + rng() * 0.3);
  rect(pen, [x, top, wide, high + foot], wall);
  if (out) rect(pen, [x - out, top, wide + out * 2, split - top], wall);
  // the light falls on its front, and its side stands in shade: a corner between them, not a round
  const side = wide * 0.3;
  rect(pen, [x - out, top, wide * 0.7 + out, high + foot], light.lit);
  rect(pen, [x + wide - side, top, side + out, split - top], light.shade);
  rect(pen, [x + wide - side, split, side, y + foot - split], light.shade);
  if (out) rect(pen, [x - out, split, wide + out * 2, Math.max(1, high * 0.04)], light.shade);
  panes(frame, [x - out + wide * 0.08, top + high * 0.07, wide * 0.84 + out * 2, high * 0.84], {
    ...{ cell: [size * row.window[0], size * row.window[1]], glass: row.glass, lamps: row.lamps, lit: row.lit },
  });
  if (row.roof === 'flat') {
    rect(pen, [x - eaves, top - high * 0.05, wide + eaves * 2, high * 0.07], roof);
    if (rng() < 0.4) rect(pen, [x + wide * (0.15 + rng() * 0.4), top - high * 0.17, wide * 0.26, high * 0.13], wall);
    return;
  }
  const ridge = row.roof === 'gable' ? [0.5, 0.5] : [0.24, 0.76],
    [left, right, up] = [x + wide * ridge[0], x + wide * ridge[1], top - rise];
  if (rng() < row.chimneys) rect(pen, [x + wide * (0.3 + rng() * 0.35), up - rise * 0.35, wide * 0.1, rise], wall);
  shape(pen, [[x - eaves, top], [left, up], [right, up], [x + wide + eaves, top]], roof); // prettier-ignore
  shape(pen, [[right, up], [x + wide + eaves, top], [x + wide * 0.66, top]], light.shade); // prettier-ignore
}

function paintHouses(frame, row) {
  const { rng, size, width, groundAt } = frame;
  for (let line = 0; line < row.rows; line++) {
    const nearer = 1 + line * row.grow;
    for (let x = row.from * width - rng() * row.wide[1] * size; x < row.to * width; ) {
      const wide = between(rng, row.wide) * size * nearer,
        high = between(rng, row.high) * size * nearer;
      if (rng() < row.full) paintHouse(frame, [x, groundAt(x + wide / 2) + (row.below + line * row.drop) * size, wide, high], row);
      x += wide * (0.94 + rng() * 0.14);
    }
  }
}

function paintHighOne(frame, [x, y, wide, high], row) {
  const { pen, rng, size, light } = frame,
    wall = pick(rng, row.walls),
    tiers = 1 + Math.floor(rng() * row.tiers),
    isBanded = rng() < 0.3;
  let up = y,
    [left, across] = [x, wide];
  for (let tier = 0; tier < tiers; tier++) {
    const tall = high * (tiers === 1 ? 1 : [0.62, 0.26, 0.12][tier] / (tiers === 2 ? 0.88 : 1));
    up -= tall;
    rect(pen, [left, up, across, tall + 1], wall);
    panes(frame, [left + across * 0.05, up + size * 0.006, across * 0.9, tall - size * 0.006], {
      cell: [size * row.window[0] * (isBanded ? 2.6 : 1), size * row.window[1]],
      pane: isBanded ? [0.94, 0.42] : [0.52, 0.56],
      ...{ glass: row.glass, lamps: row.lamps, lit: row.lit },
    });
    modelled(pen, box(left, up, across, tall + 1), light, [left, left + across]);
    left += across * 0.14;
    across *= 0.72;
  }
  const middle = x + wide / 2;
  if (rng() < row.spires)
    shape(pen, [[middle - wide * 0.05, up], [middle, up - high * 0.2], [middle + wide * 0.05, up]], wall); // prettier-ignore
  else rect(pen, [middle - wide * 0.12, up - size * 0.008, wide * 0.24, size * 0.009], wall);
}

function paintHighOnes(frame, row) {
  const { rng, size, width, groundAt } = frame,
    spots = row.at ?? Array.from({ length: row.count }, (_, i) => [row.from + ((i + 0.2 + rng() * 0.6) / row.count) * (row.to - row.from)]);
  for (const [at, wide = between(rng, row.wide), high = between(rng, row.high)] of spots)
    paintHighOne(
      frame,
      [at * width - (wide * size) / 2, groundAt(at * width) + size * row.foot, wide * size, (high + row.foot) * size],
      row,
    );
}

/** A round or a square tower by its profile, and what covers it. */
function paintTower({ pen, size, width, groundAt, light }, row) {
  const middle = row.x * width,
    foot = groundAt(middle) + size * row.foot,
    high = row.high * size,
    half = (row.wide * size) / 2,
    at = up => foot - up * high,
    side = way => row.profile.map(([up, share]) => [middle + way * half * share, at(up)]),
    body = [...side(-1), ...side(1).reverse()];
  shape(pen, body, row.wall);
  for (const [from, to, colour] of row.bands)
    rect(pen, [middle - half * reach(row.profile, from), at(to), half * 2 * reach(row.profile, from), at(from) - at(to)], colour);
  for (const { up, count, tall, wide: across, spread = 0.8, lit = false } of row.openings) {
    const around = half * reach(row.profile, up);
    for (let i = 0; i < count; i++) {
      const turn = count === 1 ? 0 : (i / (count - 1) - 0.5) * Math.PI * spread,
        w = half * across * (row.isRound ? Math.cos(turn) : 1),
        x = middle + around * (row.isRound ? Math.sin(turn) : (turn / Math.PI) * 2) - w / 2,
        colour = lit ? row.lamp : row.glass;
      rect(pen, [x, at(up + tall), w, high * tall], colour);
      round(pen, [x + w / 2, at(up + tall), w / 2, w / 2], colour, [Math.PI, TURN]);
    }
  }
  modelled(pen, body, light, [middle - half, middle + half]);
  const { roof } = row;
  if (!roof) return;
  const [, topShare] = row.profile.at(-1),
    eaves = half * topShare * roof.over,
    top = at(row.profile.at(-1)[0]),
    tip = top - roof.high * size,
    cover = [[middle - eaves, top], [middle, tip], [middle + eaves, top]]; // prettier-ignore
  shape(pen, cover, roof.colour);
  modelled(pen, cover, light, [middle - eaves, middle + eaves]);
  rect(pen, [middle - size * 0.0012, tip - roof.knob * size, size * 0.0024, roof.knob * size * 1.3], roof.colour);
  round(pen, [middle, tip - roof.knob * size * 0.35, size * 0.0032, size * 0.0032], roof.colour);
}
// How far a profile goes out at a height, between its corners.
function reach(profile, up) {
  const next = profile.findIndex(([at]) => at >= up);
  if (next <= 0) return profile[Math.max(0, next)][1];
  const [[a, from], [b, to]] = [profile[next - 1], profile[next]];
  return from + ((to - from) * (up - a)) / (b - a || 1);
}

/** Domes over a square hall, heaped to the great one in the middle, with slender towers beside them. */
function paintDomes({ pen, size, width, groundAt, light }, row) {
  const middle = row.x * width,
    foot = groundAt(middle) + size * row.foot,
    wide = row.wide * size,
    hall = wide * 0.3,
    spring = foot - hall,
    half = wide / 2;
  for (const at of row.minarets) {
    const x = middle + at * half,
      [thick, tall] = [wide * 0.026, wide * row.minaretHigh];
    shape(pen, [[x - thick, foot], [x - thick * 0.75, foot - tall], [x + thick * 0.75, foot - tall], [x + thick, foot]], row.wall); // prettier-ignore
    for (const share of row.balconies) rect(pen, [x - thick * 1.7, foot - tall * share, thick * 3.4, tall * 0.022], row.wall);
    shape(pen, [[x - thick * 1.1, foot - tall], [x, foot - tall * 1.2], [x + thick * 1.1, foot - tall]], row.roof); // prettier-ignore
    rect(pen, [x + thick * 0.1, foot - tall, thick * 0.75, tall], light.shade);
  }
  rect(pen, [middle - half, spring, wide, hall], row.wall);
  const dome = (at, up, across, tall) => {
    const [x, y] = [middle + at * half, spring - up * wide],
      over = pen.createLinearGradient(x - across * wide, 0, x + across * wide, 0);
    round(pen, [x, y, across * wide, tall * wide], row.roof, [Math.PI, TURN]);
    over.addColorStop(0, light.lit);
    over.addColorStop(0.45, 'transparent');
    over.addColorStop(1, light.shade);
    round(pen, [x, y, across * wide, tall * wide], over, [Math.PI, TURN]);
  };
  for (const at of [-0.86, -0.6, 0.6, 0.86]) dome(at, 0, 0.075, 0.07);
  rect(pen, [middle - wide * 0.31, spring - wide * 0.09, wide * 0.62, wide * 0.1], row.wall);
  for (const at of [-0.42, 0.42]) dome(at, 0.08, 0.13, 0.12);
  dome(0, 0.08, 0.27, 0.15);
  rect(pen, [middle - wide * 0.185, spring - wide * 0.25, wide * 0.37, wide * 0.1], row.wall);
  dome(0, 0.24, 0.19, 0.17);
  for (let i = 0; i < 11; i++)
    rect(pen, [middle - wide * 0.17 + i * wide * 0.0325, spring - wide * 0.235, wide * 0.013, wide * 0.05], row.glass);
  for (let i = 0; i < 9; i++)
    rect(pen, [middle - half * 0.86 + i * wide * 0.105, spring + hall * 0.35, wide * 0.03, hall * 0.42], row.glass);
  rect(pen, [middle - size * 0.001, spring - wide * 0.46, size * 0.002, wide * 0.06], row.roof);
  modelled(pen, box(middle - half, spring, wide, hall), light, [middle - half, middle + half]);
}

/** Long low buildings with a band of windows to each floor. */
function paintBlocks(frame, row) {
  const { pen, rng, size, width, groundAt, light } = frame;
  for (const [at, across, floors, wall = pick(rng, row.walls)] of row.at) {
    const wide = across * size,
      x = at * width - wide / 2,
      storey = row.storey * size,
      high = floors * storey,
      y = groundAt(at * width) - high;
    rect(pen, [x, y, wide, high + size * row.foot], wall);
    for (let floor = 0; floor < floors; floor++) {
      const top = y + storey * (floor + 0.3);
      rect(pen, [x + wide * 0.04, top, wide * 0.92, storey * 0.46], row.glass);
      const posts = Math.max(3, Math.round(wide / (storey * 0.95)));
      for (let post = 1; post < posts; post++)
        rect(pen, [x + wide * (0.04 + (0.92 * post) / posts), top, Math.max(1, size * 0.0011), storey * 0.46], wall);
      for (let post = 0; post < posts; post++)
        if (rng() < row.lit)
          rect(pen, [x + wide * (0.04 + (0.92 * post) / posts), top, (wide * 0.92) / posts, storey * 0.46], pick(rng, row.lamps));
    }
    modelled(pen, box(x, y, wide, high + size * row.foot), light, [x, x + wide]);
    rect(pen, [x - size * 0.003, y - storey * 0.18, wide + size * 0.006, storey * 0.24], row.roof);
  }
}

/** A wall with battlements that follows the ground, and square towers along it. */
function paintWall({ pen, size, width, groundAt, light }, row) {
  const [from, to, high, merlon] = [row.from * width, row.to * width, row.high * size, row.merlon * size],
    count = Math.max(2, Math.round((to - from) / (merlon * 2))),
    step = (to - from) / count,
    top = [];
  for (let i = 0; i < count; i++) {
    const x = from + i * step,
      y = groundAt(x) - high;
    top.push([x, y - merlon * 1.2], [x + step / 2, y - merlon * 1.2], [x + step / 2, y], [x + step, y]);
  }
  shape(pen, [[from, groundAt(from) + size * row.foot], ...top, [to, groundAt(to) + size * row.foot]], row.wall); // prettier-ignore
  for (const at of row.towers) {
    const wide = high * 0.95,
      x = at * width - wide / 2,
      tall = high * 1.55,
      y = groundAt(at * width) - tall;
    rect(pen, [x, y, wide, tall + size * row.foot], row.wall);
    for (let i = 0; i < 4; i++) rect(pen, [x - wide * 0.04 + i * wide * 0.29, y - merlon * 1.2, wide * 0.18, merlon * 1.3], row.wall);
    rect(pen, [x + wide * 0.44, y + tall * 0.3, wide * 0.1, tall * 0.18], row.glass);
    modelled(pen, box(x, y - merlon, wide, tall + size * row.foot), light, [x, x + wide]);
  }
}

/** A bridge over the water: flat on piers, bowed over one arch, or hung from its masts. */
function paintBridge({ pen, size, width, groundAt, light }, row) {
  const [from, to, high, thick] = [row.from * width, row.to * width, row.high * size, row.thick * size],
    level = groundAt((from + to) / 2),
    long = to - from,
    deckAt = share => level - high - (row.kind === 'arch' ? Math.sin(share * Math.PI) * row.bow * size : 0),
    line = Array.from({ length: 41 }, (_, i) => [from + (long * i) / 40, deckAt(i / 40)]);
  pen.lineJoin = 'round';
  const stroke = (points, wide, colour) => {
    pen.strokeStyle = colour;
    pen.lineWidth = Math.max(1, wide);
    pen.beginPath();
    points.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
    pen.stroke();
  };
  for (let i = 0; row.piers && i <= row.piers; i++) {
    const share = i / row.piers,
      x = from + long * share;
    if (row.kind !== 'hung' || i % 2)
      rect(pen, [x - thick * 0.6, deckAt(share), thick * 1.2, level - deckAt(share) + size * row.foot], row.pier);
  }
  if (row.kind === 'arch')
    stroke(Array.from({ length: 41 }, (_, i) => [from + (long * i) / 40, level - Math.sin((i / 40) * Math.PI) * (high + row.bow * size) * 0.92]), thick * 0.7, row.pier); // prettier-ignore
  if (row.kind === 'hung')
    for (const mast of row.masts) {
      const x = from + long * mast,
        top = level - high - row.bow * size;
      rect(pen, [x - thick * 0.35, top, thick * 0.7, level - top + size * row.foot], row.pier);
      for (let i = 1; i <= 7; i++)
        for (const way of [-1, 1]) stroke([[x, top + i * size * 0.004], [x + way * long * 0.045 * i, deckAt(0)]], size * 0.0008, row.pier); // prettier-ignore
    }
  stroke(line, thick, row.deck);
  stroke(line.map(([x, y]) => [x, y + thick * 0.4]), thick * 0.3, light.shade); // prettier-ignore
  const rail = thick * 1.15;
  stroke(line.map(([x, y]) => [x, y - rail]), size * 0.001, row.deck); // prettier-ignore
  for (let i = 0; i <= 40; i++) rect(pen, [line[i][0], line[i][1] - rail, Math.max(1, size * 0.0008), rail], row.deck);
  for (let i = 0; i < row.lamps; i++) {
    const share = (i + 0.5) / row.lamps,
      [x, y] = [from + long * share, deckAt(share) - size * 0.017];
    rect(pen, [x, y, Math.max(1, size * 0.001), size * 0.017], row.pier);
    round(pen, [x, y, size * 0.0026, size * 0.0026], row.lamp);
  }
}

const LAMPLIGHT = ['#ffd58a', '#ffc46b', '#ffe6b4'];

/**
 * The forms a skyline's row may name, each with its own fields (`row`) and what draws it.
 *
 * - `houses`: `rows` of them from `from` to `to`, the first `below` the ground's line and each next `drop` lower and by `grow` larger than the one behind; `wide` and `high` the least
 *   and the most; `roof` `hip`, `gable` or `flat`, `pitch` how steep; `jetty` how far the upper floors stand out; `full` how many of the
 *   plots are built; `lit` the share of windows with a lamp.
 * - `highOnes`: `count` high buildings, or those `at` `[x, wide, high]`; up to `tiers` steps, `spires` how many end in one.
 * - `tower`: one, by its `profile`, `[height, half-width]` as shares from the foot up; `bands` across it, `[from, to, colour]`; rows of
 *   `openings`, `{ up, count, tall, wide, spread, lit }`; its `roof`, `{ high, over, knob, colour }`, or none.
 * - `domes`: a great dome among lesser ones, `minarets` at shares of its half-width, each with `balconies`.
 * - `blocks`: long buildings `at` `[x, wide, floors, wall]`.
 * - `wall`: a town wall with `towers` at their places across.
 * - `bridge`: `kind` `beam`, `arch` or `hung`; `high` its deck over the ground, `bow` its rise or its masts'.
 * - `trees`: `count` of the `kinds` `round`, `broad`, `oval`, `cypress`, `poplar` and `pine`; `leaves` are pairs, in shade and in light.
 * - `statue`: someone standing, `high` with the plinth and all; `pillar` how high one stands beside them with books on it, as a share of the figure.
 *
 * `foot` is how far below the ground a thing begins, so that none hangs over a slope.
 * @type {Record<string, { row: object, paint: (frame: object, row: object) => void }>}
 */
export const TITLE_BUILDINGS = {
  houses: {
    row: {
      ...{ from: 0, to: 1, rows: 1, below: 0, drop: 0.02, grow: 0.16, wide: [0.022, 0.036], high: [0.03, 0.052], foot: 0.03, full: 1 },
      ...{ roof: 'hip', pitch: 0.3, eaves: 0.06, jetty: 0, chimneys: 0.25, window: [0.0095, 0.014], lit: 0.05 },
      ...{ walls: ['#c9b79a', '#bda588', '#d4c5aa'], roofs: ['#9a5f48', '#a56a4e', '#8c5744'], glass: '#5d564f', lamps: LAMPLIGHT },
    },
    paint: paintHouses,
  },
  highOnes: {
    row: {
      ...{ from: 0, to: 1, count: 12, at: null, wide: [0.035, 0.07], high: [0.14, 0.34], foot: 0.02, tiers: 3, spires: 0.2 },
      ...{
        window: [0.0062, 0.0088],
        lit: 0.4,
        walls: ['#3a4356', '#434a5c', '#4d5163'],
        glass: 'rgba(20, 26, 40, 0.35)',
        lamps: LAMPLIGHT,
      },
    },
    paint: paintHighOnes,
  },
  tower: {
    row: {
      ...{ x: 0.5, high: 0.24, wide: 0.05, foot: 0.02, isRound: true, bands: [], openings: [] },
      profile: [[0, 1], [1, 0.94]], // prettier-ignore
      roof: { high: 0.07, over: 1.12, knob: 0.012, colour: '#5b6672' },
      ...{ wall: '#b9a98f', glass: '#4c463f', lamp: LAMPLIGHT[0] },
    },
    paint: paintTower,
  },
  domes: {
    row: {
      ...{ x: 0.5, wide: 0.16, foot: 0.01, minarets: [-1.12, 1.12], minaretHigh: 0.78, balconies: [0.62, 0.84] },
      ...{ wall: '#b4aca3', roof: '#7f8a95', glass: '#6d6a6b' },
    },
    paint: paintDomes,
  },
  blocks: {
    row: {
      ...{ at: [[0.5, 0.2, 3]], storey: 0.017, foot: 0.03, lit: 0 }, // prettier-ignore
      ...{ walls: ['#d8cdb9', '#c9b79f'], roof: '#8f8778', glass: '#5f7684', lamps: LAMPLIGHT },
    },
    paint: paintBlocks,
  },
  wall: {
    row: { from: 0, to: 1, high: 0.034, merlon: 0.0042, towers: [], foot: 0.03, wall: '#a99a82', glass: '#4c463f' },
    paint: paintWall,
  },
  bridge: {
    row: {
      ...{ kind: 'beam', from: 0.2, to: 0.8, high: 0.016, thick: 0.006, bow: 0.03, piers: 8, masts: [0.35, 0.65], lamps: 0, foot: 0.02 },
      ...{ deck: '#8d8a86', pier: '#77736f', lamp: LAMPLIGHT[0] },
    },
    paint: paintBridge,
  },
  trees: { row: TREES_ROW, paint: paintTrees },
  statue: { row: STATUE_ROW, paint: paintStatue },
};
