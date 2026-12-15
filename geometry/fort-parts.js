/**
 * Shared procedural fortification building blocks: radial and linear merlon rows, round towers with battered bases and
 * corbelled heads, town-frame battlements, iron portcullis lattices, sloped walkable ramp decks, and polyline gate framing.
 * Worker-safe: uses only geometry builders and unit transforms, with no DOM or WebGL globals.
 * @module
 */

import { dim } from '../math/color.js';
import { TAU } from '../math/scalar.js';
import { TRS } from './primitives.js';

const DEFAULT_LOOP_COLOR = [0.03, 0.028, 0.025];
const DEFAULT_IRON_COLOR = [0.05, 0.048, 0.045];

export { PALISADE_DEFAULTS, buildLogPalisade, planVillagePalisade } from './fort-palisade.js';

/**
 * Shared city-wall and court-wall dimensions in metres used by `createCityFortification`.
 */
export const CITY_WALL = Object.freeze({
  height: 8.4,
  thickness: 3,
  tower: 8.5,
  gate: 8,
  gateHead: 5.6,
  gatehouseThickness: 3.6,
  gatehouseFace: 1.8,
  courtThickness: 1.6,
  parapetThickness: 0.55,
});

/**
 * Adds a ring of radial merlons around a circular tower top.
 * @param {object} builder - Target geometry builder (`GeometryBuilder`).
 * @param {number} x - Tower centre X in metres.
 * @param {number} y - Base Y of the merlons in metres.
 * @param {number} z - Tower centre Z in metres.
 * @param {number} radius - Radial distance from centre to each merlon's middle in metres.
 * @param {number} count - Number of merlons evenly spaced around the circle.
 * @param {number} width - Merlon width tangent to the circle in metres.
 * @param {number} height - Merlon height in metres.
 * @param {number} depth - Merlon radial thickness in metres.
 * @param {number[]} color - Linear RGB colour `[r, g, b]`.
 * @param {object} [options] - Optional angle calculation mode.
 * @param {boolean} [options.scaleFirst=false] - Compute `(k * TAU) / count` instead of `(k / count) * TAU`.
 * @returns {void}
 */
export function addRadialMerlons(builder, x, y, z, radius, count, width, height, depth, color, { scaleFirst = false } = {}) {
  for (let k = 0; k < count; k++) {
    const angle = scaleFirst ? (k * TAU) / count : (k / count) * TAU;
    builder.box(x + Math.cos(angle) * radius, y, z + Math.sin(angle) * radius, width, height, depth, color, Math.PI / 2 - angle);
  }
}

/**
 * Adds a straight row of evenly spaced merlons centred along the local X axis.
 * @param {object} builder - Target geometry builder (`GeometryBuilder`).
 * @param {number} length - Total span length in metres.
 * @param {number} y - Base Y of the merlons in metres.
 * @param {number} z - Local Z coordinate of the merlon line in metres.
 * @param {number} color - Linear RGB colour `[r, g, b]`.
 * @param {object} [options] - Merlon dimensions in metres.
 * @param {number} [options.width=1.5] - Individual merlon width in metres.
 * @param {number} [options.height=0.9] - Individual merlon height in metres.
 * @param {number} [options.depth=0.6] - Individual merlon thickness in metres.
 * @param {number} [options.step] - Centre-to-centre spacing in metres (defaults to `width * 2`).
 * @returns {void}
 */
export function addMerlonRow(builder, length, y, z, color, { width = 1.5, height = 0.9, depth = 0.6, step = width * 2 } = {}) {
  for (let x = -length / 2 + width / 2; x < length / 2; x += step) builder.box(x, y, z, width, height, depth, color);
}

