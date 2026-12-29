/**
 * What a title's picture of a town is made of, told as rows by their `kind` beside the land and sky of `title-layers.js`: soft hills, the air
 * between near and far, water that glitters, a skyline with its reflection, boats, gulls, and walls of light. `TITLE_LAYERS` holds them with the others.
 *
 * ```js
 * const kinds = Object.keys(TITLE_CITY_LAYERS);
 * ```
 *
 * @level page
 * @need a title with a town, its hills and its water
 * @module
 */
import { ridgeNoise } from './title-backdrop-sprites.js';
import { paintBoat } from './title-boats.js';
import { TITLE_BUILDINGS } from './title-buildings.js';

const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));
const round = (at, whole) => ((at % whole) + whole) % whole;
const smooth = share => share * share * (3 - 2 * share);
const STEEP = 0.62; // the most of the picture's width that soft hills are high: on a tall narrow page they would stand up as peaks
const UPRIGHT = 0.55; // how much larger a town is drawn on a tall narrow page, where the width alone would leave it tiny

/** The measure of buildings and boats, pixels: `unit`, and more of it on a page that stands upright. */
const sizeOf = ({ width, height, unit }) => unit * (1 + UPRIGHT * Math.min(1, Math.max(0, (height / width - 1) / 1.2)));

/** The height of the ground across the picture, from its bends `[x, rise]`, eased between them. */
function groundOf(climb, width, size, base) {
  return x => {
    const at = x / width,
      next = climb.findIndex(([share]) => share >= at);
    let rise;
    if (next < 0) rise = climb.at(-1)[1];
    else if (!next) rise = climb[0][1];
    else {
      const [[a, from], [b, to]] = [climb[next - 1], climb[next]];
      rise = from + (to - from) * smooth((at - a) / (b - a || 1));
    }
    return base - rise * size;
  };
}

const down = (pen, from, to, stops) => {
  const gradient = pen.createLinearGradient(0, from, 0, to);
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
};

function paintSkyline({ width, height, createSprite, rng, ...tools }, row) {
  const size = sizeOf({ width, height, ...tools }),
    forms = { ...TITLE_BUILDINGS, ...row.forms },
    high = size * row.tall,
    deep = height * row.deep;
  const sprite = createSprite(width, high + deep, (pen, wide, whole) => {
    const groundAt = groundOf(row.climb, wide, size, high),
      frame = { pen, rng, size, width: wide, groundAt, light: row.light };
    let isLaid = false;
    // what stands before the ground is drawn after it: the word 'ground' in `of` lays it there
    const lay = () => {
      isLaid = true;
      if (!row.ground) return;
      pen.fillStyle = down(pen, high - size * Math.max(...row.climb.map(([, rise]) => rise)), whole, [
        [0, row.ground[0]],
        [1, row.ground[1]],
      ]);
      pen.beginPath();
      pen.moveTo(0, whole);
      for (let x = 0; x <= wide + 4; x += 4) pen.lineTo(x, groundAt(x));
      pen.lineTo(wide, whole);
      pen.fill();
    };
    for (const item of row.of) {
      if (item === 'ground') {
        lay();
        continue;
      }
      const kind = forms[item.form];
      if (!kind) throw new TypeError(`title: there is no form "${item.form}", only: ${Object.keys(forms).join(', ')}`);
      kind.paint(frame, { ...kind.row, ...item });
    }
    if (!isLaid) lay();
    if (row.haze) {
      pen.globalCompositeOperation = 'source-atop';
      pen.fillStyle = down(pen, high * (1 - row.haze[1]), high, [
        [0, 'transparent'],
        [1, row.haze[0]],
      ]);
      pen.fillRect(0, 0, wide, whole);
    }
  });
  return { sprite, high };
}

