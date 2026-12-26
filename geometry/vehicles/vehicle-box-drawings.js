/**
 * What is cut into the skin of a vehicle that is one box from its nose to its tail: a van, a lorry's cab and its load, a bus, a car of a
 * tram. All of it is lists of outlines in its kind's numbers (`vehicle-kinds.js`), seen from the side, from an end or round a corner.
 * Worker-safe.
 *
 * @level part
 * @module
 */

import { NOWHERE, boxDistance, roundedOutline } from '../meshes/panel-outlines.js';
import { beyondStrips, straightCuts } from '../meshes/straight-cuts.js';
import { PIECE, arches, round } from './vehicle-drawings.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';

const { max, min } = Math;

const LIP = 0.05; // metres round an arch within which its lip bends the skin

/**
 * What is drawn on a box. Every outline is a list of corners, `[across or back, up]`, metres; those of an end give its left half and are
 * mirrored, unless they are said to lie `apart`.
 * @typedef {object} BoxDrawing
 * @property {number[][][]} [windows] Panes seen from the side, and `leftWindows` or `rightWindows` those of one side only.
 * @property {number[][][]} [bands] The black round them.
 * @property {number[][]} [screen] The windscreen, and `screenBand` the black round it.
 * @property {number[][]} [rearPane] The rear window.
 * @property {number[][][]} [rearPanes] Rear windows in pairs, one on each side of the middle.
 * @property {number[][]} [headlamp] A lamp by the way round the corner; `taillamp` the same at the rear.
 * @property {number[][][]} [grilles] Openings at the front.
 * @property {number} [skirt=0.04] How high the unpainted foot is, metres; `skirtEnds` the same at both ends.
 * @property {number[][][]} [seams] Doors and flaps seen from the side; `leftSeams` and `rightSeams` those of one side.
 * @property {number[][][]} [endSeams] Those at the front, and `rearSeams` at the rear.
 * @property {number} [middleSeam] The height above which two doors meet in the middle of the rear.
 * @property {number} [second] The height up to which it has its second colour.
 */

const FAR = 2; // the level of detail from which windows are cut along straight lines alone, without roundings,
const FARTHER = 3; // and that from which the black round them is one dark strip with them

const mirrored = points => [...points, ...points.toReversed().map(([x, y]) => [-x, y])];
const least = (list, p, half) => {
  let far = NOWHERE;
  for (const one of list) far = min(far, one(p, half));
  return far;
};

/**
 * Draws a vehicle that is one box.
 *
 * @param {import('./vehicle-kinds.js').VehicleKind} kind Its row of numbers.
 * @param {ReturnType<typeof import('./vehicle-body.js').bodyCurves>} curves Its body's curves.
 * @returns {{ body: import('./vehicle-drawings.js').ShellDrawing }} What is cut into it; `body.uneven` is true where its two sides differ.
 */
