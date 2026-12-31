/**
 * A statue: a person of `createPerson` in their clothes, or any figure of yours, a beast, a group, cast in bronze or hewn in stone, at any height, with what
 * stands beside it, on a base of its own parts with words cut into it. The years are on it: rain, green, dirt in its folds, places that hands have rubbed bright.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createStatue } from 'roamwright/rendering/people/statue.js';
 *
 * const poet = createStatue({
 *   person: { age: 70, hairStyle: 'short', wears: ['shoes', 'trousers', 'buttoned shirt', 'blazer'].map(cut => ({ cut })) },
 *   people: { kinds: todaysGarments() }, // from geometry/people/wardrobe-today.js
 *   move: ['reach', { to: [0.42, 0.9, 0.12], hand: 'right' }],
 *   beside: [{ thing: 'stonePillar', at: [0.45, 0, 0.12], high: 0.85 }], // under that hand
 *   tall: 2.6,
 *   base: { steps: { count: 2, wide: 3 }, name: { text: 'THE POET' } },
 * });
 * scene.add(poet.group);
 *
 * const carvedLion = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.2).translate(0, 1, 0)); // any shape of yours
 * const lion = createStatue({ figure: carvedLion, stuff: 'marble', tall: 1.8, base: { sides: 4, slab: null }, age: 0.9 });
 * ```
 *
 * @level whole
 * @need a statue of somebody or of a beast, in bronze, marble or stone, on its base with words
 * @module
 */
import * as THREE from 'three';
import { GeometryBuilder } from '../../geometry/builder/builder.js';
import { buildThing } from '../../geometry/props/thing-kinds.js';
import { floodShader } from '../light/flood-light.js';
import { createMonumentMaterial } from '../materials/monument-material.js';
import { statueShape } from './statue-shape.js';

const drawn = (geometry, material, parent) => {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
};

/**
 * @param {object} o
 * @param {object} [o.person] Whom it shows, in the words of `createPerson`. @param {object} [o.people] The second argument of `createPerson`: the `kinds` of garments it may wear.
 * @param {THREE.Object3D | THREE.BufferGeometry} [o.figure] Or a figure of your own, a beast, a group or a single form (`facetedCast`), its feet at nought, looking along +z; it is given the statue's stuff.
 * @param {[string, object?]} [o.move=['stand']] How the person stands, as `person.move` takes it. @param {object} [o.glasses] Glasses they wear (`createGlasses`), cast too.
 * @param {'before' | 'behind' | 'folded' | 'belt' | 'pocket'} [o.rests] How its hands rest, as `createStandingHands` knows them: clasped `before` it, on its back, its arms folded.
 * @param {'left' | 'right'} [o.lays] The hand that lies flat on what it was brought to, its palm down (with the movement `reach`, and `hands: { hold: ['slack', 'flat'] }` in the person's words).
 * @param {keyof import('../materials/monument-material.js').MONUMENT_STUFFS | object} [o.stuff='bronze'] What it is of.
 * @param {number} [o.tall=2.4] The figure from foot to crown, metres; what is `beside` grows with it.
 * @param {number} [o.age=0.5] 0 new, 1 a century of rain. @param {number} [o.colour] @param {number} [o.film] The stuff's colours, if others.
 * @param {{ at: number[], r: number }[]} [o.touched=[]] Where hands have rubbed it, in metres of the figure as it was before it was enlarged.
 * @param {object[]} [o.beside=[]] Rows of `buildGroup`: a pillar, books, an anchor; in the figure's own metres and of its stuff.
 * @param {number[]} [o.offset=[0, 0]] Metres it stands to its left and forward of the middle of its base, where what is beside it needs the room.
 * @param {object | null} [o.base] What the kind of thing `monumentBase` is told; null for none.
 * @param {keyof import('../materials/monument-material.js').MONUMENT_STUFFS} [o.baseStuff='granite'] What that is of. @param {number} [o.baseColour] Its colour, sRGB. @param {number} [o.baseAge=age] How long the rain has run down that: polished granite shows a tenth of what bronze does.
 * @param {number} [o.x=0] Where it stands. @param {number} [o.y=0] @param {number} [o.z=0] @param {number} [o.yaw=0] The way it looks, radians from +z towards +x.
 * @param {object | Promise<object>} [o.shape] Its shape where a worker has made it, or makes it (`statueJobs`, statue-shape.js): it is not made here then, which for a dressed person takes seconds.
 * @param {readonly import('../light/flood-light.js').Flood[]} [o.floods] The floodlights at its foot, in the world. @param {{ value: number }} [o.night] The night they burn in, as `createMonumentMaterial` takes it.
 * @param {number} [o.seed=1]
 * @returns {{ group: THREE.Group, stands: number, high: number, solids: { points: number[][], y0: number, y1: number }[], ready: Promise<void>, dispose: () => void }} `stands` is how high its feet are
 *   over the ground, `high` the whole of it; `solids` as `addHouses` takes them; `ready`, once the figure is on its base.
 */