/**
 * Adds a cylindrical masonry tower with a battered plinth, shaft, corbelled parapet ring, radial merlons, and optional
 * arrow loops.
 * @param {object} builder - Target geometry builder (`GeometryBuilder`).
 * @param {object} options - Tower placement, dimensions (in metres), shapes and shading.
 * @param {number} options.x - Centre X in metres.
 * @param {number} [options.y=0] - Ground height Y in metres.
 * @param {number} options.z - Centre Z in metres.
 * @param {number} options.diameter - Shaft diameter in metres.
 * @param {number} options.height - Shaft height above `y` in metres.
 * @param {number} [options.deep=3] - Foundation depth below `y` in metres.
 * @param {number[]} options.color - Base linear RGB stone colour `[r, g, b]`.
 * @param {object} options.cylinder - Unit cylinder geometry (e.g. `shapes.cyl16`).
 * @param {Function} [options.transform=TRS] - Matrix builder `TRS(x, y, z, sx, sy, sz, ry)`.
 * @param {number} [options.footTint=0.9] - Brightness multiplier on the battered foot.
 * @param {number} [options.footOver=1] - Extra diameter of the battered foot in metres.
 * @param {number} [options.footRise=1.4] - Height of the battered foot above `y` in metres.
 * @param {number} [options.shaftTint=0.96] - Brightness multiplier on the tower shaft (`1` uses `color` verbatim).
 * @param {number} [options.headOver=0.8] - Extra diameter of the corbelled head ring in metres.
 * @param {number} [options.headHeight=0.6] - Thickness of the corbelled head ring in metres.
 * @param {number} [options.headDrop=0.3] - Vertical drop of the head ring below `y + height` in metres.
 * @param {number} [options.merlonPitch=2.3] - Circumferential pitch between merlons in metres.
 * @param {boolean} [options.merlonFromShaft=false] - Compute merlon count from shaft diameter rather than head diameter.
 * @param {number} [options.merlonInset=0.3] - Inward offset of merlons from ring outer radius in metres.
 * @param {number} [options.merlonWidth=1.2] - Merlon width in metres.
 * @param {number} [options.merlonHeight=1.1] - Merlon height in metres.
 * @param {number} [options.merlonDepth=0.6] - Merlon depth in metres.
 * @param {number} [options.merlonRise=0.3] - Height of merlon bases above `y + height` in metres.
 * @param {number} [options.loops=0] - Number of arrow loops placed around the waist (`0` for none).
 * @param {number} [options.loopPhase=0.4] - Starting azimuth offset of the arrow loops in radians.
 * @param {number[]} [options.loopColor] - Linear RGB colour of arrow loop openings.
 * @returns {void}
 */
export function addRoundTower(
  builder,
  {
    x,
    y = 0,
    z,
    diameter,
    height,
    deep = 3,
    color,
    cylinder,
    transform = TRS,
    footTint = 0.9,
    footOver = 1,
    footRise = 1.4,
    shaftTint = 0.96,
    headTint = 1.06,
    headOver = 0.8,
    headHeight = 0.6,
    headDrop = 0.3,
    merlonPitch = 2.3,
    merlonFromShaft = false,
    merlonInset = 0.3,
    merlonWidth = 1.2,
    merlonHeight = 1.1,
    merlonDepth = 0.6,
    merlonRise = 0.3,
    loops = 0,
    loopPhase = 0.4,
    loopColor = DEFAULT_LOOP_COLOR,
  },
) {
  const head = diameter + headOver;
  const ringDiameter = merlonFromShaft ? diameter : head;
  const merlonCount = Math.round((Math.PI * ringDiameter) / merlonPitch);
  builder.add(cylinder, dim(color, footTint), transform(x, y - deep, z, diameter + footOver, deep + footRise, diameter + footOver));
  builder.add(cylinder, shaftTint === 1 ? color : dim(color, shaftTint), transform(x, y, z, diameter, height, diameter));
  builder.add(cylinder, dim(color, headTint), transform(x, y + height - headDrop, z, head, headHeight, head));
  addRadialMerlons(
    builder,
    x,
    y + height + merlonRise,
    z,
    ringDiameter / 2 - merlonInset,
    merlonCount,
    merlonWidth,
    merlonHeight,
    merlonDepth,
    color,
  );
  for (let k = 0; k < loops; k++) {
    const angle = (k / loops) * Math.PI * 2 + loopPhase;
    builder.box(
      x + Math.cos(angle) * (diameter / 2),
      y + height * 0.62,
      z + Math.sin(angle) * (diameter / 2),
      0.5,
      1.5,
      0.12,
      loopColor,
      Math.PI / 2 - angle,
    );
  }
}

/**
 * Adds a battlement (breast-high parapet plus capped merlons with alternating stone shades) along a segment from
 * `(u0, v0)` to `(u1, v1)` in a town frame where local Z equals `-v`.
 * @param {object} builder - Target stone geometry builder (`GeometryBuilder`).
 * @param {number} u0 - Start U coordinate in metres.
 * @param {number} v0 - Start V coordinate in metres.
 * @param {number} u1 - End U coordinate in metres.
 * @param {number} v1 - End V coordinate in metres.
 * @param {number} y - Base Y of the parapet in metres.
 * @param {number[]} color - Base linear RGB stone colour `[r, g, b]`.
 * @param {object} [options] - Optional parapet and merlon proportions in metres.
 * @param {number} [options.parapet=1.05] - Height of the continuous breast wall in metres.
 * @param {number} [options.merlon=0.95] - Height of each merlon above the breast wall in metres.
 * @param {number} [options.pitch=2.4] - Target centre-to-centre merlon pitch in metres.
 * @param {number} [options.thick=0.62] - Thickness of parapet and merlons in metres.
 * @returns {void}
 */
