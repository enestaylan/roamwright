/**
 * One person in one call, put together from the engine's parts: a trunk with a head, arms, hands, legs and feet on its joints, clothes on them, and
 * bones a movement turns. Every part is given back by its name with its joints, and each may be another one, one of yours among them.
 *
 * ```js
 * import { createPerson } from 'roamwright/rendering/people/person.js';
 *
 * const smith = createPerson({ skin: 0x8a5a3c, age: 55, build: 1.2, wears: [{ cut: 'tunic', colour: 0x6a4a3a }, { cut: 'hose', colour: 0x2c2a28 }] });
 * scene.add(smith.group);
 * smith.move('walk');
 * // each frame: smith.update(seconds, camera.position); told where the eye is, they go over to a plain body from afar
 * ```
 *
 * For many people that nobody looks at closely there is a crowd (rendering/people/crowd-system.js), for actors in a film a cast (motion/films/cast-manager.js); both take
 * a people by its name, as this does (`people`), and build its bodies from the same parts.
 *
 * @level whole
 * @need one person of my own making, whose head, hands or feet may be another's, and who moves
 * @module
 */
import * as THREE from 'three';
import { createFigureBuilder } from '../../geometry/people/figure-body.js';
import { lookOf, ofPeople } from '../../geometry/people/people-look.js';
import { putParts } from '../../geometry/people/person-parts.js';
import { createMovement } from '../../motion/people/movement.js';
import { hipOf } from '../../motion/people/standing-hands.js';
import { RENDER_LAYERS } from '../gpu/context.js';
import { createFigureMaker, skinOnCard } from './figure-maker.js';
import { NO_SKIN, dropNearSkins, giveNearSkins } from './figure-near-skins.js';
import { createFigureAssembler } from './figure-skeleton.js';
import { createSurfaceMaterialFactory } from '../materials/surface-material.js';

// Between which distances from the eye somebody goes over from their near body to their plain one and back (metres, of a person of common height):
// from there on a face is a few points of the picture, and nobody sees the change. The one lies farther than the other, or whoever stands on the line would flicker.
const PLAIN = [24, 27],
  _where = new THREE.Vector3();

/** The level of detail of that plain body: in the clothes of the near one, in fewer triangles, so that no hem moves at the change. */
export const FAR_LEVEL = 3;

let plain = null; // the materials of everyone who is told none, made for the first of them

/**
 * What the near heads of people are drawn with.
 * @returns {{ flesh: THREE.Material, hair: THREE.Material }} Living skin, and hair as strands.
 */
export function headMaterials() {
  const flat = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
  flat.needsUpdate = true;
  const { surfaceMaterial } = createSurfaceMaterialFactory({ shadowedTranslucency: false }),
    of = (person, side) =>
      surfaceMaterial({ kind: 'tri', skin: true, person, vc: true, tex: null, folds: [null, flat], relief: false, side });
  return { flesh: of('flesh', THREE.FrontSide), hair: of('strands', THREE.DoubleSide) };
}
const plainMaterials = () =>
  (plain ??= { body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 }), head: headMaterials() });

/**
 * A joint of a person's part, as `parts` gives it back.
 * @typedef {import('../../geometry/builder/assemble.js').Joint} Joint
 */

/**
 * @typedef {object} Person
 * @property {THREE.Group} group What to put into your scene: the person stands on its origin and faces +z.
 * @property {Object<string, Object<string, Joint | Joint[]>>} parts The parts by name (`trunk`, `head`, `leftArm`, `rightHand` …) with the joints of each.
 * @property {(name: string, how?: object) => object} move Begins a movement by its name (motion/people/movement.js) and gives it back: `travels`, how many
 *   metres a second it goes, and `seconds`, how long it takes.
 * @property {(seconds: number, eye?: THREE.Vector3) => void} update Poses them so many seconds into it. Told where the `eye` is (the camera's position in the
 *   world), it shows their plain body from 27 metres on and the near one again within 24.
 * @property {(thing: THREE.Object3D, on: string) => THREE.Object3D} hang Hangs something of yours on a joint, `'rightHand.palm'`: it goes with the part from then on.
 * @property {object} look The look they were built from.
 * @property {object} figure Its bones and meshes, for whoever poses them by hand (rendering/people/figure-skeleton.js).
 * @property {() => void} forgetPoints Has the page keep nothing of their skins once the card has them: nobody reads them then, nor the `bodies` they were made of.
 * @property {() => void} letGoBodies Leaves the bones, which go on moving, without the bodies on them, some megabytes on the card, while nobody is near.
 * @property {(bodies: { far: object, near?: object }) => void} takeBodies Gives them their bodies back, as the `bodies` of `createPerson`.
 * @property {() => void} dispose Lets its geometries go.
 */

