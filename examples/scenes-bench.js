/**
 * A carver's two benches, for the scenes page: hands and an arm made by themselves on one, heads and feet on the other, and beside them the
 * carver and his customer, whose hair and necks are seen from close by.
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from 'roamwright';
import { assemble } from 'roamwright/geometry/builder/assemble.js';
import { arm } from 'roamwright/geometry/people/arm-part.js';
import { foot } from 'roamwright/geometry/people/foot-part.js';
import { hand } from 'roamwright/geometry/people/hand-part.js';
import { leg } from 'roamwright/geometry/people/leg-part.js';
import { head } from 'roamwright/geometry/people/head-part.js';
import { buildTool } from 'roamwright/geometry/props/build-tool.js';

const BENCH = { x: 5.6, z: 7.2, high: 0.78, wide: 2.1, deep: 0.6 }, // metres
  WOOD = [0.27, 0.17, 0.1],
  // one hand in five skins, and what else is said of each
  HANDS = [
    { skin: 0xe2b596, grip: 'open' },
    { skin: 0x8a5a3c, grip: 'spread', side: 'left' },
    { skin: 0x4a2d1f, grip: 'point', rings: [null, null, 0xc9a13b] },
    { skin: 0x3f6fae, grip: 'flat', fingers: 5 },
    { skin: 0x6f9a62, grip: 'slack', age: 70, scars: 3 },
  ],
  HEADS_AT = BENCH.x + 2.3,
  // one kind of head as four people, and a foot in two skins
  HEADS = [
    { skin: 0xe2b596, fem: true, cut: 'plait', hairColour: 0xb08a4a, seed: 3 },
    { skin: 0x4a2d1f, age: 68, cut: 'cropped', beardCut: 'full', grey: 0.7, seed: 12 },
    { skin: 0x3f6fae, cut: 'long', hairColour: 0xe8e4da, earPoint: 1, eyes: { iris: 0xc9a13b, pupil: 'slit' }, seed: 5 },
    { skin: 0xb98463, age: 6, cut: 'curly', hairColour: 0x3a2616, seed: 9 },
  ],
  FEET = [{ skin: 0x8a5a3c }, { skin: 0x3f6fae, side: 'left', toes: 4 }];

// Standing up from the bench, its palm to whoever stands before it.
const upright = (x, y, z, turn = 0) =>
  new THREE.Matrix4()
    .makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationY(turn))
    .multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2));

// A bench with its middle at x; gives back how high its top is.
function bench(into, x, floor) {
  const top = floor + BENCH.high;
  into.box(x, top - 0.06, BENCH.z, BENCH.wide, 0.06, BENCH.deep, WOOD);
  for (const [across, along] of [-1, 1].flatMap(side => [-1, 1].map(end => [side, end])))
    into.box(x + across * (BENCH.wide / 2 - 0.1), floor, BENCH.z + along * (BENCH.deep / 2 - 0.08), 0.08, BENCH.high, 0.08, WOOD);
  return top;
}

function headsAndFeet(into, floor) {
  const top = bench(into, HEADS_AT, floor),
    at = (x, y, turn) => new THREE.Matrix4().makeTranslation(x, y, BENCH.z).multiply(new THREE.Matrix4().makeRotationY(turn));
  HEADS.forEach((own, i) => head(into, { at: at(HEADS_AT - 0.85 + i * 0.32, top + 0.012, 0.25 - i * 0.15), ...own }));
  // a foot hangs from its ankle: as high over the bench as its sole is under that
  const { sole } = foot(new GeometryBuilder()),
    high = -sole.at.elements[13];
  // a whole leg with its foot, hung from a stand by its hip and bent at the knee
  const x = HEADS_AT + 0.95,
    hip = top + 1.02;
  into.box(x, top, BENCH.z - 0.24, 0.16, 0.035, 0.14, WOOD);
  into.box(x, top, BENCH.z - 0.24, 0.04, hip - top, 0.04, WOOD);
  into.box(x, hip, BENCH.z - 0.12, 0.04, 0.04, 0.28, WOOD);
  assemble(
    into,
    { leg: { part: leg, bend: 0.45 }, foot: { part: foot, on: 'leg.ankle' } },
    { at: at(x, hip, 0.9).multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.2)), skin: 0x9c5b48 },
  );
  FEET.forEach((own, i) => foot(into, { at: at(HEADS_AT + 0.48 + i * 0.24, top + high, -0.35), ...own }));
}

function handsAndArm(into, floor) {
  const top = bench(into, BENCH.x, floor);
  HANDS.forEach((own, i) => {
    const x = BENCH.x - 0.82 + i * 0.25;
    into.box(x, top, BENCH.z, 0.11, 0.035, 0.11, WOOD);
    into.box(x, top + 0.035, BENCH.z, 0.022, 0.06, 0.016, WOOD);
    hand(into, { at: upright(x, top + 0.095, BENCH.z), ...own });
  });
  // a whole arm, hung from a stand by its shoulder and bent, with a hammer in its hand
  const x = BENCH.x + 0.62,
    shoulder = top + 0.52,
    back = BENCH.z - 0.2;
  into.box(x, top, back, 0.16, 0.035, 0.16, WOOD);
  into.box(x, top, back, 0.04, shoulder - 0.02 - top, 0.04, WOOD);
  into.box(x, shoulder - 0.06, back + 0.08, 0.04, 0.04, 0.2, WOOD);
  const hung = new THREE.Matrix4().makeRotationX(Math.PI),
    { hand: closed } = assemble(
      into,
      { arm: { part: arm, bend: 1.25 }, hand: { part: hand, on: 'arm.wrist', grip: 0.0145 } },
      { at: upright(x, shoulder, BENCH.z, 0.93).multiply(hung), side: 'left', skin: 0x9c5b48, build: 1.15 },
    );
  buildTool(into, 'hammer', { at: closed.held.at });
}

/**
 * Sets the benches in the courtyard, and two people at them.
 * @param {object} options
 * @param {THREE.Object3D} options.parent What it stands in.
 * @param {THREE.Material} options.material What it is drawn with, by the colours of its points.
 * @param {Function} options.spawnActor Makes one of the page's people: `(id, look, x, z, yaw)`, metres and radians.
 * @param {object[]} options.actorList The page's people, to whom these two are added.
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 */
export function addBench({ parent, material, spawnActor, actorList, groundAt }) {
  const into = new GeometryBuilder();
  handsAndArm(into, groundAt(BENCH.x, BENCH.z));
  headsAndFeet(into, groundAt(HEADS_AT, BENCH.z));
  into.mesh(material, parent, true);
  const carver = { person: {}, age: 0.65, garb: 'tunic', c1: 0x6d5a41, hairStyle: 'cropped', hair: 0x4a3a2c, grey: 0.6, beard: 'short' },
    customer = {
      person: {},
      age: 0.15,
      fem: 1,
      garb: 'gown',
      c1: 0x59676f,
      hairStyle: 'bun',
      hair: 0x5a2f1a,
      proportions: { neckLong: 1.15 },
    };
  actorList.push(
    Object.assign(spawnActor('carver', carver, BENCH.x - 0.35, BENCH.z - 0.72, 0.15), {
      lookAt: { x: BENCH.x + 1, y: 1.35, z: BENCH.z + 0.6 },
    }),
    Object.assign(spawnActor('customer', customer, BENCH.x + 0.5, BENCH.z - 0.85, -0.9), {
      lookAt: { x: BENCH.x + 0.4, y: 1.5, z: BENCH.z + 3 },
    }),
  );
}
