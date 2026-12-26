/**
 * A tailor's stands, for the scenes page: clothes with nobody in them, a belt with what hangs on it, and a giant put together in one recipe of
 * clothes, a head and hands.
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { pouch, satchel } from 'roamwright/geometry/people/bag-parts.js';
import { belt } from 'roamwright/geometry/people/belt-part.js';
import { face } from 'roamwright/geometry/people/face-part.js';
import { clothes, garment } from 'roamwright/geometry/people/garment-part.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { HEAD_PARTS } from 'roamwright/geometry/people/head-part.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const STANDS = { x: -6.7, z: 7.2, apart: 0.95, off: 0.12 }, // metres: the first, how far the next, and how high over the ground clothes hang
  WOOD = [0.27, 0.17, 0.1],
  TURN = 0.12; // how far each is turned more than the one before it, radians

const at = (i, y) =>
  new THREE.Matrix4()
    .makeTranslation(STANDS.x + i * STANDS.apart, y, STANDS.z)
    .multiply(new THREE.Matrix4().makeRotationY(0.25 - i * TURN));

// A post on a cross of two feet, up into the neck of what hangs on it.
function stand(into, i, floor, high = 1.44) {
  into.M = at(i, floor);
  into.box(0, 0, 0, 0.5, 0.04, 0.07, WOOD);
  into.box(0, 0, 0, 0.07, 0.04, 0.5, WOOD);
  into.box(0, 0.04, -0.02, 0.04, high, 0.04, WOOD);
  into.box(0, high + 0.04, -0.02, 0.24, 0.035, 0.035, WOOD);
  into.M = null;
}

// What stands on each, from the left.
const DRESSED = [
  (into, frame) => garment(into, { at: frame, cut: 'coat', colour: 0x2f4f7f, buttons: 0xc9a13b, hem: 0.34 }),
  (into, frame) => garment(into, { at: frame, cut: 'robe', colour: 0x6b2f3a, fem: true, sleeve: 0.5, cuffs: false, arms: 1.6, hem: 0.12 }),
  (into, frame) => {
    const { clothes: worn, belt: girt } = assemble(
      into,
      {
        clothes: {
          part: clothes,
          wears: [
            { cut: 'tunic', colour: 0x59676f, hem: 0.5 },
            { cut: 'jack', colour: 0x5a4030, studs: 0x9a8f78 },
          ],
        },
        belt: { part: belt, on: 'clothes.waist', hooks: [-0.7], charms: true },
        pouch: { part: pouch, on: 'belt.hooks', colour: 0x7a4a2a },
        satchel: { part: satchel, on: 'belt.right', clear: 0.05 },
      },
      { at: frame },
    );
    buildTool(into, 'hammer', { at: girt.leftHung.at });
    return worn;
  },
  (into, frame) => garment(into, { at: frame, cut: 'cloak', colour: 0x2f4a36, clasp: 0xc9a13b }),
  // a wooden giant of blue skin with all his clothes on
  (into, frame) =>
    assemble(
      into,
      {
        clothes: {
          part: clothes,
          belly: 0.08,
          wears: [
            { cut: 'hose', colour: 0x3a342c },
            { cut: 'boots', colour: 0x33261a },
            { cut: 'tunic', colour: 0x9a7a3a, ragged: 0.6 },
            { cut: 'belt', colour: 0x33261a },
          ],
        },
        ...HEAD_PARTS,
        face: { part: face, on: 'clothes.neck' },
        right: { part: hand, on: 'clothes.rightWrist', side: 'right', grip: 'open' },
        left: { part: hand, on: 'clothes.leftWrist', side: 'left', grip: 'spread' },
      },
      { at: frame, size: 1.3, skin: 0x3f6fae },
    ),
];

/**
 * Sets the stands out in the sun of the courtyard, to the left of the fight.
 * @param {object} options
 * @param {THREE.Object3D} options.parent What they stand in.
 * @param {THREE.Material} options.material What they are drawn with, by the colours of their points.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 */
export function addTailor({ parent, material, groundAt }) {
  const into = new GeometryBuilder();
  DRESSED.forEach((dress, i) => {
    const floor = groundAt(STANDS.x + i * STANDS.apart, STANDS.z),
      booted = i === DRESSED.length - 1; // the giant stands on his own feet
    if (!booted) stand(into, i, floor);
    dress(into, at(i, floor + (booted ? 0 : STANDS.off)));
  });
  into.mesh(material, parent, true);
}
