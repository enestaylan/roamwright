/**
 * Lamps mirrored in a polished floor. Nothing is drawn twice for it: each lamp has one flat piece that is laid where the look to it meets the floor, as large as the lamp is seen there and as soft as
 * the floor is smooth, drawn out towards whoever looks, the brighter the flatter they look along the floor. What stands on the floor hides it.
 *
 * ```js
 * const lamp = { x: 2, z: 3, up: 3.2, long: 0.2, wide: 0.2, isRound: true, y: 0, sheen: 0.011, room: [0, 0, 6, 8] },
 *   material = gleamMaterial({ light: new THREE.Color(1, 0.9, 0.76) }),
 *   mesh = gleamMesh(floorGleams([lamp]), material); // null where no floor is polished
 * ```
 *
 * @level matter
 * @need a marble floor that mirrors the lamps over it at next to no cost
 * @module
 */
import * as THREE from 'three';

const BRIGHT = 60, // times the light a room's lamps give a table: how bright their glass is
  LIFT = 0.004; // metres over the floor

const VERTEX = /* glsl */ `
attribute vec4 lamp, size, room;
varying vec3 vOn;
flat varying vec3 vEye;
flat varying vec4 vLamp, vSize;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec3 eye = ( inverse( modelMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
  float over = eye.y - lamp.y;
  vec2 to = lamp.xz - eye.xz;
  float k = over / ( over + lamp.w ), straight = length( vec3( to.x, over + lamp.w, to.y ) ), rise = max( ( over + lamp.w ) / straight, 0.08 );
  vec2 along = length( to ) > 1e-3 ? normalize( to ) : vec2( 1.0, 0.0 );
  float aside = straight * size.z, drawn = aside / rise;
  vec2 soft = sqrt( along * along * drawn * drawn + along.yx * along.yx * aside * aside );
  vec2 seen = lamp.xz + position.xz * ( size.xy + soft * 2.6 );
  vec2 on = clamp( eye.xz + ( seen - eye.xz ) * k, room.xy, room.zw );
  vOn = vec3( on.x, lamp.y + ${LIFT.toFixed(4)}, on.y );
  vEye = eye; vLamp = lamp; vSize = size;
  gl_Position = over > 0.05 ? projectionMatrix * viewMatrix * modelMatrix * vec4( vOn, 1.0 ) : vec4( 2.0, 2.0, 2.0, 1.0 );
  #include <logdepthbuf_vertex>
}`;

const FRAGMENT = /* glsl */ `
uniform vec3 uLight;
varying vec3 vOn;
flat varying vec3 vEye;
flat varying vec4 vLamp, vSize;
#include <common>
#include <logdepthbuf_pars_fragment>
// how much of a lamp's breadth is seen through a blur as wide as soft
float within_( float at, float half_, float soft ) { return 0.5 * ( tanh( 0.85 * ( at + half_ ) / soft ) - tanh( 0.85 * ( at - half_ ) / soft ) ); }
void main() {
  #include <logdepthbuf_fragment>
  vec3 look = vOn - vEye;
  float over = max( -look.y, 0.01 ), way = length( look ), rise = over / way, far = way * ( 1.0 + vLamp.w / over );
  vec2 at = vOn.xz + look.xz * vLamp.w / over - vLamp.xz;
  vec2 along = length( look.xz ) > 1e-3 ? normalize( look.xz ) : vec2( 1.0, 0.0 );
  float aside = far * vSize.z, drawn = aside / max( rise, 0.08 );
  vec2 soft = max( sqrt( along * along * drawn * drawn + along.yx * along.yx * aside * aside ), 1e-3 );
  float share = within_( at.x, vSize.x, soft.x ) * within_( at.y, vSize.y, soft.y );
  float mirrored = 0.045 + 0.955 * pow( 1.0 - rise, 5.0 );
  gl_FragColor = vec4( uLight * ${BRIGHT.toFixed(1)} * share * mirrored, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * The material, one for all rooms of a page.
 *
 * @param {object} o
 * @param {THREE.Color} o.light How bright and of what colour the lamps are now, linear; it is read each frame.
 * @returns {THREE.ShaderMaterial}
 */
export function gleamMaterial({ light }) {
  const material = new THREE.ShaderMaterial({
    ...{ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { uLight: { value: light } } },
    ...{ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide },
    ...{ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 },
  });
  material.name = 'lamps in a polished floor';
  return material;
}

/**
 * The lamps of a room in its floor.
 *
 * @param {ReturnType<import('../../geometry/premises/floor-gleams.js').floorGleams>} gleams `position` and `index` are the pieces' corners and faces; the rest is told to each corner.
 * @param {THREE.Material} material Of {@link gleamMaterial}.
 * @returns {THREE.Mesh | null} In the frame the lamps were told in; null where there are none.
 */
export function gleamMesh(gleams, material) {
  if (!gleams) return null;
  const geometry = new THREE.BufferGeometry(),
    { index, position, ...told } = gleams;
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  for (const [name, values] of Object.entries(told)) geometry.setAttribute(name, new THREE.BufferAttribute(values, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  // its corners are laid out on the card: how far they may lie is told, not measured
  const box = new THREE.Box3();
  for (let i = 0; i < told.room.length; i += 16) {
    const [x0, z0, x1, z1] = told.room.subarray(i, i + 4),
      y = told.lamp[i + 1];
    box.expandByPoint(new THREE.Vector3(x0, y, z0)).expandByPoint(new THREE.Vector3(x1, y, z1));
  }
  geometry.boundingBox = box;
  geometry.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'lamps in the floor';
  return mesh;
}
