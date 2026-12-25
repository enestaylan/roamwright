// Finds every part of a body that is inside furniture: who, in which second, which part, what it is in and how deep. It asks the
// drawn triangles, not the list of tops people keep clear of (geometry/props/furniture-tops.js), so it finds what a set never told of too.
// createWoodReader reads one frame of a running page (it runs there, put in by look-run.cjs); createWoodJudge gathers the
// frames into faults, one for each body, part and piece.
'use strict';

const WOOD = Object.freeze({
  from: 0.3, // metres over a body's own floor from which a flat face is furniture's and not a step's,
  to: 1.5, // and to which
  near: 1.3, // metres from a body within which the faces are read
  seen: 40, // metres from the eye beyond which nobody's hand is seen, nor kept clear (motion/people/figure-at-furniture.js)
  flat: 0.95, // the least a face looks up or down: a board's does, a rock's or a beast's hardly anywhere
  thick: 0.7, // the most a piece is through from its top to its foot
  anew: 4, // seconds after which the faces are read again
  cell: 0.25,
  goesOn: 0.12, // metres from a point that a board's top still goes on, to one side of it at least
  least: 0.01, // how deep is a fault,
  lasts: 0.1, // and for how many seconds
});

// The points of a body that are asked, between two joints at shares of the way, and how thick it is there (metres at 1.8 m tall).
const PARTS = [
  ['forearm', 'fore', 'hand', [0, 0.2, 0.4, 0.6, 0.8, 1], 0.03],
  ['upper arm', 'arm', 'fore', [0.4, 0.7], 0.035],
];
const HAND = [0.05, 0.1, 0.15]; // metres from the wrist to its ends
const HEAD_AT = [0.02, 0.1, 0.2]; // and from the neck's joint to the crown
const SIDES = 8; // directions in which that is asked
const ELSEWHERE = new Set('supine slump fold crawl swim fly suspended'.split(' ')); // poses whose arms are not kept clear of anything

/**
 * @param {object} app The page contract (`actorList`, `scene`, `space`, `director`, `renderer`).
 * @param {{ geometryArrays: Function, pieceArrays: Function }} lens What reads a mesh's corners (lens-sample.cjs).
 * @returns {(t: number) => Array<{ id: string, part: string, piece: string, deep: number, known: boolean, at: string }>} What is in what now.
 */
