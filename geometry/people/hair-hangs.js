/**
 * Hair that is gathered: a tail that hangs from its tie, a plait, a bun, and long hair worn in several thin plaits. Each is
 * made of the same locks as the rest of a person's hair (person-hair.js).
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { headNear } from './head-near.js';

const CORD = [0.05, 0.032, 0.02], // the thong round a tie
  OFF_HEAD = 7, // how far off the skin the middle of a fall lies (millimetres)
  TIED_AT = 0.72; // how far down a plait its end is tied: beyond it the locks run out into a tuft

const _n = [0, 0, 0];
// The line a gathered fall hangs along from its tie: out from the head, then down over the nape and the back.
function fallFrom(tie, long, steps) {
  const points = [];
  for (let s = 0; s <= steps; s++) {
    const t = s / steps,
      down = long * t,
      out = 13 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) + 10 * sstep(0.25, 1, t);
    const point = [tie[0] * (1 + 0.1 * t), tie[1] - down + 10 * sstep(0.18, 0, t), tie[2] - out];
    // tied high, it falls over the back of the head and not through it
    for (let k = 0; k < 6; k++) {
      const inside = OFF_HEAD - headNear.distance(...point);
      if (inside <= 0) break;
      headNear.gradient(...point, _n);
      point[2] -= inside * Math.max(0.3, -_n[2]);
      point[1] += inside * Math.max(0, _n[1]);
    }
    points.push(point);
  }
  return points;
}

// Locks lying round a line at a distance from it that goes by `radius(t)`.
function sheaf(grown, look, line, { count, radius, wide, wind = 0, wave = 0.4, taper = 0.4 }, { drawLock, hairBones }) {
  const { chance } = grown;
  for (let i = 0; i < count; i++) {
    const rootAngle = (i / count) * Math.PI * 2 + chance() * 0.3,
      deep = Math.sqrt(lerp(0.2, 1, chance())),
      phase = chance() * 6.3,
      cut = lerp(0.82, 1, chance()),
      points = [],
      outs = [];
    for (let s = 0; s < line.length; s++) {
      const t = s / (line.length - 1),
        at = line[Math.min(line.length - 1, Math.floor(s * cut))],
        next = line[Math.min(line.length - 1, Math.floor(s * cut) + 1)],
        f = s * cut - Math.floor(s * cut),
        a = rootAngle + wind * t + wave * 0.3 * Math.sin(phase + t * 5),
        r = radius(t) * deep,
        n = [Math.sin(a), 0, -Math.cos(a)];
      points.push([0, 1, 2].map(k => lerp(at[k], next[k], f) + n[k] * r));
      outs.push(n);
    }
    drawLock(
      grown,
      { points, outs },
      {
        wide: wide * lerp(0.75, 1.2, chance()),
        colour: look.colour,
        tone: lerp(0.84, 1.12, chance()),
        turn: (chance() - 0.5) * 0.5,
        seed: Math.floor(chance() * 32000),
        bones: hairBones,
        shade: t => lerp(0.5, 1, deep) * lerp(0.8, 1, t),
        taper,
      },
    );
  }
}

// A plait of three along a line: each of its strands a few locks wound past the others.
function plait(grown, look, line, { radius, wide, turn }, { drawLock, hairBones }) {
  const { chance } = grown,
    long = line.length - 1,
    STEPS = Math.round(long * 3);
  for (let strand = 0; strand < 3; strand++)
    for (let tress = 0; tress < 4; tress++) {
      const points = [],
        outs = [];
      for (let s = 0; s <= STEPS; s++) {
        const t = s / STEPS,
          at = t * long,
          i = Math.min(long - 1, Math.floor(at)),
          f = at - i,
          a = t * turn + (strand * Math.PI * 2) / 3,
          r = radius * lerp(1, 0.55, t),
          x = Math.sin(a) * r,
          z = Math.sin(2 * a) * r * 0.5,
          roll = (tress / 4) * Math.PI * 2,
          n = [Math.sin(roll), 0, -Math.cos(roll)];
        points.push([0, 1, 2].map(k => lerp(line[i][k], line[i + 1][k], f) + [x, 0, z][k] + n[k] * r * 0.5));
        outs.push(n);
      }
      drawLock(
        grown,
        { points, outs },
        {
          wide: wide * 0.9,
          colour: look.colour,
          tone: lerp(0.86, 1.1, chance()),
          seed: Math.floor(chance() * 32000),
          bones: hairBones,
          shade: () => (tress === 0 ? 1 : 0.72),
          taper: 0.3,
          round: 0.7,
        },
      );
    }
}

// The place a share of the way along a line.
function onLine(line, share) {
  const at = share * (line.length - 1),
    i = Math.min(line.length - 2, Math.floor(at));
  return line[i].map((v, k) => lerp(v, line[i + 1][k], at - i));
}

// The cord wound about a tie, or the end of a plait.
function cord(grown, at, radius, colour, { drawLock, hairBones }) {
  for (let w = 0; w < 3; w++) {
    const points = [],
      outs = [];
    for (let s = 0; s <= 12; s++) {
      const a = (s / 12) * Math.PI * 2,
        n = [Math.sin(a), 0, Math.cos(a)];
      points.push([at[0] + n[0] * radius, at[1] + (w - 1) * 2.1 + s * 0.12, at[2] + n[2] * radius]);
      outs.push(n);
    }
    drawLock(grown, { points, outs }, { wide: 1.3, colour, seed: 900 + w, bones: hairBones, shade: () => 0.9, taper: 0, round: 0.8 });
  }
}

/**
 * Hangs what a cut gathers.
 *
 * @param {object} grown The mesh the hair goes into, the person's own shape of face and their chance (`growHair` makes it).
 * @param {object} look The person's look.
 * @param {object} tools What sets a point of the head in the figure and finds what a lock lies on.
 */