// What a wall of light shows at one time: a bright ground, a figure on it, lines that stand for words, and the light it throws about it.
const SIGN_FIGURES = [
  (pen, wide, high, rng) => {
    const across = Math.min(wide, high) * (0.24 + rng() * 0.1);
    for (const share of [1, 0.62]) {
      pen.beginPath();
      pen.arc(wide * (0.35 + rng() * 0.3), high * 0.38, across * share, 0, Math.PI * 2);
      pen.fill();
      pen.globalAlpha = 0.5;
    }
  },
  (pen, wide, high) => {
    for (const at of [-0.2, 0.25, 0.7]) {
      pen.beginPath();
      for (const [x, y] of [[at, 0.75], [at + 0.42, 0], [at + 0.6, 0], [at + 0.18, 0.75]]) pen.lineTo(x * wide, y * high); // prettier-ignore
      pen.fill();
    }
  },
  (pen, wide, high) => {
    pen.strokeStyle = pen.fillStyle;
    pen.lineWidth = Math.min(wide, high) * 0.09;
    for (const share of [0.24, 0.46, 0.68]) {
      pen.beginPath();
      pen.arc(wide / 2, high * 0.72, Math.min(wide * 0.62, high) * share, Math.PI, Math.PI * 2);
      pen.stroke();
    }
  },
];
function paintSign({ rng, createSprite }, row, { wide, high, spill, ground }) {
  return createSprite(wide + spill * 2, high + spill * 2, pen => {
    pen.translate(spill, spill);
    pen.globalAlpha = row.glow;
    pen.shadowColor = pen.fillStyle = ground[0];
    pen.shadowBlur = spill;
    pen.fillRect(0, 0, wide, high);
    pen.shadowBlur = 0;
    pen.globalAlpha = 1;
    pen.beginPath();
    pen.rect(0, 0, wide, high);
    pen.clip();
    pen.fillStyle = down(pen, 0, high, [[0, ground[0]], [1, ground[1]]]); // prettier-ignore
    pen.fillRect(0, 0, wide, high);
    const mark = row.marks[Math.floor(rng() * row.marks.length)];
    pen.fillStyle = mark;
    pen.globalAlpha = 0.85;
    SIGN_FIGURES[Math.floor(rng() * SIGN_FIGURES.length)](pen, wide, high, rng);
    pen.globalAlpha = 0.95;
    [0.78, 0.88].forEach((y, i) => {
      const long = wide * (i ? 0.3 + rng() * 0.2 : 0.5 + rng() * 0.3);
      pen.fillRect((wide - long) / 2, high * y, long, high * (i ? 0.035 : 0.06));
    });
    pen.globalAlpha = 1;
    pen.strokeStyle = row.frame;
    pen.lineWidth = Math.max(1.5, Math.min(wide, high) * 0.05);
    pen.strokeRect(0, 0, wide, high);
  });
}

/**
 * The kinds of layer a town's picture is laid from, each with its own fields (`row`), what is painted once for a size (`make`) and how that
 * is put on the picture at a moment (`draw`); `TITLE_LAYERS` tells what each field means.
 * @type {Record<string, { row: object, make: (tools: object, row: object) => any, draw: (frame: object, made: any, row: object) => void }>}
 */