export function boxDrawing({ form, drawn }, curves) {
  const { length, axles, width } = form,
    middle = length / 2,
    { foot } = curves,
    arch = axles.length && (form.arch ?? 0.05) > 0 ? arches(form) : () => NOWHERE,
    onFlank = p => p.x >= width * 0.36,
    side = (points, soft, only = 0) => {
      const far = roundedOutline(points, soft);
      return (p, half) => (!onFlank(p) || (only && half !== only) ? NOWHERE : far(p.s, p.y));
    },
    atFront = p => p.s <= middle * 0.6,
    atRear = p => p.s >= length - middle * 0.4,
    ahead = (points, soft) => {
      const far = roundedOutline(points, soft);
      return p => (atFront(p) ? far(p.x, p.y) : NOWHERE);
    },
    behind = (points, soft) => {
      const far = roundedOutline(points, soft);
      return p => (atRear(p) ? far(p.x, p.y) : NOWHERE);
    },
    sided = (name, soft) => [
      ...(drawn[name] ?? []).map(points => side(points, soft)),
      ...(drawn[`left${name[0].toUpperCase()}${name.slice(1)}`] ?? []).map(points => side(points, soft, 1)),
      ...(drawn[`right${name[0].toUpperCase()}${name.slice(1)}`] ?? []).map(points => side(points, soft, -1)),
    ],
    windows = [
      ...sided('windows', 0.05),
      ...(drawn.rearPane ? [behind(mirrored(drawn.rearPane), 0.06)] : []),
      ...(drawn.rearPanes ?? []).map(points => behind(points, 0.04)),
    ],
    screen = drawn.screen ? ahead(mirrored(drawn.screen), 0.07) : () => NOWHERE,
    bands = [
      ...sided('bands', 0.03),
      ...(drawn.screenBand ? [ahead(mirrored(drawn.screenBand), 0.08)] : []),
      ...(drawn.rearBand ? [behind(mirrored(drawn.rearBand), 0.05)] : []),
    ],
    lamp = drawn.headlamp && roundedOutline(drawn.headlamp, 0.02),
    lampAt = p => (!lamp || p.s > middle * 0.7 ? NOWHERE : lamp(round(p), p.y)),
    tail = drawn.taillamp && roundedOutline(drawn.taillamp, 0.018),
    tailAt = p => (!tail || p.s < length - middle * 0.5 ? NOWHERE : tail(round(p, length), p.y)),
    grilles = (drawn.grilles ?? []).map(points => ahead(mirrored(points), 0.03)),
    skirt = drawn.skirt ?? 0.04,
    lower = p =>
      min(
        p.y - foot(p.s) - skirt,
        p.s < middle ? (p.s < 0.55 ? p.y - (drawn.skirtFront ?? 0) : NOWHERE) : p.s > length - 0.2 ? p.y - (drawn.skirtRear ?? 0) : NOWHERE,
      ),
    niche = drawn.plate?.rear,
    plateAt = p => (niche === undefined || p.s < length - 0.5 ? NOWHERE : boxDistance(p.x, p.y - niche, 0.3, 0.085, 0.02)),
    colour = p => (drawn.second === undefined ? NOWHERE : p.y - drawn.second),
    seams = [
      ...sided('seams', 0.05).map(far => ({ far })),
      ...(drawn.endSeams ?? []).map(points => ({ far: ahead(mirrored(points), 0.03) })),
      ...(drawn.rearSeams ?? []).map(points => ({ far: behind(mirrored(points), 0.04), beyond: p => (length - 0.2 - p.s) * 3 })),
    ],
    glazed = [...windows, screen],
    dark = [...glazed, ...bands],
    both = name =>
      [name, `left${name[0].toUpperCase()}${name.slice(1)}`, `right${name[0].toUpperCase()}${name.slice(1)}`].flatMap(
        one => drawn[one] ?? [],
      ),
    // the panes and the black round them on the flanks, at the front and at the rear, as straight lines have to know them
    straight = [
      [both('windows'), both('bands'), { along: p => p.s, on: onFlank }],
      [[drawn.screen], [drawn.screenBand], { along: p => p.x, on: atFront }],
      [[drawn.rearPane, ...(drawn.rearPanes ?? [])], [drawn.rearBand], { along: p => p.x, on: atRear }],
    ].map(([panes, strips, on]) => [panes.filter(Boolean), strips.filter(Boolean), on]),
    uneven = Object.keys(drawn).some(name => /^(left|right)/.test(name));
  // two doors that meet in the middle: the middle line is an edge of the grid as it is
  if (drawn.middleSeam !== undefined)
    seams.push({
      far: p => (p.s < length - 0.4 ? NOWHERE : p.x),
      beyond: p => max(drawn.middleSeam - p.y, p.y - curves.deck(length) + 0.05),
    });
  return {
    body: {
      uneven,
      cuts: [
        { far: arch, fine: 0.17, until: 3 },
        { far: p => arch(p) - LIP, fine: 0.3, until: 0 },
        ...[1, -1].flatMap(half => (half < 0 && !uneven ? [] : [{ far: p => least(windows, p, half), fine: 0.3, until: FAR - 1 }])),
        { far: screen, fine: 0.3, until: FAR - 1 },
        ...[1, -1].flatMap(half => (half < 0 && !uneven ? [] : [{ far: p => least(bands, p, half), fine: 0.4, until: FAR - 1 }])),
        ...straight.flatMap(([panes, strips, on]) => [
          ...straightCuts([...panes, ...strips], on).map(cut => ({ ...cut, from: FAR, until: FAR })),
          ...straightCuts([...strips, ...beyondStrips(panes, strips)], on).map(cut => ({ ...cut, from: FARTHER, until: FARTHER })),
        ]),
        { far: lampAt, fine: 0.09, until: 2 },
        { far: tailAt, fine: 0.09, until: 2 },
        { far: p => least(grilles, p), fine: 0.2, until: 2 },
        { far: plateAt, fine: 0.2, until: 0 },
        { far: lower, fine: 0.6, until: 2 },
        { far: colour, fine: 1, until: 3 },
        ...seams.flatMap(({ far }) => (uneven ? [1, -1] : [1]).map(half => ({ far: p => far(p, half), fine: 0.3, until: 1 }))),
      ],
      seams,
      pieceOf(spot, on, level, half) {
        const near = level === 0;
        if (arch(spot) < 0) return PIECE.arch;
        if (on === 'under') return PIECE.dark;
        if (least(level < FARTHER ? glazed : dark, spot, half) < 0) return near && !drawn.blind ? PIECE.glazed : PIECE.pane;
        if (level < FARTHER) {
          if (lampAt(spot) < 0) return near ? PIECE.housing : PIECE.headlamp;
          if (tailAt(spot) < 0) return near ? PIECE.glow : PIECE.taillamp;
          if (least(grilles, spot) < 0) return near ? PIECE.grille : PIECE.flat;
          if (least(bands, spot, half) < 0) return PIECE.gloss;
        }
        if (near && plateAt(spot) < 0) return PIECE.recess;
        if (lower(spot) < 0) return PIECE.trim;
        return colour(spot) < 0 ? SECOND : PIECE.paint;
      },
    },
  };
}

const SECOND = { face: VEHICLE_FACE.second };
