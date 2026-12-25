import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { SHIP_PRESETS, createShipKit } from '../index.js';

const REACH = 0.3, // metres: how near a rope's end lies to what it is made fast to
  LONG = 1; // the ropes looked at: gaskets, coils and hoops are shorter

// The pieces of a builder's triangles that hang together by their corners, each a list of its triangles' first vertices.
function pieces(position) {
  const owner = new Map(),
    parent = [],
    root = i => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]];
      return i;
    };
  for (let face = 0; face < position.length / 9; face++) {
    parent.push(face);
    for (let corner = 0; corner < 3; corner++) {
      const at = face * 9 + corner * 3,
        key = [0, 1, 2].map(axis => Math.round(position[at + axis] * 5000)).join();
      if (owner.has(key)) parent[root(face)] = root(owner.get(key));
      else owner.set(key, face);
    }
  }
  const lists = new Map();
  for (let face = 0; face < parent.length; face++) {
    const at = root(face);
    if (!lists.has(at)) lists.set(at, []);
    lists.get(at).push(face);
  }
  return [...lists.values()];
}

test('every rope of the rig is made fast at both its ends', () => {
  const kit = createShipKit(),
    corner = new THREE.Vector3(),
    nearest = new THREE.Vector3();
  for (const name of ['cog', 'threeMaster', 'rowingBoat']) {
    // without what hangs free: an anchor's stock, a lantern, a flag
    const spec = SHIP_PRESETS[name],
      gear = (spec.gear ?? []).filter(kind => !['anchors', 'lanterns', 'colours'].includes(kind)),
      parts = kit.shipParts({ ...spec, gear }),
      faces = [],
      ropes = [];
    for (const kind of ['wood', 'rope', 'set', 'furl']) {
      const position = parts[kind]?.position;
      if (!position) continue;
      for (const list of pieces(position)) {
        const id = faces.length ? faces[faces.length - 1].piece + 1 : 0,
          box = new THREE.Box3();
        for (const face of list) {
          const at = [0, 1, 2].map(k => new THREE.Vector3().fromArray(position, face * 9 + k * 3));
          for (const p of at) box.expandByPoint(p);
          faces.push({ piece: id, triangle: new THREE.Triangle(...at), sphere: new THREE.Sphere().setFromPoints(at) });
        }
        const size = box.getSize(new THREE.Vector3());
        if (kind === 'rope' && size.length() > LONG && list.length < 80) ropes.push({ id, position, list });
      }
    }
    assert.ok(ropes.length > 1, name + ': she has a rig');
    for (const { id, position, list } of ropes) {
      // its two ends: the vertices farthest apart, found from any one of them
      const farthest = from => {
        let best = null,
          most = -1;
        for (const face of list)
          for (let k = 0; k < 3; k++) {
            corner.fromArray(position, face * 9 + k * 3);
            const away = corner.distanceToSquared(from);
            if (away > most) [most, best] = [away, corner.clone()];
          }
        return best;
      };
      const one = farthest(new THREE.Vector3().fromArray(position, list[0] * 9)),
        other = farthest(one);
      for (const end of [one, other]) {
        const held = faces.some(({ piece, triangle, sphere }) => {
          if (piece === id || sphere.center.distanceTo(end) > sphere.radius + REACH) return false;
          return triangle.closestPointToPoint(end, nearest).distanceTo(end) < REACH;
        });
        assert.ok(
          held,
          `${name}: a rope ends in the air at ${end.toArray().map(v => v.toFixed(2))} (its other end ${(end === one ? other : one).toArray().map(v => v.toFixed(2))})`,
        );
      }
    }
  }
});