function hangHair(grown, look, cut, tools) {
  const { chance } = grown,
    length = look.length ?? 1,
    thong = look.cord ?? CORD;
  if (cut.plaits) {
    // plaits among long loose hair, from over the temples and behind the ears
    for (let i = 0; i < cut.plaits; i++) {
      const u = i / (cut.plaits - 1),
        side = u < 0.5 ? -1 : 1,
        near = Math.abs(u - 0.5) * 2,
        from = [side * lerp(20, 79, near), lerp(62, 30, near), lerp(-96, 14, near * near)],
        line = [];
      if (cut.temples) from[2] = 40; // they come from before the ear, and hang before the shoulder
      for (let s = 0; s <= 10; s++) {
        const t = s / 10,
          p = [
            from[0] + side * 9 * Math.sin(t * 2.4),
            from[1] - 270 * length * t,
            from[2] + (cut.temples ? 34 * sstep(0.2, 0.8, t) : -8 * t) + 4 * Math.sin(t * 7 + i),
          ];
        look.over?.(p, 9);
        line.push(p);
      }
      plait(grown, look, line, { radius: 4.2, wide: 3.4, turn: 46 * length }, tools);
      cord(grown, onLine(line, TIED_AT), 4, thong, tools);
    }
    return;
  }
  const tie = cut.tie.slice(),
    stout = cut.stout ?? 1;
  if (cut.hang === 'bun') {
    const line = [];
    for (let s = 0; s <= 26; s++) {
      const a = s * 0.62,
        r = (13 + 6 * Math.sin(s * 0.33)) * stout;
      line.push([tie[0] + Math.sin(a) * r, tie[1] + Math.cos(a) * r, tie[2] - (9 + 8 * Math.sin(s * 0.5)) * stout]);
    }
    for (let l = 0; l < 7; l++) {
      const turn = chance() * 6.3,
        points = line.map(p => {
          const [x, y] = [p[0] - tie[0], p[1] - tie[1]];
          return [
            tie[0] + x * Math.cos(turn) - y * Math.sin(turn),
            tie[1] + x * Math.sin(turn) + y * Math.cos(turn),
            p[2] + (chance() - 0.5) * 2,
          ];
        });
      tools.drawLock(
        grown,
        { points, outs: points.map(p => [(p[0] - tie[0]) / 22, (p[1] - tie[1]) / 22, -0.8]) },
        {
          wide: 5.2 * stout,
          colour: look.colour,
          tone: lerp(0.84, 1.1, chance()),
          seed: Math.floor(chance() * 32000),
          bones: tools.hairBones,
          shade: () => 0.92,
          taper: 0.1,
          round: 0.8,
        },
      );
    }
    return;
  }
  const line = fallFrom([tie[0], tie[1], tie[2] + 1], (cut.tail ?? 270) * length, 10);
  cord(grown, line[0], 8.5 * stout, thong, tools);
  if (cut.hang === 'plait') {
    plait(grown, look, line, { radius: 10 * stout, wide: 8 * stout, turn: (26 * length) / stout }, tools);
    cord(grown, onLine(line, TIED_AT), 9.5 * stout, thong, tools);
  } else
    sheaf(
      grown,
      look,
      line,
      { count: 46, radius: t => (8 + 11 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.62)) * stout, wide: 5 * stout, wave: 0.7 },
      tools,
    );
}

export { hangHair };
