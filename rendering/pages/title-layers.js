/**
 * What a title's sky is made of (`createTitleBackdrop`), each told as a row by its `kind`: the sky itself, ranges of mountains, a shore of
 * dunes, clouds, ships under sail, a column of dust, a mountain adrift, winged beasts; and of a town, hills, water, its skyline, boats and
 * gulls (`title-city-layers.js`). Each has its size, pace and colours by itself, and
 * its place from the back to the front (`depth`); a row changes what it likes. Lengths are shares of the picture: its width for what goes
 * across, its height for what goes down, and for the size of a thing its `unit`, the lesser of its width and 1.6 times its height.
 *
 * ```js
 * const kinds = Object.keys(TITLE_LAYERS);
 * ```
 *
 * @level page
 * @need what a title's sky can hold: clouds, birds, mountains, a shore
 * @module
 */
import {
  drawWingedBeast,
  paintDuneShore,
  paintDustColumn,
  paintFarShip,
  paintFloatingMountain,
  wingBeat,
} from './title-backdrop-figures.js';
import { TITLE_CITY_LAYERS } from './title-city-layers.js';

// Where something that crosses the picture is, having come in at one side again whenever it left at the other.
const round = (at, whole) => ((at % whole) + whole) % whole;
const many = (count, make) => Array.from({ length: count }, (_, i) => make(i));

/**
 * The kinds a row may name. Each gives its own fields (`row`), makes its pictures once for a size of the canvas (`make`, from the tools
 * `createTitleBackdrop` hands it and the row) and draws them at a moment (`draw`, with the context, the picture's size and the seconds).
 * `make` takes its chance from one stream, a row after another: the same rows and seed give the same picture.
 *
 * - `sky`: `stops` and `sun` as `paintSkyGradient` has them.
 * - `range`: mountains `height` high, their top at `top`; `rock`, `haze` and `snowLine` as `paintMountainRange` has them.
 * - `clouds`: `count` of them, each `size[0]` wide and up to `size[1]` more, between `band[0]` and `band[0] + band[1]` of the height, going
 *   `pace[0]` of the width a second and up to `pace[1]` more; their `look` as `paintCumulusSprite` has it (`puffStops`, `underStops`).
 * - `floatingMountain`: `size` wide at `top`, once across in `seconds`, begun at `from` of the way; it rises and sinks by `sway`.
 * - `beasts`: `count` of them, `span` from tip to tip, in `colour`, at `band`, going at `pace`, with `beat` wingbeats a second.
 * - `dustColumn`: `width` and `height`, its foot at `x` and `foot`, leaning to and fro by `sway`.
 * - `shore`: `height` high, its top at `top`.
 * - `ships`: `count` of them, `size` wide and each next one `grow` larger, from `x` across, the farthest at `y` and each next `apart` lower.
 * - `hills`: soft ones `height` high, their top at `top`, in `colours` from the crest down, with a crest `lit`, and land below them down to
 *   the picture's foot; the more `bends`, the rougher.
 * - `haze`: the air between near and far, a band of `colour` at `top`, `height` high.
 * - `water`: from `top` down to `foot`, in `colours` far and near; its `glints` shine most along the sun's `path`, `spread` wide.
 * - `skyline`: what a town is seen as, in the forms of `TITLE_BUILDINGS`, listed in `of` from the back to the front; it stands at `base` of the
 *   height, on ground that rises by `climb`, `[x, rise]` after `[x, rise]`. `ground` is that ground's colour above and below, laid last or
 *   where `of` says `'ground'`; `haze` the air at its foot, `[colour, how far up]`; `mirror` how clearly the water before it shows it again.
 * - `boats`: `count` of the `forms` `lateen`, `galley`, `ferry` and `row`, one after another, each next `apart` nearer and `grow` larger.
 * - `gulls`: `count` of them, `span` from tip to tip, in `band`.
 * - `signs`: walls of light, each `at` `[x, up, wide, high]` over `base`, showing one picture after another, `seconds` each.
 *
 * Any but `sky` may have an `opacity`.
 * @type {Record<string, { row: object, make: (tools: object, row: object) => any, draw: (frame: object, made: any, row: object) => void }>}
 */