/**
 * The look of a person told in words.
 * @param {object} words As `createPerson` takes them, without the `seed`.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {object}
 */
export function personLook(words, kinds) {
  const look = ofPeople({ person: {}, ...lookOf(words) }, kinds);
  look.parts ??= {};
  return look;
}

/**
 * What makes the figures of many people, in the same materials: for `createPerson`, and for the cast of a film.
 * @param {object} [options] `material`, `head`, `kit` and `kinds`, as `createPerson` takes them.
 * @param {(look: object, far: object) => object} [options.mount] What a rider sits on (`rigHorse`), where a look has a `horse`.
 * @param {1|3} [options.plain=1] The level of detail of the far body beside a near one: 3 wears the near one's own clothes, in fewer triangles.
 * @returns {(look: object, seed: number, isNear?: boolean, bodies?: { far?: object, near?: object }) => { figure: object, far: object, near: object | null }}
 *   The figure of a look (`personLook`), with the bodies it was put together from; without a near one where `isNear` is false.
 */
export function createPeopleMaker({ material, head, kit = {}, kinds, mount, plain: level = 1 } = {}) {
  const { buildBody } = createFigureBuilder({ ...kit, kinds, putParts }),
    { assembleFigure } = createFigureAssembler({
      material: material ?? plainMaterials().body,
      head: head ?? (() => plainMaterials().head),
      kinds,
      mount,
    }),
    { buildFigure, nearBody, farBody } = createFigureMaker({ buildBody, assembleFigure, keepsPoints: true });
  return (look, seed, isNear = true, bodies) => {
    const far = bodies?.far ?? buildBody(isNear && level === FAR_LEVEL ? { ...look, alike: true } : look, seed, isNear ? level : 1),
      near = isNear ? (bodies?.near ?? buildBody(look, seed, 0)) : null;
    return {
      ...{ figure: buildFigure(look, seed, isNear, [far, near]), far, near },
      bodiesOf: given => ({ near: given.near && nearBody(look, seed, given.near), far: farBody(given.far.parts) }),
    };
  };
}

/**
 * Makes a person.
 *
 * @param {object} [words] What they are like: `skin`, `hair` (0xrrggbb), `age` (years), `build` and `size` (times a common person's), `fem`, `seed`,
 *   and any other word of a look (geometry/people/figure-body.js): `wears`, `hairStyle`, `beard`, `item`, `cloak`. What concerns more than one part
 *   goes to all that take it, another's among them.
 * @param {string} [words.people] The people they are of: the row of `defineKind('people', …)` says the rest.
 * @param {Object<string, null | { part?: Function, on?: string }>} [words.parts] What they are made of: another `part` for the `head`, the `arms`, `hands`, `legs`
 *   or `feet` (or for one, `leftHand`), words for the engine's own, null for none, or more beside them, `on` a joint (person-parts.js).
 * @param {object} [options]
 * @param {number} [options.detail=0] 0 for one seen from near by, 1 for one of a sixth of the triangles.
 * @param {THREE.Material} [options.material] What the body is drawn with, by the colours of its points.
 * @param {() => { flesh: THREE.Material, hair: THREE.Material }} [options.head] What a near head is drawn with.
 * @param {object} [options.kit] What a world adds to its bodies (createFigureBuilder).
 * @param {{ far: object, near?: object }} [options.bodies] The bodies, where a worker has built them: `buildBody(look, seed, 1)` and `(look, seed, 0)` of the
 *   same kit, with the `look` of `lookOf` (people-look.js). A near one takes a tenth of a second or more to build.
 * @param {import('../../runtime/kinds/kinds.js').KindList} [options.kinds] The world's own list of kinds, where a page has more than one world.
 * @returns {Person}
 */
