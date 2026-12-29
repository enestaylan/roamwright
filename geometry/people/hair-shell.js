/**
 * Short hair as one shell over the skull, cut off along the hairline.
 *
 * @level part
 * @module
 */

import * as THREE from 'three';
import { sstep, TAU } from '../../math/numbers/scalar.js';
import { STRANDS } from './hair-tags.js';
import { POINT } from './hair-patch.js';

const MIDDLE = new THREE.Vector3(0, 0.02, -0.012), // about the middle of the skull's dome: hair stands out from here
  TUCK = 0.8, //         how much of its fullness the mass gives up under a fall of long hair
  EDGE = 0.04, //        how much of its fullness the mass keeps at the hairline itself,
  RISE = 0.16, //        and how far inside the hairline it reaches all of it (as the hairline is measured: 1 is half the head's height)
  DETAIL = 11, //        the shell's fineness: its sides are about 10 mm long, too short to show on the head's outline at 0.9 m
  TURNS = 23, //         periods of strands round the head, about the axis the cut's hair lies away from
  SEAM_STEPS = 9, //     halvings that find where the hairline crosses a side of the shell
  TOO_WIDE = 0.3; //     a triangle wider than this across the strands (of the tag's measure) lies on the pole they part from

const _o = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _d = new THREE.Vector3(),
  _e1 = new THREE.Vector3(),
  _e2 = new THREE.Vector3();

/**
 * The mass of a cut. scale: how far out from the skull its fullest stands (across, up, fore and aft, as shares of the skull);
 * inHair(x, y, z): how far inside the hairline a direction lies; drop: how far it hangs below the ears; lumps: how deep its
 * lumps are (a share of the skull) and lumpy: how many there are round the head; tucked(direction): where it lies under a fall of long
 * hair and is drawn in to the skull, 0 to 1.
 * Returns at(direction, lift, out, outward): the point of the mass at a direction from the head's middle, raised off it by lift
 * (metres), and the way out there; and full(direction): how much of its fullness the mass has at a direction, 0 to 1.
 */
function massOf({ skull, scale, inHair, drop = 0, lumps = 0, lumpy = 5, tucked = null }) {
  const full = direction =>
      (EDGE + (1 - EDGE) * sstep(-0.01, RISE, inHair(direction.x, direction.y, direction.z))) * (tucked ? 1 - TUCK * tucked(direction) : 1),
    swell = direction =>
      lumps *
      (Math.sin(direction.x * lumpy * 2.3 + direction.y * lumpy * 1.3) * Math.sin(direction.z * lumpy * 2.1 - direction.y * lumpy * 1.7) +
        0.6 * Math.sin(direction.y * lumpy * 2.9 + direction.x * lumpy * 1.1 - direction.z * lumpy * 1.9)),
    at = (direction, lift, out, outward = _n) => {
      const k = full(direction),
        more = lumps ? swell(direction) * k : 0;
      skull.skull(direction, out);
      out.set(
        out.x * (1 + (scale[0] - 1) * k + more),
        out.y * (1 + (scale[1] - 1) * k + more) * (direction.y < 0 ? 1 + drop : 1),
        out.z * (1 + (scale[2] - 1) * k + more),
      );
      outward.copy(out).sub(MIDDLE).normalize();
      return lift ? out.addScaledVector(outward, lift) : out;
    };
  return { at, full, inHair, skull };
}

/**
 * How far across the strands a direction lies, where the hair of a cut lies away from a pole (the crown's whorl, a parting's end, the
 * knot hair is drawn back to): the angle round that pole, in the tag's measure, a whole number of periods to the turn.
 *
 * @param {number[]} pole A unit direction from the head's middle.
 * @returns {(x: number, y: number, z: number) => number} Where a direction lies across the strands.
 */
function roundPole(pole) {
  const axis = new THREE.Vector3(...pole).normalize(),
    e1 = new THREE.Vector3(1, 0, 0).addScaledVector(axis, -axis.x).normalize(),
    e2 = new THREE.Vector3().crossVectors(axis, e1),
    turn = TURNS * STRANDS.period;
  const across = direction => (Math.atan2(direction.dot(e2), direction.dot(e1)) / TAU) * turn;
  across.turn = turn;
  across.axis = axis;
  return across;
}

/**
 * The shell of a mass, cut off at the hairline: its points (their place, normal, how far inside the hairline and how far across the
 * strands each lies) and its triangles. Kept by the cut's name.
 *
 * @param {Function} sculptMesh Sculpts a shape over a sphere (`createSculptor`).
 * @returns {(key: string, mass: object, across: Function) => object} Gives the shell of a cut.
 */