function createWoodReader(app, { geometryArrays, pieceArrays }) {
  const unread = new Set(); // the meshes nobody holds the corners of any more
  let faces = new Map(),
    readAt = -Infinity;
  const middles = new Map();
  const cellOf = (x, z) => `${Math.floor(x / WOOD.cell)},${Math.floor(z / WOOD.cell)}`;

  const people = () =>
    (app.actorList ?? Object.values(app.actors ?? {})).filter(
      a =>
        a?.active &&
        a.group?.visible &&
        a.armL &&
        a.handL &&
        (a.space ?? app.space.id) === app.space.id &&
        (!app.director?.ev || a.inScene) &&
        !a.mount &&
        !(a.dist > WOOD.seen) &&
        !ELSEWHERE.has(a.pose),
    );

  // A mesh's own name, or its material's and that of what it belongs to.
  function nameOf(object) {
    if (object.name) return object.name;
    let owner = object.parent;
    while (owner && owner !== app.scene && !owner.name) owner = owner.parent;
    return [object.material?.name, owner !== app.scene && owner?.name].filter(Boolean).join(' of ') || 'mesh';
  }

  function addFaces(read, matrix, spots, name) {
    if (!read) {
      unread.add(name);
      return;
    }
    const { positions, indices, start, count } = read,
      placed = matrix.elements,
      corners = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = start; i + 2 < start + count; i += 3) {
      let near = null;
      for (let k = 0; k < 3; k++) {
        const v = (indices ? indices[i + k] : i + k) * 3,
          x = positions[v],
          y = positions[v + 1],
          z = positions[v + 2];
        corners[k * 3] = placed[0] * x + placed[4] * y + placed[8] * z + placed[12];
        corners[k * 3 + 1] = placed[1] * x + placed[5] * y + placed[9] * z + placed[13];
        corners[k * 3 + 2] = placed[2] * x + placed[6] * y + placed[10] * z + placed[14];
      }
      const x0 = Math.min(corners[0], corners[3], corners[6]),
        x1 = Math.max(corners[0], corners[3], corners[6]),
        z0 = Math.min(corners[2], corners[5], corners[8]),
        z1 = Math.max(corners[2], corners[5], corners[8]),
        y0 = Math.min(corners[1], corners[4], corners[7]),
        y1 = Math.max(corners[1], corners[4], corners[7]);
      for (const s of spots)
        if (
          x0 < s.x + WOOD.near &&
          x1 > s.x - WOOD.near &&
          z0 < s.z + WOOD.near &&
          z1 > s.z - WOOD.near &&
          y1 > s.y &&
          y0 < s.y + WOOD.to
        ) {
          near = s;
          break;
        }
      if (!near) continue;
      const ax = corners[3] - corners[0],
        ay = corners[4] - corners[1],
        az = corners[5] - corners[2],
        bx = corners[6] - corners[0],
        by = corners[7] - corners[1],
        bz = corners[8] - corners[2],
        nx = ay * bz - az * by,
        ny = az * bx - ax * bz,
        nz = ax * by - ay * bx,
        long = Math.hypot(nx, ny, nz);
      if (!long || Math.abs(ny) / long < WOOD.flat) continue;
      const face = { p: corners.slice(), up: ny * Math.sign(matrix.determinant()) > 0, name };
      for (let cx = Math.floor(Math.max(x0, near.x - 3) / WOOD.cell); cx <= Math.floor(Math.min(x1, near.x + 3) / WOOD.cell); cx++)
        for (let cz = Math.floor(Math.max(z0, near.z - 3) / WOOD.cell); cz <= Math.floor(Math.min(z1, near.z + 3) / WOOD.cell); cz++) {
          const key = `${cx},${cz}`;
          if (!faces.has(key)) faces.set(key, []);
          faces.get(key).push(face);
        }
    }
  }

  // Where a body's arms are: over its feet, or a body's length from them as it lies.
  function spotOf({ x, y, z, chest }) {
    const e = chest?.matrixWorld?.elements;
    return e ? { x: e[12], y, z: e[14] } : { x, y, z };
  }

  function readFaces(list) {
    faces = new Map();
    const gl = app.renderer?.getContext() ?? null,
      spots = list.map(spotOf),
      bodies = new Set((app.actorList ?? []).map(a => a.group));
    const walk = object => {
      if (!object.visible || bodies.has(object)) return;
      if (object.isMesh && !object.isSkinnedMesh && object.geometry?.attributes?.position && !object.material?.transparent) {
        const { geometry } = object,
          name = nameOf(object);
        if (object.isPieceBatch) {
          const near = ({ center: c, radius: r }) => spots.some(s => Math.hypot(s.x - c.x, s.y - c.y, s.z - c.z) < r + WOOD.near + 1.8);
          for (const piece of object.pieces)
            if (piece?.shown && piece.sphere && near(piece.sphere))
              addFaces(pieceArrays(object, piece, gl), object.matrixWorld, spots, name);
          for (const child of object.children) walk(child);
          return;
        }
        if (!geometry.boundingSphere) {
          if (!geometry.attributes.position.array) return void unread.add(name); // nor where it is
          geometry.computeBoundingSphere();
        }
        const reaches = m => {
          const c = geometry.boundingSphere.center.clone().applyMatrix4(m),
            r = geometry.boundingSphere.radius * m.getMaxScaleOnAxis() + WOOD.near;
          return spots.some(s => (s.x - c.x) ** 2 + (s.y - c.y) ** 2 + (s.z - c.z) ** 2 < (r + 1.8) ** 2);
        };
        if (object.isInstancedMesh) {
          for (let i = 0; i < object.count; i++) {
            const m = object.matrixWorld.clone();
            object.getMatrixAt(i, m);
            m.premultiply(object.matrixWorld);
            if (reaches(m)) addFaces(geometryArrays(geometry, gl), m, spots, name);
          }
        } else if (reaches(object.matrixWorld)) addFaces(geometryArrays(geometry, gl), object.matrixWorld, spots, name);
      }
      for (const child of object.children) walk(child);
    };
    walk(app.scene);
  }

  // The height of a face over a point, or null beside it.
  function heightOn({ p }, x, z) {
    const d = (p[5] - p[8]) * (p[0] - p[6]) + (p[6] - p[3]) * (p[2] - p[8]);
    if (!d) return null;
    const a = ((p[5] - p[8]) * (x - p[6]) + (p[6] - p[3]) * (z - p[8])) / d,
      b = ((p[8] - p[2]) * (x - p[6]) + (p[0] - p[6]) * (z - p[8])) / d,
      c = 1 - a - b;
    return a < -1e-6 || b < -1e-6 || c < -1e-6 ? null : a * p[1] + b * p[4] + c * p[7];
  }

  // Whether what has its top over a point goes on about it: a board does, on one side at least; a cup or a jug that stands on one does not.
  function isBoard(x, z, top) {
    let sides = 0;
    for (let i = 0; i < SIDES; i++) {
      const ax = x + Math.cos((i / SIDES) * 2 * Math.PI) * WOOD.goesOn,
        az = z + Math.sin((i / SIDES) * 2 * Math.PI) * WOOD.goesOn;
      if (faces.get(cellOf(ax, az))?.some(face => Math.abs((heightOn(face, ax, az) ?? Infinity) - top) < 0.012)) sides++;
    }
    return sides >= 2;
  }

  // How deep a point of a body, `thick` about it, is in what stands there: the nearest face over it looks up, or the one under it does and is too near.
  function depthAt([x, y, z], floor, thick) {
    const list = faces.get(cellOf(x, z));
    if (!list) return null;
    let over = null,
      under = null,
      overY = Infinity,
      underY = -Infinity;
    for (const face of list) {
      const h = heightOn(face, x, z);
      if (h === null) continue;
      if (h >= y && h < overY) ((overY = h), (over = face));
      else if (h < y && h > underY) ((underY = h), (under = face));
    }
    const found = (face, top, deep) =>
      top > floor + WOOD.from && top < floor + WOOD.to && isBoard(x, z, top) ? { deep, top, name: face.name } : null;
    if (over?.up && overY - Math.max(underY, floor) < WOOD.thick && !(under?.up && underY > floor + 0.05))
      return found(over, overY, Math.min(overY - y, y - Math.max(underY, floor)) + thick);
    if (under?.up && y - underY < thick) return found(under, underY, thick - (y - underY));
    return null;
  }

  const placeOf = bone => [bone.matrixWorld.elements[12], bone.matrixWorld.elements[13], bone.matrixWorld.elements[14]],
    between = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];

  // Whether the place's own list of tops has one where a point is.
  function told([x, , z], top) {
    return (app.space.tops ?? []).some(it => {
      const dx = x - it.x,
        dz = z - it.z;
      return (
        Math.abs(dx * it.c - dz * it.s) < it.hx + 0.1 && Math.abs(dx * it.s + dz * it.c) < it.hz + 0.1 && Math.abs(it.top - top) < 0.12
      );
    });
  }

  // Where a point is in its place, as whoever builds there counts it: from the place's own origin.
  function placeIn([x, , z]) {
    const { origin = null, id } = app.space;
    return `${id} ${(x - (origin?.x ?? 0)).toFixed(1)}, ${(z - (origin?.z ?? 0)).toFixed(1)}`;
  }

  function read(t) {
    const list = people(),
      out = [];
    let anew = t - readAt > WOOD.anew || t < readAt;
    for (const a of list) {
      const was = middles.get(a.id),
        { x, z } = spotOf(a);
      if (!was || Math.hypot(x - was.x, z - was.z) > 0.8) anew = true;
    }
    if (anew) {
      readAt = t;
      middles.clear();
      for (const a of list) middles.set(a.id, spotOf(a));
      readFaces(list);
    }
    for (const a of list) {
      const size = a.group.scale.y,
        floor = a.y,
        worst = new Map();
      a.group.updateWorldMatrix(true, true);
      const ask = (part, at, thick) => {
        const hit = depthAt(at, floor, thick * size);
        if (!hit || hit.deep < WOOD.least || hit.deep <= (worst.get(part)?.deep ?? 0)) return;
        worst.set(part, { ...hit, at });
      };
      for (const side of ['L', 'R']) {
        const hand = a[`hand${side}`];
        if (!hand) continue;
        for (const [part, one, two, shares, thick] of PARTS) {
          const from = placeOf(a[one + side]),
            to = placeOf(a[two + side]);
          for (const k of shares) ask(part, between(from, to, k), thick);
        }
        const e = hand.matrixWorld.elements,
          wrist = placeOf(hand);
        for (const k of HAND) ask('hand', [wrist[0] - e[4] * k, wrist[1] - e[5] * k, wrist[2] - e[6] * k], k > 0.12 ? 0.004 : 0.012);
      }
      if (a.head) {
        const up = a.head.matrixWorld.elements,
          neck = placeOf(a.head);
        for (const k of HEAD_AT) ask('head', [neck[0] + up[4] * k, neck[1] + up[5] * k, neck[2] + up[6] * k], 0);
      }
      if (a.pelvis && a.chest) {
        const hips = placeOf(a.pelvis),
          neck = placeOf(a.armL).map((v, i) => (v + placeOf(a.armR)[i]) / 2),
          e = a.chest.matrixWorld.elements,
          ahead = 0.09 * size,
          long = Math.hypot(e[8], e[9], e[10]) || 1;
        for (const k of [0.35, 0.6, 0.85]) {
          const p = between(hips, neck, k);
          ask('trunk', p, 0);
          ask('trunk', [p[0] + (e[8] / long) * ahead, p[1], p[2] + (e[10] / long) * ahead], 0);
        }
      }
      for (const [part, { deep, top, name, at }] of worst)
        out.push({ id: a.id, part, piece: `${name} ${(top - floor).toFixed(2)} m high`, deep, known: told(at, top), at: placeIn(at) });
    }
    return out;
  }
  read.unread = unread;
  return read;
}

