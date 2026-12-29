/**
 * Shapes made by hand, as it were: rings lofted along a path, and a sphere pushed into any form.
 *
 * ```js
 * const { loft } = createSculptor();
 * ```
 *
 * @level matter
 * @need a shape that no box or tube gives: a gourd, a statue's cloak, a hide
 * @module
 */

import * as THREE from 'three';
import { TAU, clamp } from '../../math/numbers/scalar.js';

/**
 * Scopes mutable scratch space, LOD selection and cached geometry to a single consumer.
 *
 * @param {object} [options]
 * @param {Function} [options.vertexTag] Gives each vertex the number its material reads.
 * @returns {{ loft: Function, sculptMesh: Function, setCoarseness: Function }} The tools; `setCoarseness` sets how coarse
 *   what is made after it is cut: 0 in full, 1 half as fine, 2 for the smallest on the screen.
 */
export function createSculptor({ vertexTag } = {}) {
  const _lp = [],
    _ln = [],
    _lt = [],
    _lf = [],
    _pt = [0, 0, 0];
  function setCoarseness(level) {
    coarseness = level;
  }
  // Level 1 halves detail. Level 2 is for the smallest screen-space silhouettes.
  let coarseness = 0;
  // rings: [y, rx, rz, cx, cz, col, bone1, bone2, weight1]; a ring marked `fine` is left out of the far and light versions.
  // options.fold(v, angle) scales the radius (pleats); options.lay(point, angle, ring) moves a ring's point [x, y, z] at that angle from where the level
  // ring puts it (a hem that dips, a ring that slopes, a muscle's swell); options.tint(point, angle, ring) is how bright the ring's colour is
  // there (a crease's shade, at most 1); o.sk(y, a, ring) gives a point's bones and weight in place of its ring's; o.a0/o.a1
  // give an open sheet; o.joined puts each point in once and joins the triangles through them by number (a sixth of the points,
  // for a builder whose geometry is drawn by its numbers: a person's body). o.relief(y, a, ring) is what stands out of the surface
  // at a ring's height y and angle a, in metres along its normal (cloth's folds): its slopes turn the normals as well, worked out
  // from the relief itself and not from the points round about, so that folds only two or three rings or sides apart are lit as
  // folds even on sparse meshes. The optional factory vertexTag callback classifies individual vertices.
  const RELIEF_STEP = [0.002, 0.02], // how far apart the relief is read to find its slope: metres of height, radians round
    _lq = [],
    _lm = [];
  function loft(builder, ox, oy, oz, rings, segments, options = {}) {
    if (coarseness) {
      segments = coarseness > 1 ? Math.max(5, Math.round(segments * 0.38)) : Math.max(5, (segments + 1) >> 1);
      rings = rings.filter(r => !r.fine);
    }
    const ringCount = rings.length,
      fromAngle = options.a0 ?? 0,
      toAngle = options.a1 ?? TAU,
      closed = toAngle - fromAngle > TAU - 1e-4,
      sideCount = closed ? segments : segments + 1,
      places = _lp,
      normals = _ln,
      tints = _lt,
      turned = _lf,
      { fold, lay, tint } = options,
      up = rings[ringCount - 1][0] > rings[0][0],
      facing = up ? -1 : 1; // the sign that has a normal look out of its triangles' drawn side
    for (let i = 0; i < ringCount; i++) {
      const r = rings[i];
      for (let j = 0; j < sideCount; j++) {
        const angle = fromAngle + ((toAngle - fromAngle) * j) / segments,
          k = fold ? fold(i / (ringCount - 1), angle) : 1,
          q = (i * sideCount + j) * 3;
        _pt[0] = r[3] + Math.cos(angle) * r[1] * k;
        _pt[1] = r[0];
        _pt[2] = r[4] + Math.sin(angle) * r[2] * k;
        if (lay) lay(_pt, angle, r);
        if (tint) tints[i * sideCount + j] = tint(_pt, angle, r);
        places[q] = ox + _pt[0];
        places[q + 1] = oy + _pt[1];
        places[q + 2] = oz + _pt[2];
      }
    }
    const vertexOffset = (i, j) => (i * sideCount + (closed ? (j + sideCount) % sideCount : clamp(j, 0, sideCount - 1))) * 3;
    for (let i = 0; i < ringCount; i++)
      for (let j = 0; j < sideCount; j++) {
        const previousSideOffset = vertexOffset(i, j - 1),
          B_ = vertexOffset(i, j + 1),
          C_ = vertexOffset(Math.max(0, i - 1), j),
          nextRingOffset = vertexOffset(Math.min(ringCount - 1, i + 1), j),
          start = (i * sideCount + j) * 3,
          ring = rings[i];
        const tx = places[B_] - places[previousSideOffset],
          ty = places[B_ + 1] - places[previousSideOffset + 1],
          tz = places[B_ + 2] - places[previousSideOffset + 2],
          ux = places[nextRingOffset] - places[C_],
          uy = places[nextRingOffset + 1] - places[C_ + 1],
          uz = places[nextRingOffset + 2] - places[C_ + 2];
        const nx = ty * uz - tz * uy,
          ny = tz * ux - tx * uz,
          nz = tx * uy - ty * ux,
          l = Math.hypot(nx, ny, nz) || 1,
          // away from the middle, the way a relief stands out; the light's normal is turned below to the side that is seen: a flat
          // end and the inside of a turned hem have none by the middle, or the wrong one
          s = nx * (places[start] - ox - ring[3]) + nz * (places[start + 2] - oz - ring[4]) < 0 ? -1 : 1;
        normals[start] = (nx / l) * s;
        normals[start + 1] = (ny / l) * s;
        normals[start + 2] = (nz / l) * s;
        turned[start / 3] = s === facing ? 1 : -1;
      }
    if (options.relief) raise(rings, sideCount, closed, fromAngle, (toAngle - fromAngle) / segments, vertexOffset, options.relief);
    const tag = builder.tv,
      sk = options.sk,
      vertex = (i, j) => {
        const start = vertexOffset(i, j),
          ring = rings[i],
          ringColor = ring[5],
          t = tint ? tints[start / 3] : 1,
          turn = turned[start / 3],
          angle = fromAngle + ((toAngle - fromAngle) * j) / segments;
        if (vertexTag) builder.tv = vertexTag(builder, ring, angle, options, tag);
        const binding = sk ? sk(ring[0], angle, ring) : null;
        builder.raw(
          places[start],
          places[start + 1],
          places[start + 2],
          normals[start] * turn,
          normals[start + 1] * turn,
          normals[start + 2] * turn,
          ringColor[0] * t,
          ringColor[1] * t,
          ringColor[2] * t,
          binding ? binding[0] : ring[6] || 0,
          binding ? binding[1] : (ring[7] ?? (ring[6] || 0)),
          binding ? binding[2] : (ring[8] ?? 1),
        );
      };
    if (options.joined) {
      // each point once, and the triangles through them by number
      const first = builder.count / 3,
        corners = [],
        at = (i, j) => i * sideCount + (closed ? j % sideCount : j);
      for (let i = 0; i < ringCount; i++) for (let j = 0; j < sideCount; j++) vertex(i, j);
      for (let i = 0; i < ringCount - 1; i++)
        for (let j = 0; j < segments; j++) {
          if (up) corners.push(at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1));
          else corners.push(at(i, j), at(i + 1, j + 1), at(i + 1, j), at(i, j), at(i, j + 1), at(i + 1, j + 1));
        }
      builder.triangles(first, corners);
    } else
      for (let i = 0; i < ringCount - 1; i++)
        for (let j = 0; j < segments; j++) {
          if (up) {
            vertex(i, j);
            vertex(i + 1, j);
            vertex(i + 1, j + 1);
            vertex(i, j);
            vertex(i + 1, j + 1);
            vertex(i, j + 1);
          } else {
            vertex(i, j);
            vertex(i + 1, j + 1);
            vertex(i + 1, j);
            vertex(i, j);
            vertex(i, j + 1);
            vertex(i + 1, j + 1);
          }
        }
    if (vertexTag) builder.tv = tag;
  }
  // Moves a loft's points (_lp, with their normals _ln) out by its relief and turns each normal down the relief's slopes: along the
  // ring (the slope for each radian, over the metres a radian is there) and from ring to ring (the slope for each metre of
  // height, over the metres of surface a metre of height is there).
  function raise(rings, sideCount, closed, fromAngle, step, vertexOffset, relief) {
    const ringCount = rings.length,
      places = _lp,
      normals = _ln,
      [heightStep, angleStep] = RELIEF_STEP;
    for (let i = 0; i < ringCount; i++) {
      const ring = rings[i],
        y = ring[0],
        low = Math.max(0, i - 1),
        high = Math.min(ringCount - 1, i + 1),
        rise = rings[high][0] - rings[low][0];
      for (let j = 0; j < sideCount; j++) {
        const angle = fromAngle + step * j,
          start = (i * sideCount + j) * 3,
          previousSideOffset = vertexOffset(i, j - 1),
          nextSideOffset = vertexOffset(i, j + 1),
          previousRingOffset = vertexOffset(low, j),
          nextRingOffset = vertexOffset(high, j),
          out = relief(y, angle, ring),
          round = (relief(y, angle + angleStep, ring) - relief(y, angle - angleStep, ring)) / (2 * angleStep),
          up = (relief(y + heightStep, angle, ring) - relief(y - heightStep, angle, ring)) / (2 * heightStep),
          tx = places[nextSideOffset] - places[previousSideOffset],
          ty = places[nextSideOffset + 1] - places[previousSideOffset + 1],
          tz = places[nextSideOffset + 2] - places[previousSideOffset + 2],
          ux = places[nextRingOffset] - places[previousRingOffset],
          uy = places[nextRingOffset + 1] - places[previousRingOffset + 1],
          uz = places[nextRingOffset + 2] - places[previousRingOffset + 2],
          turn = (closed ? 2 : Math.min(sideCount - 1, j + 1) - Math.max(0, j - 1)) * step, // radians between the two neighbours (one step at an open sheet's edge)
          kt = (round * turn) / (tx * tx + ty * ty + tz * tz || 1),
          ku = (up * rise) / (ux * ux + uy * uy + uz * uz || 1),
          nx = normals[start] - kt * tx - ku * ux,
          ny = normals[start + 1] - kt * ty - ku * uy,
          nz = normals[start + 2] - kt * tz - ku * uz,
          l = Math.hypot(nx, ny, nz) || 1;
        _lq[start] = places[start] + normals[start] * out;
        _lq[start + 1] = places[start + 1] + normals[start + 1] * out;
        _lq[start + 2] = places[start + 2] + normals[start + 2] * out;
        _lm[start] = nx / l;
        _lm[start + 1] = ny / l;
        _lm[start + 2] = nz / l;
      }
    }
    for (let k = ringCount * sideCount * 3 - 1; k >= 0; k--) {
      places[k] = _lq[k];
      normals[k] = _lm[k];
    }
  }
  const meshes = new Map();
  // A sphere pushed into shape by samplePoint(direction, outPos, channels). Cached by key; channels are a colour mix and a brightness.
  function sculptMesh(key, detail, samplePoint, warp = 0) {
    if (coarseness > 1) {
      key += ':light';
      detail = Math.max(2, (detail + 1) >> 2);
    } else if (coarseness) {
      key += ':lo';
      detail = Math.max(3, detail >> 1);
    }
    if (meshes.has(key)) return meshes.get(key);
    const sphere = new THREE.IcosahedronGeometry(1, detail).attributes.position.array,
      n = sphere.length / 3;
    const places = new Float32Array(n * 3),
      normals = new Float32Array(n * 3),
      tintWeights = new Float32Array(n),
      boneWeights = new Float32Array(n),
      directions = new Float32Array(n * 3);
    const direction = new THREE.Vector3(),
      t1 = new THREE.Vector3(),
      t2 = new THREE.Vector3(),
      here = new THREE.Vector3(),
      besideOne = new THREE.Vector3(),
      besideTwo = new THREE.Vector3(),
      channels = [0, 1],
      unused = [0, 1],
      step = 0.02;
    for (let i = 0; i < n; i++) {
      direction.set(sphere[i * 3], sphere[i * 3 + 1], sphere[i * 3 + 2] + warp).normalize();
      directions[i * 3] = direction.x;
      directions[i * 3 + 1] = direction.y;
      directions[i * 3 + 2] = direction.z;
      samplePoint(direction, here, channels);
      t1.set(direction.z, 0, -direction.x);
      if (t1.lengthSq() < 1e-4) t1.set(1, 0, 0);
      t1.normalize();
      t2.crossVectors(direction, t1);
      samplePoint(t1.multiplyScalar(step).add(direction).normalize(), besideOne, unused);
      samplePoint(t2.multiplyScalar(step).add(direction).normalize(), besideTwo, unused);
      besideOne.sub(here);
      besideTwo.sub(here);
      t1.crossVectors(besideOne, besideTwo).normalize();
      if (t1.dot(direction) < 0) t1.negate();
      places[i * 3] = here.x;
      places[i * 3 + 1] = here.y;
      places[i * 3 + 2] = here.z;
      normals[i * 3] = t1.x;
      normals[i * 3 + 1] = t1.y;
      normals[i * 3 + 2] = t1.z;
      tintWeights[i] = channels[0];
      boneWeights[i] = channels[1];
    }
    const mesh = { P: places, N: normals, A: tintWeights, B: boneWeights, D: directions, n };
    meshes.set(key, mesh);
    return mesh;
  }
  return { loft, sculptMesh, setCoarseness };
}