function createHairShells(sculptMesh) {
  const shells = new Map();
  return function shellOf(key, mass, across) {
    let shell = shells.get(key);
    if (shell) return shell;
    const soup = sculptMesh('mass:' + key, DETAIL, (direction, o) => mass.at(direction, 0, o)),
      { P: positions, N: normals, D: directions } = soup,
      points = [], // x, y, z, the normal, the direction
      inside = [],
      known = new Map(),
      numbered = new Int32Array(soup.n),
      add = (x, y, z, nx, ny, nz, dx, dy, dz, h) => {
        points.push(x, y, z, nx, ny, nz, dx, dy, dz);
        inside.push(h);
        return inside.length - 1;
      };
    // Shared sphere directions have identical positions along the hairline.
    for (let i = 0; i < soup.n; i++) {
      const start = i * 3,
        at =
          Math.round(directions[start] * 2e4) +
          ',' +
          Math.round(directions[start + 1] * 2e4) +
          ',' +
          Math.round(directions[start + 2] * 2e4);
      let v = known.get(at);
      if (v === undefined) {
        v = add(
          positions[start],
          positions[start + 1],
          positions[start + 2],
          normals[start],
          normals[start + 1],
          normals[start + 2],
          directions[start],
          directions[start + 1],
          directions[start + 2],
          mass.inHair(directions[start], directions[start + 1], directions[start + 2]),
        );
        known.set(at, v);
      }
      numbered[i] = v;
    }
    // where the hairline crosses the side from i (inside) to j: found on the mass itself, and kept for the triangle beyond
    const crossings = new Map(),
      cross = (i, j) => {
        const side = i * inside.length + j;
        let v = crossings.get(side);
        if (v !== undefined) return v;
        let low = 0,
          high = 1;
        const firstOffset = i * 9,
          secondOffset = j * 9;
        for (let s = 0; s < SEAM_STEPS; s++) {
          const t = (low + high) / 2;
          _d.set(points[firstOffset + 6], points[firstOffset + 7], points[firstOffset + 8])
            .lerp(_e1.set(points[secondOffset + 6], points[secondOffset + 7], points[secondOffset + 8]), t)
            .normalize();
          if (mass.inHair(_d.x, _d.y, _d.z) > 0) low = t;
          else high = t;
        }
        _d.set(points[firstOffset + 6], points[firstOffset + 7], points[firstOffset + 8])
          .lerp(_e1.set(points[secondOffset + 6], points[secondOffset + 7], points[secondOffset + 8]), low)
          .normalize();
        mass.at(_d, 0, _o);
        _e2
          .set(points[firstOffset + 3], points[firstOffset + 4], points[firstOffset + 5])
          .lerp(_e1.set(points[secondOffset + 3], points[secondOffset + 4], points[secondOffset + 5]), low)
          .normalize();
        v = add(_o.x, _o.y, _o.z, _e2.x, _e2.y, _e2.z, _d.x, _d.y, _d.z, 0);
        crossings.set(side, v);
        return v;
      };
    const triangles = [],
      poly = [];
    for (let t = 0; t < soup.n; t += 3) {
      poly.length = 0;
      for (let e = 0; e < 3; e++) {
        const i = numbered[t + e],
          j = numbered[t + ((e + 1) % 3)];
        if (inside[i] > 0) poly.push(i);
        if (inside[i] > 0 !== inside[j] > 0) poly.push(inside[i] > 0 ? cross(i, j) : cross(j, i));
      }
      for (let f = 1; f + 1 < poly.length; f++) triangles.push(poly[0], poly[f], poly[f + 1]);
    }
    // how far across the strands each corner lies: of one mind within a triangle, whichever way round the pole its points lie
    const strands = new Float32Array(triangles.length);
    for (let t = 0; t < triangles.length; t += 3) {
      let most = 0;
      for (let e = 0; e < 3; e++) {
        const vertexOffset = triangles[t + e] * 9;
        let q = across(_d.set(points[vertexOffset + 6], points[vertexOffset + 7], points[vertexOffset + 8]));
        if (e) {
          q += across.turn * Math.round((strands[t] - q) / across.turn);
          most = Math.max(most, Math.abs(q - strands[t]));
        }
        strands[t + e] = q;
      }
      if (most > TOO_WIDE) strands[t + 1] = strands[t + 2] = strands[t];
    }
    shell = { points: new Float32Array(points), inside: new Float32Array(inside), triangles, strands };
    shells.set(key, shell);
    return shell;
  };
}

/**
 * Puts a mass's shell on a head. colour(inside, dx, dy, dz, out): the hair's colour at a point so far inside the hairline.
 *
 * @param {Function} place Sets a point of the head in the figure.
 * @returns {{ points: Float32Array, triangles: ArrayLike<number> }} The patch, for `packHairPatch`.
 */
function placeHairShell(shell, place, colour) {
  const { points, inside, triangles, strands } = shell,
    placed = new Float32Array(triangles.length * POINT),
    corners = new Array(triangles.length),
    v = [0, 0, 0, 0, 0, 0],
    tint = [0, 0, 0];
  // a corner for each triangle's each point: a point shared by triangles that agree on its strands is one point again in the patch
  const same = new Map();
  let count = 0;
  for (let t = 0; t < triangles.length; t++) {
    const vertexIndex = triangles[t],
      key = vertexIndex * 8192 + Math.round(strands[t] * 1024) + 4096;
    let at = same.get(key);
    if (at === undefined) {
      at = count++;
      same.set(key, at);
      const q = vertexIndex * 9,
        k = at * POINT;
      for (let i = 0; i < 6; i++) v[i] = points[q + i];
      place(v);
      colour(inside[vertexIndex], points[q + 6], points[q + 7], points[q + 8], tint);
      for (let i = 0; i < 6; i++) placed[k + i] = v[i];
      placed[k + 6] = tint[0];
      placed[k + 7] = tint[1];
      placed[k + 8] = tint[2];
      placed[k + 9] = strands[t];
    }
    corners[t] = at;
  }
  return { points: placed.subarray(0, count * POINT), triangles: corners };
}

export { createHairShells, massOf, placeHairShell, roundPole };
