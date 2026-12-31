/**
 * People's figures from whatever builds their bodies and whatever puts them on bones: a body for near by and one for far off on one skeleton, made here or by a
 * worker beforehand, and the near one later where it was left out.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { createFigureMaker } from 'roamwright/rendering/people/figure-maker.js';
 * import { createFigureAssembler } from 'roamwright/rendering/people/figure-skeleton.js';
 *
 * const cloth = new THREE.MeshStandardMaterial({ vertexColors: true });
 * const { buildFigure, nearBody } = createFigureMaker({ ...createFigureBuilder(), ...createFigureAssembler({ material: cloth }) });
 * const ferryman = buildFigure({ garb: 'tunic', c1: 0x4a5a66 }, 5, false); // for now only the body seen from afar
 * scene.add(ferryman.group);
 * nearBody({ garb: 'tunic', c1: 0x4a5a66 }, 5).attributes.position.count > ferryman.lo.geometry.attributes.position.count; // true
 * ```
 *
 * A cast (motion/films/cast-manager.js) and a crowd (crowd-system.js) take `buildFigure` as it is. For one person in one call there is `createPerson` (person.js).
 *
 * @level whole
 * @need figures of my world's people for a cast or a crowd, from my own builder of bodies
 * @module
 */
import { attributeStore, geometryOf, releaseArray } from '../../geometry/meshes/geometry-view.js';
import { nearGeometry } from './figure-near-skins.js';

const FAR = 1, // the levels of detail a builder of bodies knows them by
  NEAR = 0,
  // A person is bounded about their bones (figure-skeleton.js), not from the points of their skin: once those are on the card none need stay here.
  SKIN = ['position', 'skinIndex', 'skinWeight'];

/**
 * Has the page forget a skin's points once they are on the card, for a mesh that is bounded about its bones.
 * @param {THREE.BufferGeometry} geometry As `geometryOf` makes it, not yet drawn.
 * @param {object} [o]
 * @param {boolean} [o.isOwn=false] Whether nobody else holds any of its arrays: their memory is then given back at once.
 * @returns {THREE.BufferGeometry} The same.
 */
export function skinOnCard(geometry, { isOwn = false } = {}) {
  for (const name of SKIN) geometry.attributes[name]?.onUpload(releaseArray);
  if (geometry.index) geometry.index.keeps = false;
  if (isOwn) for (const each of [geometry.index, ...Object.values(geometry.attributes)]) if (each) attributeStore(each).store.isOwn = true;
  return geometry;
}

/**
 * Makes the two.
 *
 * @param {object} options
 * @param {(look: object, seed: number, lod: number) => object} options.buildBody Builds a body's arrays (`createFigureBuilder`).
 * @param {Function} options.assembleFigure Puts bodies on their skeleton (`createFigureAssembler`).
 * @param {string} [options.kind='human'] What kind of figure it is told they are.
 * @param {boolean} [options.keepsPoints=false] Whether the points of the skins and the triangles between them stay on the page after they are on the card, for a world that reads them there.
 * @returns {{
 *   buildFigure: (look: object, seed?: number, near?: boolean, bodies?: Array<object | undefined> | null) => object,
 *   nearBody: (look: object, seed: number, built?: object) => import('three').BufferGeometry,
 *   farBody: (parts: object) => import('three').BufferGeometry,
 * }} `buildFigure` makes a figure: `near` false leaves the near body for later, and `bodies` are those a worker has made already, the far one first; what is not among
 *   them is built here. `nearBody` gives the near body's geometry for a figure that was made without it, from what a worker `built` or built here; `farBody` the far one's, of a builder's `parts`.
 */
export function createFigureMaker({ buildBody, assembleFigure, kind = 'human', keepsPoints = false }) {
  function skin(parts) {
    const geometry = geometryOf(parts);
    if (!keepsPoints) skinOnCard(geometry);
    else if (geometry.index) geometry.index.keeps = true; // points say nothing of a surface without the triangles between them
    return geometry;
  }
  const nearBody = (look, seed, built = buildBody(look, seed, NEAR)) => nearGeometry(built, skin);
  function buildFigure(look, seed = 7, near = true, bodies = null) {
    const far = bodies?.[0] ?? buildBody(look, seed, FAR),
      close = bodies?.[1] ?? (near ? buildBody(look, seed, NEAR) : null);
    // a figure keeps what its bodies say of themselves, and not their arrays: those are the geometries' own, which let go of them once the card has them
    const told = (body, geo) => ({ ...body, parts: null, head: null, geo });
    return assembleFigure(look, kind, told(far, skin(far.parts)), close && told(close, nearBody(look, seed, close)), seed);
  }
  return { buildFigure, nearBody, farBody: parts => skin(parts) };
}