export const TITLE_CITY_LAYERS = {
  hills: {
    row: { depth: 3, opacity: 1, height: 0.2, top: 0.56, colours: ['#a9b3b0', '#cfd2c8'], bends: 4, lit: 'rgba(255, 240, 214, 0.28)' },
    make: ({ width, height, rng, createSprite }, row) =>
      createSprite(width, Math.min(height, width * STEEP) * row.height, (pen, wide, high) => {
        const count = Math.max(60, Math.round(wide / 5)),
          noise = ridgeNoise(count, rng, row.bends),
          [low, top] = [Math.min(...noise), Math.max(...noise)],
          crest = i => high * (0.03 + 0.72 * (1 - (noise[i] - low) / (top - low)));
        const outline = shift => {
          pen.beginPath();
          pen.moveTo(0, high);
          for (let i = 0; i <= count; i++) pen.lineTo((i / count) * wide, crest(i) + shift);
          pen.lineTo(wide, high);
        };
        const [above, below] = row.colours;
        pen.fillStyle = down(pen, 0, high, [[0, above], [1, below]]); // prettier-ignore
        outline(0);
        pen.fill();
        pen.globalCompositeOperation = 'source-atop';
        pen.lineWidth = Math.max(2, high * 0.035);
        pen.strokeStyle = row.lit;
        outline(0);
        pen.stroke();
      }),
    draw({ ctx, width, height }, picture, { top, height: high, colours }) {
      const foot = height * (top + high);
      ctx.drawImage(picture, 0, foot - picture.height);
      ctx.fillStyle = colours[1]; // and the land goes on below them
      ctx.fillRect(0, foot - 1, width, height - foot + 1);
    },
  },
  haze: {
    row: { depth: 3, opacity: 1, height: 0.3, top: 0.5, colour: 'rgba(240, 226, 204, 0.8)' },
    make: ({ width, height, createSprite }, row) =>
      createSprite(Math.min(4, width), height * row.height, (pen, wide, high) => {
        pen.fillStyle = down(pen, 0, high, [[0, 'transparent'], [0.6, row.colour], [1, 'transparent']]); // prettier-ignore
        pen.fillRect(0, 0, wide, high);
      }),
    draw: ({ ctx, width, height }, picture, { top }) => ctx.drawImage(picture, 0, height * top, width, picture.height),
  },
  water: {
    row: {
      ...{ depth: 4, opacity: 1, top: 0.8, foot: 1, colours: ['#b7c7cc', '#6f8c98'], glint: '#fff4d8', glints: 130 },
      ...{ path: 0.4, spread: 0.16, shine: 'rgba(255, 240, 210, 0.5)' },
    },
    make({ width, height, rng, createSprite }, row) {
      const high = height * (row.foot - row.top);
      return {
        glints: many(row.glints, () => {
          const depth = Math.pow(rng(), 1.4),
            isOnPath = rng() < 0.6,
            across = isOnPath ? row.path + (rng() + rng() - 1) * row.spread * (0.5 + depth) : rng();
          return {
            x: across * width,
            y: height * row.top + high * (0.02 + depth * 0.95),
            wide: width * (0.004 + rng() * 0.016) * (0.3 + depth),
            thick: Math.max(1, height * 0.0011 * (0.6 + depth * 1.8)),
            pace: 0.5 + rng() * 1.3,
            phase: rng() * 6.3,
          };
        }),
        sheet: createSprite(width, high, (pen, wide, deep) => {
          pen.fillStyle = down(pen, 0, deep, [[0, row.colours[0]], [1, row.colours[1]]]); // prettier-ignore
          pen.fillRect(0, 0, wide, deep);
          const light = pen.createLinearGradient(wide * (row.path - row.spread * 1.6), 0, wide * (row.path + row.spread * 1.6), 0);
          light.addColorStop(0, 'transparent');
          light.addColorStop(0.47, row.shine); // a narrow blaze in a wide glow
          light.addColorStop(0.53, row.shine);
          light.addColorStop(1, 'transparent');
          pen.fillStyle = light;
          pen.fillRect(0, 0, wide, deep);
        }),
      };
    },
    draw({ ctx, height, t }, { glints, sheet }, { top, glint, opacity }) {
      ctx.drawImage(sheet, 0, height * top);
      ctx.fillStyle = glint;
      for (const { x, y, wide, thick, pace, phase } of glints) {
        const shines = Math.sin(t * pace + phase);
        if (shines <= 0) continue;
        ctx.globalAlpha = opacity * shines * 0.55;
        ctx.fillRect(x - (wide * shines) / 2, y, wide * shines, thick);
      }
      ctx.globalAlpha = opacity;
    },
  },
  skyline: {
    row: {
      ...{ depth: 5, opacity: 1, base: 0.8, tall: 0.62, deep: 0.2, climb: [[0, 0]], ground: null, of: [{ form: 'houses' }], forms: {}, haze: null }, // prettier-ignore
      ...{ light: { lit: 'rgba(255, 236, 204, 0.26)', shade: 'rgba(38, 36, 58, 0.34)' }, mirror: 0 },
    },
    make: paintSkyline,
    draw({ ctx, height }, { sprite, high }, { base, mirror, opacity }) {
      if (mirror) {
        ctx.save();
        ctx.globalAlpha = opacity * mirror;
        ctx.translate(0, height * base);
        ctx.scale(1, -0.55); // what the ripples leave of it
        ctx.drawImage(sprite, 0, 0, sprite.width, high, 0, -high, sprite.width, high);
        ctx.restore();
      }
      ctx.drawImage(sprite, 0, height * base - high);
    },
  },
  boats: {
    row: {
      ...{
        depth: 7,
        opacity: 1,
        forms: ['lateen'],
        count: 4,
        size: [0.03, 0.05],
        x: [0.1, 0.9],
        y: 0.85,
        apart: 0.025,
        pace: 0.003,
        grow: 0.12,
      },
      ...{ hulls: ['#4a4038', '#6a5140'], sails: ['#f2e6cf', 'rgba(110, 96, 84, 0.28)'], spar: '#3d352f' },
      ...{ decks: '#f1ece1', glass: '#5b6f7c', funnel: ['#d9a441', '#23333f'] },
    },
    make(tools, row) {
      const { width, height, rng, createSprite } = tools,
        size = sizeOf(tools);
      return many(row.count, i => ({
        img: paintBoat(size * (row.size[0] + rng() * (row.size[1] - row.size[0])) * (1 + i * row.grow), rng, {
          ...{ ...row, form: row.forms[i % row.forms.length], createSprite },
        }),
        x: width * (row.x[0] + ((i * 0.618 + rng() * 0.2) % 1) * (row.x[1] - row.x[0])),
        y: height * (row.y + i * row.apart),
        speed: width * row.pace * (0.6 + rng() * 0.8),
        phase: rng() * 6.3,
      }));
    },
    draw({ ctx, width, height, t }, boats) {
      for (const { img, x, y, speed, phase } of boats)
        ctx.drawImage(
          img,
          round(x + t * speed + img.width, width + img.width * 2) - img.width,
          y - img.height + Math.sin(t * 0.8 + phase) * height * 0.0014,
        );
    },
  },
  gulls: {
    row: {
      depth: 8,
      opacity: 0.9,
      count: 9,
      span: [0.012, 0.026],
      band: [0.24, 0.4],
      colour: '#5b636b',
      pace: [0.008, 0.012],
      beat: [0.9, 0.7],
    },
    make(tools, { count, span, band, pace, beat }) {
      const { width, height, rng } = tools,
        size = sizeOf(tools);
      return many(count, () => ({
        span: size * (span[0] + rng() * (span[1] - span[0])),
        x: rng() * width,
        y: height * (band[0] + rng() * band[1]),
        speed: width * (pace[0] + rng() * pace[1]) * (rng() < 0.3 ? -1 : 1),
        beat: beat[0] + rng() * beat[1],
        phase: rng() * 6.3,
      }));
    },
    draw({ ctx, width, height, t }, gulls, { colour }) {
      ctx.strokeStyle = colour;
      ctx.lineCap = 'round';
      for (const { span, x, y, speed, beat, phase } of gulls) {
        const half = span / 2,
          glides = Math.sin(t * 0.35 + phase) > 0.1,
          flap = glides ? 0.3 : 0.25 + 0.5 * Math.sin(t * beat * 6.28 + phase),
          at = round(x + t * speed, width + span * 4) - span * 2,
          up = y + Math.sin(t * 0.4 + phase) * height * 0.012;
        ctx.lineWidth = Math.max(1, span * 0.075);
        ctx.beginPath();
        ctx.moveTo(at - half, up - flap * half * 0.5);
        ctx.quadraticCurveTo(at - half * 0.45, up - flap * half * 1.1, at, up);
        ctx.quadraticCurveTo(at + half * 0.45, up - flap * half * 1.1, at + half, up - flap * half * 0.5);
        ctx.stroke();
      }
    },
  },
  signs: {
    row: {
      ...{ depth: 6, opacity: 1, base: 0.8, at: [[0.1, 0.1, 0.05, 0.07]], glow: 0.5, seconds: 7, frame: '#12131f' }, // prettier-ignore
      colours: [['#ff3d6b', '#ff9a4d'], ['#1c4dff', '#35d0ff'], ['#7a35ff', '#ff5fc4'], ['#0fae8f', '#c4f27a'], ['#ffb02e', '#ff5a36'], ['#eaf2ff', '#9db8ff']], // prettier-ignore
      marks: ['#fff8ea', '#ffe08a', '#1a1c33'],
    },
    make(tools, row) {
      const { width, height, rng } = tools,
        size = sizeOf(tools);
      return row.at.map(([x, up, wide, high]) => {
        const spill = Math.min(wide, high) * size * 0.45,
          first = Math.floor(rng() * row.colours.length);
        return {
          ...{ x: x * width - (wide * size) / 2 - spill, y: height * row.base - (up + high) * size - spill, phase: rng() * 3 },
          shows: many(3, i => paintSign(tools, row, { wide: wide * size, high: high * size, spill, ground: row.colours[(first + i * 2) % row.colours.length] })), // prettier-ignore
        };
      });
    },
    draw({ ctx, t }, signs, { seconds, opacity }) {
      for (const { x, y, shows, phase } of signs) {
        const moment = t / seconds + phase,
          now = Math.floor(moment) % shows.length,
          fresh = smooth(Math.min(1, (moment % 1) * 6)); // the next picture comes over the last
        if (fresh < 1) ctx.drawImage(shows[(now + shows.length - 1) % shows.length], x, y);
        ctx.globalAlpha = opacity * fresh;
        ctx.drawImage(shows[now], x, y);
        ctx.globalAlpha = opacity;
      }
    },
  },
};
