/** A room of one's own on the scenes page: a style no row of the engine has, from its parts (docs/make-a-thing.md). @module */
import * as THREE from 'three';
import { startRoom } from 'roamwright/geometry/rooms/room-frame.js';
import { cushion } from 'roamwright/geometry/props/furniture-parts.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { furnishRoom } from 'roamwright/geometry/rooms/room-uses.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';

const { roundTable, bench } = THINGS;
const mattress = { part: cushion, on: 'board.top', wide: null, deep: null, thick: 0.17 };
defineKind('thing', 'teaTable', { ...roundTable, title: 'Tea table', usual: { wide: 0.95, deep: 0.95, high: 0.36 } });
defineKind('thing', 'divan', { title: 'Divan', usual: { wide: 1.9, deep: 0.75, high: 0.24 }, recipe: { ...bench.recipe, mattress } });

const teaSet = ['jug', 'cup', 'loaf'].map((thing, i) => [thing, 0.45 * (i - 1), 0.3 * (i % 2)]);
const TEA_ROOM = [
  { thing: 'rug', along: [0.5, 0.6], flat: true },
  { thing: 'teaTable', along: [0.5, 0.65], bears: teaSet },
  { thing: 'divan', against: 'back', along: 0.45 },
  { thing: 'divan', against: 'left', along: 0.1 },
  { thing: 'scrollRack', against: 'right', along: 0.8 },
  { thing: 'amphora', against: 'back', along: 1 },
];

/** Builds the open tea room with its middle at (x, z) and adds it to `parent`. */
export function addTeaRoom(parent, x, z) {
  const room = startRoom('tea', { x, z }),
    lime = [0.74, 0.7, 0.62];
  room.B.stone.box(x, 0, z, 4.8, 0.12, 3.8, [0.55, 0.5, 0.43]);
  room.B.stone.box(x, 0.12, z - 1.8, 4.8, 2.3, 0.2, lime);
  for (const side of [-1, 1]) room.B.stone.box(x + side * 2.3, 0.12, z, 0.2, side < 0 ? 0.9 : 2.3, 3.4, lime);
  furnishRoom(room, TEA_ROOM, { wide: 4.4, deep: 3.4, y: 0.12, style: { wood: 0x3a241b, cloth: 0x2f5a5e, wear: 0.6 } });
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  for (const builder of Object.values(room.B)) if (builder.count) builder.mesh(material, parent, true);
}
