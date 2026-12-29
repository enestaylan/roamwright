/**
 * The light of lit rooms on those of a crowd who are in them: a room's lamps are baked into its walls and furniture, and light nobody by themselves. Whoever is `inRoom` gets
 * what they give in the middle of a room of today, much from above, a third of it from the side, little from below.
 *
 * ```js
 * import { crowdRoomLight } from 'roamwright/rendering/people/crowd-room-light.js';
 *
 * const roomLight = crowdRoomLight(); // for `createCrowdSystem({ roomLight })`
 * roomLight.value.setRGB(1, 0.9, 0.76).multiplyScalar(0.96); // as bright as the lamps burn: `lightRooms` of a world's people, `lampLight` of a walk-in kit
 * ```
 *
 * @level place
 * @need people in a room at night who are as well lit as the room
 * @module
 */
import * as THREE from 'three';
import { CROWD_BONES } from '../../geometry/people/crowd-weld.js';
import { IN_ROOM } from '../../geometry/people/crowd-own.js';

// What falls at breast height on what faces up, aside and down, as the light of the rooms is baked (interior-bake.js): the mean of 22 rooms of four houses.
const FROM = { above: 1.65, aside: 0.55, below: 0.12 };

const FALLS = /* glsl */ `#include <aomap_fragment>
{
  float roomUp = dot( normal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
  float roomFalls = ${FROM.aside} + ( roomUp > 0.0 ? ${(FROM.above - FROM.aside).toFixed(2)} : ${(FROM.aside - FROM.below).toFixed(2)} ) * roomUp;
  reflectedLight.indirectDiffuse += IN_ROOM * uRoomLight * roomFalls * diffuseColor.rgb;
}`;

/** @returns {{ value: THREE.Color }} The uniform they share: the lamps' colour, as bright as they burn now; black, none. */
export const crowdRoomLight = () => ({ value: new THREE.Color(0, 0, 0) });

/**
 * Lets the rooms' light fall on a crowd's bodies. Used after `applyCrowdSkinning`, in a pass that draws colours.
 * @param {object} shader The shader being built.
 * @param {{ value: THREE.Color }} roomLight
 */
export function lightCrowdInRooms(shader, roomLight) {
  shader.uniforms.uRoomLight = roomLight;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nflat varying float vInRoom;')
    .replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>\nvInRoom = float((int(texelFetch(uCrowdPose, crowdTexel(${CROWD_BONES * 3 + 3}, int(aCrowdRows.y)), 0).w) / ${IN_ROOM}) & 1);`,
    );
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nflat varying float vInRoom;\nuniform vec3 uRoomLight;')
    .replace('#include <aomap_fragment>', FALLS.replace('IN_ROOM', 'vInRoom'));
}

/**
 * Lets it fall on a near head.
 * @param {THREE.Material} material It is patched, and gets `userData.uInRoom`: 1 while its wearer is in a room.
 * @param {{ value: THREE.Color }} roomLight
 * @returns {THREE.Material} `material`.
 */
export function lightHeadInRooms(material, roomLight) {
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey,
    uInRoom = { value: 0 };
  material.userData.uInRoom = uInRoom;
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer);
    Object.assign(shader.uniforms, { uRoomLight: roomLight, uInRoom });
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uInRoom;\nuniform vec3 uRoomLight;')
      .replace('#include <aomap_fragment>', FALLS.replace('IN_ROOM', 'uInRoom'));
  };
  material.customProgramCacheKey = () => key.call(material) + ':in-rooms';
  return material;
}