/** Gathers what the reader finds into faults: from when, for how long, and how deep at the most. */
function createWoodJudge(read) {
  const found = new Map();
  let seconds = 0;
  return {
    frame({ t, dt }) {
      seconds += dt;
      for (const { id, part, piece, deep, known, at } of read(t)) {
        const key = `${id}|${part}|${piece}`,
          it = found.get(key) ?? { id, part, piece, known, from: t, worst: t, deep: 0, lasts: 0 };
        it.lasts += dt;
        if (deep > it.deep) ((it.deep = deep), (it.worst = t), (it.at = at));
        found.set(key, it);
      }
    },
    // A mesh beside somebody whose corners could not be read is told of too: nothing found in it proves nothing.
    faults: () => [
      ...[...(read.unread ?? [])].map(name => ({ kind: 'BLIND', body: '-', t: 0, measure: `the corners of ${name} could not be read` })),
      ...[...found.values()]
        .filter(it => it.lasts >= WOOD.lasts)
        .sort((a, b) => b.deep - a.deep)
        .map(({ id, part, piece, known, at, from, worst, deep, lasts }) => ({
          kind: 'WOOD',
          body: id,
          t: worst,
          measure: `${part} ${(deep * 100).toFixed(1)} cm in ${piece} for ${lasts.toFixed(1)} s from ${from.toFixed(1)} s${known ? '' : `, a top nobody told of at ${at}`}`,
        })),
    ],
    seen: () => ({ bodies: [], seconds }),
  };
}

module.exports = { WOOD, createWoodJudge, createWoodReader };
