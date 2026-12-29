/**
 * A round shield strapped on a figure's left hand (createShields): a board dished outward, faced with painted hide, an iron
 * rim and a domed iron boss over the fist that holds its grip. It hangs at the side, face out, and comes up before the body as
 * its bearer fights (whoever poses the arm turns it; motion/fights/shield-hold.js turns the board in the hand).
 *
 * ```js
 * const { strapShield } = createShields({ material, radius: 0.36 });
 * strapShield({ def: { look: { shield: 0x2040c0 } }, handL: actor.handL }); // the look's colour is its paint
 * ```
 *
 * @level part
 * @need a painted round shield on a warrior's arm
 * @module
 */
import * as THREE from 'three';
import { C } from '../../geometry/builder/primitives.js';
import { GB } from '../../geometry/builder/builder.js';

const DISH = 0.05, // how far its middle stands out before its edge
  BOARD = 0.016, // the board's thickness
  RIM = 0.012, // the iron rim's thickness
  BOSS = 0.075, // the boss's radius
  SIDES = 28, // round the shield: smooth from a scene's close shot
  IRON = 0x4c4a46,
  BACK = 0x5a4632; // the bare wood of its back
// A ring of the dish: [radius, height] on the front, from the middle out, of a shield of that radius.
function dishAt(radius, r) {
  const u = r / radius;
  return DISH * (1 - u * u);
}
// The shield's geometry, its face towards +y, its middle at the origin. `made`: one geometry for each paint, shared by every bearer.
function shieldGeometry(made, radius, paint) {
  if (made.has(paint)) return made.get(paint);
  const builder = new GB(),
    face = [],
    back = [];
  // a lathe's faces look to the left of its profile's way: the face is drawn from the edge in, the back from the middle out
  for (let i = 0; i <= 4; i++) {
    const r = BOSS * 0.9 + (radius - BOSS * 0.9) * (i / 4);
    face.unshift(new THREE.Vector2(r, dishAt(radius, r)));
    back.push(new THREE.Vector2(r, dishAt(radius, r) - BOARD));
  }
  const lathe = pts => new THREE.LatheGeometry(pts, SIDES),
    upright = new THREE.Matrix4();
  builder.add(lathe(face), C(paint), upright);
  builder.add(lathe(back), C(BACK), upright);
  // the rim: an iron band clasped over the edge, front and back
  builder.add(
    lathe([
      new THREE.Vector2(radius - 0.02, dishAt(radius, radius - 0.02) - BOARD - RIM * 0.5),
      new THREE.Vector2(radius + RIM * 0.6, -BOARD - RIM * 0.4),
      new THREE.Vector2(radius + RIM * 0.6, RIM * 0.4),
      new THREE.Vector2(radius - 0.02, dishAt(radius, radius - 0.02) + RIM * 0.5),
    ]),
    C(IRON),
    upright,
  );
  // the boss: a dome on a flange, over the hole the fist fills
  const boss = [new THREE.Vector2(BOSS * 1.02, DISH - 0.004), new THREE.Vector2(BOSS, DISH + 0.004)];
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    boss.push(new THREE.Vector2(BOSS * 0.72 * Math.cos(a), DISH + 0.012 + BOSS * 0.7 * Math.sin(a)));
  }
  builder.add(lathe(boss), C(IRON), upright);
  const geo = builder.build();
  builder.release();
  made.set(paint, geo);
  return geo;
}
/**
 * Round shields of one size, drawn in one material.
 * @param {object} options
 * @param {THREE.Material|function(): THREE.Material} options.material - What the shields are drawn in (vertex colours), or
 *   what gives it when the first is strapped on (for a page whose materials are made after its modules load).
 * @param {number} [options.radius=0.36] - Metres: about as wide as the shoulders.
 * @returns {{strapShield: function(object): void}} strapShield(actor): straps a shield on the left hand
 *   (`handL`) of an actor whose look carries one (`def.look.shield`: the colour its face is painted), once its figure is
 *   built, and keeps it as `actor.shield`.
 */
function createShields({ material, radius = 0.36 }) {
  const made = new Map();
  return {
    strapShield(a) {
      const paint = a.def.look.shield;
      if (!paint || !a.handL) return;
      const mesh = new THREE.Mesh(shieldGeometry(made, radius, paint), typeof material === 'function' ? material() : material);
      mesh.castShadow = mesh.receiveShadow = true;
      a.handL.add(mesh);
      a.shield = mesh;
    },
  };
}

export { createShields };