const _e1 = new THREE.Vector3(),
  _e2 = new THREE.Vector3();
/**
 * One triangle of points [x, y, z, nx, ny, nz, own colour, own weight], wound so that it faces the way its normals do. A point without
 * a colour or a weight of its own takes col and weight.
 *
 * @param {import('../builder/builder.js').GB} builder The builder.
 * @param {number[]} firstPoint As above; `secondPoint` and `thirdPoint` likewise.
 * @param {number[]} secondPoint
 * @param {number[]} thirdPoint
 * @param {number} bone The bone it follows most.
 * @param {number} [other] The one that has the rest.
 */
export function triangle(builder, firstPoint, secondPoint, thirdPoint, col, bone, other = bone, weight = 1) {
  _e1.set(secondPoint[0] - firstPoint[0], secondPoint[1] - firstPoint[1], secondPoint[2] - firstPoint[2]);
  _e2.set(thirdPoint[0] - firstPoint[0], thirdPoint[1] - firstPoint[1], thirdPoint[2] - firstPoint[2]);
  _e1.cross(_e2);
  const flip =
    _e1.x * (firstPoint[3] + secondPoint[3] + thirdPoint[3]) +
      _e1.y * (firstPoint[4] + secondPoint[4] + thirdPoint[4]) +
      _e1.z * (firstPoint[5] + secondPoint[5] + thirdPoint[5]) <
    0;
  for (const v of flip ? [firstPoint, thirdPoint, secondPoint] : [firstPoint, secondPoint, thirdPoint]) {
    const vertexColor = v[6] || col;
    builder.raw(v[0], v[1], v[2], v[3], v[4], v[5], vertexColor[0], vertexColor[1], vertexColor[2], bone, other, v[7] ?? weight);
  }
}