export function createPerson(words = {}, { detail = 0, material, head, kit = {}, bodies, kinds } = {}) {
  const { seed = 1, ...said } = words,
    look = personLook(said, kinds),
    { figure, far, near, bodiesOf } = createPeopleMaker({ material, head, kit, kinds, plain: FAR_LEVEL })(look, seed, !detail, bodies),
    parts = jointsBack(near ?? far),
    isNear = !!near, // (what is given back holds on to neither body: they are megabytes of arrays that the card has)
    tall = figure.group.scale.y;
  // a world's people stand on the layer that its still water leaves out; one made alone is seen by a camera that knows of no layers
  figure.group.traverse(one => one.layers.enable(RENDER_LAYERS.main));
  let movement = null;
  const move = (name, { pace = 1, ...how } = {}) => {
    // whoever is taller takes longer over a step, by the root of their height
    movement = createMovement(name, { seed: (seed * 0.618) % 1, ...how, pace: pace / Math.sqrt(tall), bones: figure, list: kinds });
    return { ...movement, travels: movement.travels * tall };
  };
  move('stand').pose(0);
  const skins = [figure.hi, ...figure.hi.children.filter(one => one.isSkinnedMesh)],
    seenOn = skins.map(skin => skin.layers.mask);
  const seenFrom = eye => {
    const { lo } = figure,
      off = figure.group.getWorldPosition(_where).distanceTo(eye) / tall,
      far = off > PLAIN[lo.visible ? 0 : 1];
    if (lo.visible === far) return;
    lo.visible = far;
    // what they wear on their head and hands hangs on the near mesh's bones: that mesh stays, and only draws nothing
    if (far) for (const skin of skins) skin.layers.disableAll();
    else skins.forEach((skin, i) => (skin.layers.mask = seenOn[i]));
  };
  return {
    group: figure.group,
    parts,
    figure,
    look,
    move,
    update(seconds, eye) {
      movement.pose(seconds);
      if (eye && isNear) seenFrom(eye);
    },
    hang(thing, on) {
      const [name, joint] = on.split('.'),
        found = [parts[name]?.[joint]].flat()[0];
      if (!found) throw new Error(`"${on}" is no joint of this person. They have ${Object.keys(parts).join(', ')}`);
      const { skeleton } = figure.hi;
      thing.applyMatrix4(new THREE.Matrix4().multiplyMatrices(skeleton.boneInverses[found.bone], found.at));
      skeleton.bones[found.bone].add(thing);
      return thing;
    },
    forgetPoints() {
      void figure.habits; // (what their hands do at rest is found from those, and where their pockets are)
      hipOf(figure);
      for (const { geometry } of [figure.lo, ...skins]) if (geometry.attributes.skinIndex) skinOnCard(geometry, { isOwn: true });
    },
    letGoBodies() {
      dropNearSkins(figure.hi);
      figure.lo.geometry.dispose();
      figure.lo.geometry = NO_SKIN;
    },
    takeBodies(given) {
      const own = bodiesOf(given);
      figure.lo.geometry = own.far;
      if (own.near) giveNearSkins(figure.hi, own.near);
    },
    dispose() {
      dropNearSkins(figure.hi);
      figure.lo.geometry.dispose();
    },
  };
}

// The joints of a body, whose frames are plain numbers once a worker has sent them.
function jointsBack({ joints }) {
  const back = joint => ({ ...joint, at: joint.at.isMatrix4 ? joint.at : new THREE.Matrix4().fromArray(joint.at.elements) }),
    parts = {};
  for (const [name, own] of Object.entries(joints)) {
    parts[name] = {};
    for (const [at, joint] of Object.entries(own))
      if (Array.isArray(joint)) parts[name][at] = joint.filter(one => one?.at).map(back);
      else if (joint?.at) parts[name][at] = back(joint);
  }
  return parts;
}