export const TITLE_LAYERS = {
  sky: {
    row: { depth: 0, opacity: 1 },
    make: ({ width, height, paintSkyGradient }, row) => paintSkyGradient(width, height, row),
    draw: ({ ctx }, picture) => ctx.drawImage(picture, 0, 0),
  },
  floatingMountain: {
    row: { depth: 1, opacity: 0.92, size: 0.22, top: 0.06, seconds: 300, from: 0.7, sway: 0.006 },
    make: ({ unit, rng, createSprite }, row) => paintFloatingMountain(unit * row.size, rng, { ...row, createSprite }),
    draw({ ctx, width, height, t }, picture, { seconds, from, top, sway }) {
      const wide = picture.width,
        across = (t / seconds + from) % 1;
      ctx.drawImage(picture, -wide + across * (width + wide * 2) - wide / 2, height * top + Math.sin(t * 0.21) * height * sway);
    },
  },
  beasts: {
    row: {
      depth: 2,
      opacity: 0.62,
      count: 3,
      colour: '#4e5662',
      span: [0.06, 0.05],
      band: [0.18, 0.28],
      pace: [0.006, 0.006],
      beat: [0.5, 0.4],
    },
    make: ({ width, height, unit, rng }, { count, span, band, pace, beat }) =>
      many(count, i => ({
        span: unit * (span[0] + rng() * span[1]),
        y: height * (band[0] + rng() * band[1]),
        speed: width * (pace[0] + rng() * pace[1]),
        x: rng() * width,
        beat: beat[0] + rng() * beat[1],
        phase: rng() * 6.3,
        glide: 3 + i * 2.3, // seconds: no two beat together
      })),
    draw({ ctx, width, height, t }, beasts, { colour }) {
      ctx.fillStyle = colour;
      for (const beast of beasts) {
        const { flap, bend } = wingBeat(t, beast);
        drawWingedBeast(ctx, {
          x: round(beast.x + t * beast.speed, width + beast.span * 4) - beast.span * 2,
          y: beast.y + Math.sin(t * 0.3 + beast.phase) * height * 0.01 - flap * beast.span * 0.04,
          span: beast.span,
          flap,
          bend,
        });
      }
    },
  },
  range: {
    row: { depth: 3, opacity: 1, height: 0.42, top: 0.5, rock: '#9fb0c4', haze: '#dfe3e2', snowLine: 0.3 },
    make: ({ width, height, rng, paintMountainRange }, row) => paintMountainRange(width, height * row.height, rng, row),
    draw: ({ ctx, height }, picture, { top }) => ctx.drawImage(picture, 0, height * top),
  },
  dustColumn: {
    row: { depth: 4, opacity: 0.95, width: 0.34, height: 0.6, x: 0.1, foot: 0.84, sway: 0.006 },
    make: ({ height, unit, rng, createSprite }, row) =>
      paintDustColumn(unit * row.width, height * row.height, rng, { ...row, createSprite }),
    draw({ ctx, width, height, t }, picture, { x, foot, sway }) {
      ctx.drawImage(picture, width * x - picture.width / 2 + Math.sin(t * 0.12) * width * sway, height * foot - picture.height);
    },
  },
  shore: {
    row: { depth: 6, opacity: 1, height: 0.24, top: 0.78 },
    make: ({ width, height, rng, createSprite }, row) => paintDuneShore(width, height * row.height, rng, { ...row, createSprite }),
    draw: ({ ctx, height }, picture, { top }) => ctx.drawImage(picture, 0, height * top),
  },
  ships: {
    row: { depth: 7, opacity: 1, count: 6, size: [0.022, 0.014], grow: 0.12, x: [0.6, 0.36], y: 0.835, apart: 0.022, pace: 0.0012 },
    make: ({ width, height, unit, rng, createSprite }, row) =>
      many(row.count, i => ({
        img: paintFarShip(unit * (row.size[0] + rng() * row.size[1]) * (1 + i * row.grow), rng, { ...row, createSprite }),
        x: width * (row.x[0] + rng() * row.x[1]),
        y: height * (row.y + i * row.apart),
        speed: (rng() - 0.35) * width * row.pace, // most sail one way, some the other
      })),
    draw({ ctx, width, height, t }, ships) {
      for (const { img, x, y, speed } of ships)
        ctx.drawImage(img, x + ((t * speed) % (width * 0.3)), y - img.height + Math.sin(t * 0.9 + y) * height * 0.0015);
    },
  },
  clouds: {
    row: { depth: 9, opacity: 0.95, count: 8, size: [0.3, 0.35], band: [0.04, 0.46], pace: [0.003, 0.007] },
    make: ({ width, height, unit, rng, paintCumulusSprite }, { count, size, band, pace, look }) =>
      many(count, i => ({
        img: paintCumulusSprite(unit * (size[0] + rng() * size[1]), rng, look),
        y: height * (band[0] + (i / count) * band[1]),
        speed: (pace[0] + rng() * pace[1]) * width,
        x: rng() * width,
      })),
    draw({ ctx, width, t }, clouds) {
      for (const { img, x, y, speed } of clouds) ctx.drawImage(img, round(x + t * speed, width + img.width) - img.width, y);
    },
  },
  ...TITLE_CITY_LAYERS,
};