export function createStatue({
  person,
  people,
  figure,
  move = ['stand'],
  offset = [0, 0],
  rests,
  glasses,
  lays,
  stuff = 'bronze',
  tall = 2.4,
  age = 0.5,
  colour,
  film,
  touched = [],
  beside = [],
  base = {},
  baseStuff = 'granite',
  baseColour,
  baseAge = age,
  x = 0,
  y = 0,
  z = 0,
  yaw = 0,
  shape,
  floods,
  night,
  seed = 1,
}) {
  const lit = floods?.length ? floodShader(floods) : null,
    group = new THREE.Group(),
    held = [], // geometries and materials that are the statue's own
    own = (word, more = {}) => {
      const material = createMonumentMaterial(word, { age, seed, ...(lit && { floods: lit, night }), ...more });
      held.push(material);
      return material;
    },
    said = Object.fromEntries(Object.entries({ colour, film }).filter(([, value]) => value !== undefined));
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  // the base, its stone, its slab and its letters each of their own stuff
  let stands = 0,
    broad = 0.6,
    deep = 0.6;
  if (base) {
    const into = { stone: new GeometryBuilder(), metal: new GeometryBuilder(), cloth: new GeometryBuilder() },
      joints = buildThing(into, 'monumentBase', base),
      stuffs = {
        stone: () => own(baseStuff, { age: baseAge, ...(baseColour !== undefined && { colour: baseColour }) }),
        metal: () => own(stuff, said),
        cloth: () => own('gilding'),
      };
    for (const [name, builder] of Object.entries(into)) {
      if (!builder.count) continue;
      held.push(builder.build());
      drawn(held.at(-1), stuffs[name](), group);
      if (name !== 'stone') continue;
      held.at(-2).computeBoundingBox();
      ({ x: broad, z: deep } = held.at(-2).boundingBox.max);
    }
    const top = joints.slab ?? joints.shaft ?? joints.foot ?? joints.steps;
    stands = top.top.at.elements[13];
  }
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)],
    [left, ahead] = offset;
  let isGone = false;
  const cast = ({ position, normal, index, high }) => {
    if (isGone) return;
    const scale = tall / high,
      geometry = new THREE.BufferGeometry(),
      inWorld = ({ at: [u, v, w], r }) => ({
        x: x + (u * scale + left) * cos + (w * scale + ahead) * sin,
        y: y + stands + v * scale,
        z: z + (w * scale + ahead) * cos - (u * scale + left) * sin,
        r: r * scale,
      });
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    held.push(geometry);
    const mesh = drawn(geometry, own(stuff, { ...said, touched: touched.map(inWorld) }), group);
    mesh.position.set(left, stands, ahead);
    mesh.scale.setScalar(scale);
  };
  const made = shape ?? statueShape({ person, people, figure, move, rests, glasses, lays, beside }),
    ready = typeof made.then === 'function' ? made.then(cast) : Promise.resolve(cast(made));
  const corner = (u, w) => [x + u * cos + w * sin, z + w * cos - u * sin];
  return {
    ...{ group, stands, high: stands + tall, ready },
    solids: [{ points: [corner(-broad, -deep), corner(-broad, deep), corner(broad, deep), corner(broad, -deep)], y0: y - 1, y1: y + stands + tall }], // prettier-ignore
    dispose() {
      isGone = true;
      group.removeFromParent();
      for (const each of held) each.dispose();
    },
  };
}
