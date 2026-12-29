/**
 * Something for sale that turns before a camera in a studio, to be filmed for screens (`rendering/light/screen-cast.js`), and the stuff it is drawn with: it mirrors
 * the studio's great soft lamps, so glass, metal and lacquer look as they do in advertisements, and no picture of surroundings is needed.
 *
 * ```js
 * import { createScreenCast } from 'roamwright/rendering/light/screen-cast.js';
 * import { screenGood } from 'roamwright/rendering/props/screen-goods.js';
 *
 * const cast = createScreenCast({ things: [screenGood('watch'), screenGood('scent', { colour: 0xd05a7a }), screenGood('trainer', { swings: 0 })] });
 * onFrame(seconds => cast.update(renderer, seconds)); // and `screens.setCast(cast)`
 * ```
 *
 * @level whole
 * @need a watch, scent, a shoe or a burger for an advertisement on a screen
 * @module
 */
import * as THREE from 'three';
import { shopGood } from '../../geometry/props/shop-goods.js';

const HIGH = 1.32, // metres of height in the picture, for a ware of about one
  FOOT = 0.0857; // of the picture, below what stands: where `thing` has its ground

/**
 * What wares are drawn with in a studio: one for all of them.
 *
 * @returns {THREE.ShaderMaterial} It reads `color` and `shine` as `shopGood` gives them.
 */
export const studioMaterial = () =>
  new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      attribute vec3 color; attribute vec2 shine; varying vec3 vColour, vFace, vPlace; varying vec2 vShine;
      void main() {
        vColour = color; vShine = shine; vec4 place = modelMatrix * vec4(position, 1.0);
        vFace = mat3(modelMatrix) * normal; vPlace = place.xyz; gl_Position = projectionMatrix * viewMatrix * place;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColour, vFace, vPlace; varying vec2 vShine;
      // a lamp behind a sheet: how much of it is seen in a direction, soft by how rough the mirror is
      float lamp(vec3 to, vec3 from, vec2 size, float soft) {
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.001), from)), up = cross(from, side); float along = dot(to, from);
        vec2 at = abs(vec2(dot(to, side), dot(to, up)) / max(along, 0.05)) - size;
        return along <= 0.0 ? 0.0 : smoothstep(soft, -soft, at.x) * smoothstep(soft, -soft, at.y);
      }
      vec3 studio(vec3 to, float soft) {
        vec3 seen = mix(vec3(0.05, 0.05, 0.06), vec3(0.34, 0.36, 0.42), smoothstep(-0.5, 1.0, to.y));
        float dim = 1.0 / (1.0 + soft * 1.4);
        seen += vec3(2.3, 2.2, 2.05) * dim * lamp(to, normalize(vec3(-0.9, 0.45, 0.65)), vec2(0.42, 0.75), 0.03 + soft);
        seen += vec3(1.5, 1.62, 1.8) * dim * lamp(to, normalize(vec3(1.0, 0.2, 0.25)), vec2(0.16, 1.1), 0.03 + soft);
        return seen + vec3(1.1) * dim * lamp(to, normalize(vec3(0.1, 1.0, 0.1)), vec2(0.8, 0.35), 0.05 + soft);
      }
      void main() {
        vec3 n = normalize(vFace), eye = normalize(cameraPosition - vPlace); if (dot(n, eye) < 0.0) n = -n;
        float metal = vShine.x, soft = (1.0 - vShine.y) * 0.9, edge = pow(1.0 - max(dot(n, eye), 0.0), 5.0);
        float key = max(dot(n, normalize(vec3(-0.7, 0.6, 0.8))) * 0.75 + 0.25, 0.0), rim = max(dot(n, normalize(vec3(0.9, 0.3, -0.2))), 0.0);
        vec3 lit = vColour * (0.16 + 0.12 * n.y + 0.85 * key + 0.35 * rim), mirror = studio(reflect(-eye, n), soft);
        vec3 held = mix(vec3(0.04 + 0.6 * edge), mix(vColour, vec3(1.0), edge), metal) * (0.25 + 0.75 * vShine.y);
        gl_FragColor = vec4(lit * (1.0 - 0.9 * metal) + mirror * held, 1.0);
      }`,
  });

let studioStuff = null;

/**
 * @param {keyof typeof import('../../geometry/props/shop-goods.js').SHOP_GOODS} kind Which.
 * @param {object} [o]
 * @param {number} [o.colour] Its colour, and `second` the other one, as `shopGood` takes them.
 * @param {number} [o.second] See `colour`.
 * @param {number} [o.turned=-0.45] How it stands, radians from facing the camera.
 * @param {number} [o.swings=0.5] How far it swings to each side, radians; 0 for one that goes round and round.
 * @param {number} [o.high=1.32] Metres of height the picture holds: less brings it nearer.
 * @returns {import('../light/screen-cast.js').ScreenTake}
 */
export function screenGood(kind, { colour, second, turned = -0.45, swings = 0.5, high = HIGH } = {}) {
  studioStuff ??= studioMaterial();
  const object = new THREE.Mesh(shopGood(kind, { colour, second }), studioStuff);
  return {
    ...{ object, from: [0, high * 0.72, high * 4.4], at: [0, high * (0.5 - FOOT), 0], high },
    update(seconds) {
      object.rotation.y = swings ? turned + swings * Math.sin(seconds * 0.5) : turned + seconds * 0.5;
    },
  };
}
