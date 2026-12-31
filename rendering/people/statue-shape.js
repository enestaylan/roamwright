/**
 * The shape of a statue before it is cast: a person in their clothes, or any figure, at rest, with what stands beside it, as one still shape. A dressed
 * person takes seconds to make, so a page has it made on a worker.
 *
 * ```js
 * import * as THREE from 'three';
 * import { statueJobs } from 'roamwright/rendering/people/statue-shape.js';
 * import { createStatue } from 'roamwright/rendering/people/statue.js';
 *
 * // the statues of a world by names of your own; most have a `person` in place of a `figure`
 * const statues = { sage: { figure: new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.1).translate(0, 0.85, 0)), stuff: 'marble', tall: 2 } };
 * // the world's worker does it with the rest of its work: `attachWorker({ port: self, jobs: { ...worldJobs(), ...jobs } })`
 * const jobs = statueJobs(statues);
 * // and the page asks for it by `world.workers.run('statue shape', { name: 'sage' })`: the base stands at once, the figure on it as soon as it is made
 * const statue = createStatue({ ...statues.sage, shape: Promise.resolve(jobs['statue shape']({ name: 'sage' })) });
 * await statue.ready;
 * ```
 *
 * @level whole
 * @need the shape of a statue, or of any figure at rest, made on a worker as one still mesh
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { createFigureBuilder } from '../../geometry/people/figure-body.js';
import { putParts } from '../../geometry/people/person-parts.js';
import { buildGroup } from '../../geometry/props/thing-group.js';
import { createStandingHands } from '../../motion/people/standing-hands.js';
import { posedSkinGeometry } from '../bodies/posed-skin.js';
import { wearGlasses } from './glasses.js';
import { createPerson, personLook } from './person.js';

const SETTLED = 60, // seconds into a movement at which it has come to rest
  FOLDS = { for: 4, step: 0.05 }, // seconds in which two hands find each other, in the steps they take
  _p = new THREE.Vector3(),
  _n = new THREE.Vector3(),
  _turn = new THREE.Matrix3();

/**
 * All that is seen of a figure as it stands now, its bones where they are, as one shape. What one looks through, as lenses, is left out.
 *
 * @param {THREE.Object3D} figure It is read and stays as it is.
 * @returns {{ position: Float32Array, normal: Float32Array, index: Uint32Array, high: number }} In metres of its own; `high`, from nought to its crown.
 */
export function stillShape(figure) {
  figure.updateMatrixWorld(true);
  const pieces = [];
  figure.traverseVisible(each => {
    if (!each.isMesh || [each.material].flat().every(({ transparent }) => transparent)) return;
    const geometry = each.isSkinnedMesh ? posedSkinGeometry(each) : each.geometry;
    if (!geometry.attributes.normal) geometry.computeVertexNormals();
    pieces.push({ geometry, at: each.matrixWorld });
  });
  const points = pieces.reduce((sum, { geometry }) => sum + geometry.attributes.position.count, 0),
    corners = pieces.reduce((sum, { geometry }) => sum + (geometry.index?.count ?? geometry.attributes.position.count), 0),
    position = new Float32Array(points * 3),
    normal = new Float32Array(points * 3),
    index = new Uint32Array(corners);
  let point = 0,
    corner = 0,
    high = 0;
  for (const { geometry, at } of pieces) {
    const { attributes, index: own } = geometry,
      { count } = attributes.position;
    _turn.getNormalMatrix(at);
    for (let i = 0; i < count; i++) {
      _p.fromBufferAttribute(attributes.position, i).applyMatrix4(at);
      _p.toArray(position, (point + i) * 3);
      _n.fromBufferAttribute(attributes.normal, i).applyMatrix3(_turn).normalize().toArray(normal, (point + i) * 3); // prettier-ignore
      high = Math.max(high, _p.y);
    }
    const all = own?.count ?? count,
      // what stands mirrored, as a person does, has its triangles the other way round
      turned = at.determinant() < 0 ? [0, 2, 1] : [0, 1, 2];
    for (let i = 0; i < all; i++) {
      const from = i - (i % 3) + turned[i % 3];
      index[corner + i] = point + (own ? own.getX(from) : from);
    }
    point += count;
    corner += all;
  }
  return { position, normal, index, high };
}

// Turns a hand from the wrist until it lies flat, its palm down and its fingers ahead of the wearer. Worked out in the figure's own frame, which may be mirrored.
function layHand({ figure }, side) {
  const hand = figure[side === 'right' ? 'handR' : 'handL'];
  figure.root.updateMatrixWorld(true);
  const own = figure.root.matrixWorld.clone().invert(),
    fore = new THREE.Matrix4().multiplyMatrices(own, hand.parent.matrixWorld),
    at = _p.setFromMatrixPosition(new THREE.Matrix4().multiplyMatrices(own, hand.matrixWorld)),
    back = new THREE.Vector3(0.14 * Math.sign(at.x), 0.06, -1).normalize(), // from the fingers to the wrist
    inward = new THREE.Vector3(-Math.sign(at.x), 0, 0), // the thumb's side
    out = new THREE.Vector3().crossVectors(back, inward).normalize();
  inward.crossVectors(out, back);
  const wanted = new THREE.Matrix4().makeBasis(out, back, inward);
  hand.quaternion.setFromRotationMatrix(new THREE.Matrix4().extractRotation(fore).invert().multiply(wanted));
}

/**
 * The shape of a statue.
 *
 * @param {object} o As `createStatue` takes it; of it `person`, `people`, `figure`, `move`, `rests`, `glasses`, `lays` and `beside` are read.
 * @returns {{ position: Float32Array, normal: Float32Array, index: Uint32Array, high: number }} `high` is the figure's alone, without what is beside it.
 */
export function statueShape({ person, people, figure, move = ['stand'], rests, glasses, lays, beside = [] }) {
  const group = new THREE.Group(),
    plain = new THREE.MeshStandardMaterial();
  let somebody = null;
  if (figure) group.add(figure.isBufferGeometry ? new THREE.Mesh(figure, plain) : figure);
  else {
    const { seed = 1, ...said } = person ?? {},
      { kinds, kit } = people ?? {},
      // it never goes over to the plain body of somebody far off: one body is both
      near = createFigureBuilder({ ...kit, kinds, putParts }).buildBody(personLook(said, kinds), seed, 0);
    somebody = createPerson(person ?? {}, {
      ...people,
      bodies: { near, far: near },
      material: plain,
      head: () => ({ flesh: plain, hair: plain }),
    });
    somebody.move(...move);
    somebody.update(SETTLED);
    if (rests) {
      const hands = createStandingHands(somebody.figure, { seed: 0.5, rests: [rests] });
      for (let seconds = 0; seconds < FOLDS.for; seconds += FOLDS.step) hands.update(seconds);
    }
    if (lays) layHand(somebody, lays);
    somebody.figure.lo.visible = false;
    if (glasses) wearGlasses(somebody, glasses);
    group.add(somebody.group);
  }
  const { high } = stillShape(group);
  if (beside.length) {
    const things = new GeometryBuilder();
    buildGroup(things, beside);
    group.add(new THREE.Mesh(things.build(), plain));
  }
  return { ...stillShape(group), high };
}

/**
 * What a worker does for statues: the job `'statue shape'`, asked for by `{ name }`.
 *
 * @param {Object<string, object>} statues The statues of a world by names of its own, each as `createStatue` takes it.
 * @returns {Record<string, Function>} The job, for `attachWorker`.
 */
export const statueJobs = statues => ({ 'statue shape': ({ name }) => statueShape(statues[name]) });