export function addBattlement(builder, u0, v0, u1, v1, y, color, { parapet = 1.05, merlon = 0.95, pitch = 2.4, thick = 0.62 } = {}) {
  const len = Math.hypot(u1 - u0, v1 - v0);
  const ang = Math.atan2(v1 - v0, u1 - u0);
  const count = Math.max(1, Math.round(len / pitch));
  builder.box((u0 + u1) / 2, y, -(v0 + v1) / 2, len, parapet, thick, dim(color, 1.02), ang);
  for (let i = 0; i < count; i++) {
    const t = (i + 0.5) / count;
    const u = u0 + (u1 - u0) * t;
    const v = v0 + (v1 - v0) * t;
    builder.box(u, y + parapet, -v, (len / count) * 0.58, merlon, thick, dim(color, 0.97 + 0.06 * (i % 2)), ang);
    builder.box(u, y + parapet + merlon, -v, (len / count) * 0.58 + 0.12, 0.12, thick + 0.12, dim(color, 1.08), ang);
  }
}

/**
 * Adds an iron portcullis lattice across a gate passage.
 * @param {object} builder - Target geometry builder (`GeometryBuilder`).
 * @param {object} options - Placement and lattice dimensions in metres.
 * @param {(along: number, out: number) => [number, number]} options.at - Maps `(along, out)` to `(u, v)` in a town frame (`z = -v`).
 * @param {number} options.along - Centre coordinate along the wall in metres.
 * @param {number} options.out - Offset perpendicular to the wall in metres.
 * @param {number} options.angle - Yaw rotation in radians.
 * @param {number} options.y - Passage floor height in metres.
 * @param {number} options.width - Clear passage width in metres.
 * @param {number} options.height - Passage ceiling height above `y` in metres.
 * @param {number} options.grille - Bottom clearance of the raised portcullis above `y` in metres.
 * @param {number[]} [options.color] - Linear RGB iron colour.
 * @returns {void}
 */
export function addPortcullis(builder, { at, along, out, angle, y, width, height, grille, color = DEFAULT_IRON_COLOR }) {
  const bars = Math.round(width / 0.52);
  for (let i = 0; i <= bars; i++) {
    const [bu, bv] = at(along - width / 2 + 0.2 + ((width - 0.4) * i) / bars, out);
    builder.box(bu, y + grille - 0.3, -bv, 0.11, height - grille + 0.5, 0.11, color, angle);
  }
  const [bu, bv] = at(along, out);
  for (let hy = y + grille + 0.1; hy < y + height; hy += 0.52) builder.box(bu, hy, -bv, width - 0.4, 0.1, 0.13, color, angle);
}

/**
 * Appends a sloped walkable deck from `(u0, v0)` at height `y0` to `(u1, v1)` at height `y1` in a town frame.
 * @param {object[]} decks - Space deck array to push into.
 * @param {(u: number, v: number) => [number, number]} world - Maps town `(u, v)` to world `[x, z]`.
 * @param {number} u0 - Start U in metres.
 * @param {number} v0 - Start V in metres.
 * @param {number} u1 - End U in metres.
 * @param {number} v1 - End V in metres.
 * @param {number} y0 - Start elevation in metres.
 * @param {number} y1 - End elevation in metres.
 * @param {number} width - Walkable deck width in metres.
 * @param {number} [endOverlap=0] - Extend each end of the walkable bounds, in metres.
 * @returns {void}
 */
export function addRampDeck(decks, world, u0, v0, u1, v1, y0, y1, width, endOverlap = 0) {
  const [x0, z0] = world(u0, v0);
  const [x1, z1] = world(u1, v1);
  const run = Math.hypot(x1 - x0, z1 - z0);
  decks.push({
    x: (x0 + x1) / 2,
    z: (z0 + z1) / 2,
    hx: width / 2,
    hz: run / 2 + endOverlap,
    c: (z1 - z0) / run, // local Z runs up the slope
    s: (x1 - x0) / run,
    y: (y0 + y1) / 2,
    k: (y1 - y0) / run,
  });
}

/**
 * Projects each gate specification onto the nearest segment of a polyline curtain wall, returning each gate's snapped
 * position, segment index, distance along that segment, tangent `(ux, uz)` and outward normal `(nx, nz)`.
 * @param {Array<[number, number]>} wall - Ordered wall vertices `[x, z]` in metres.
 * @param {Array<{ x: number, z: number } & Record<string, any>>} gates - Gate descriptors with approximate world `(x, z)`.
 * @returns {Array<object>} Gate frames with `{ ...gate, d, leg, t, x, z, ux, uz, nx, nz }`.
 */
export function wallGateFrames(wall, gates) {
  return gates.map(gate => {
    let best = null;
    for (let i = 0; i < wall.length - 1; i++) {
      const [ax, az] = wall[i];
      const [bx, bz] = wall[i + 1];
      const length = Math.hypot(bx - ax, bz - az);
      const ux = (bx - ax) / length;
      const uz = (bz - az) / length;
      const t = Math.max(0, Math.min(length, (gate.x - ax) * ux + (gate.z - az) * uz));
      const d = Math.hypot(ax + ux * t - gate.x, az + uz * t - gate.z);
      if (!best || d < best.d) best = { d, leg: i, t, x: ax + ux * t, z: az + uz * t, ux, uz, nx: uz, nz: -ux };
    }
    return { ...gate, ...best };
  });
}
