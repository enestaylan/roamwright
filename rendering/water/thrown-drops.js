/**
 * Water thrown up as a fountain throws it: no smooth rod but a crowd of drops, close and white where they leave the nozzle, torn apart as they rise, slow at the top and
 * falling back as beads, each splashing up small ones where it strikes. Every drop flies as a thrown thing does; the card works out where each is, so a hundred jets are one draw.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createThrownDrops } from 'roamwright/rendering/water/thrown-drops.js';
 *
 * const time = { value: 0 },
 *   drops = createThrownDrops({ parent: new THREE.Group(), jets: [{ x: 0, y: 0.4, z: 0, speed: 6, rises: Math.PI / 2, foot: 0.4, thick: 0.08 }], time });
 * time.value += 1 / 60; // each frame
 * ```
 *
 * @level place
 * @need the white water of a fountain, a hydrant or a burst main, as drops that fly and fall back
 * @cost One draw; four corners a drop.
 * @module
 */
import * as THREE from 'three';
import { jetFalls } from '../../geometry/land/water-jet.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { GRAVITY } from '../../motion/physics/free-fall.js';

/** What a jet of drops has that does not say. */
export const THROWN_DROPS = Object.freeze({
  drops: 420, // in the air at once
  splashes: 0.3, // how many more there are, of those, where they strike
  size: 0.02, // metres across the usual one
  strays: 0.075, // how far they stray from the jet's way, of its speed
  uneven: 0.1, // how unlike their speeds are, of it
  white: 0xf4f8fa, // sRGB, in full light
  dense: 0.62, // how much of what is behind it one hides, 0 to 1
});

const SPLASH = { speed: 0.22, up: 0.75, size: 0.6 }; // of the strike's speed; how steeply; and of a drop's size

function dropsOf(jets, own) {
  const rows = { from: [], way: [], life: [] };
  jets.forEach((jet, n) => {
    const {
        x,
        y,
        z,
        speed,
        rises = Math.PI / 2,
        turn = 0,
        foot = y,
        thick = 0.05,
        seed = n,
        drops,
        splashes,
        size,
        strays,
        uneven,
      } = { ...own, ...jet },
      random = mulberry32(1 + Math.round(seed * 977)),
      spread = () => random() + random() - 1, // most near the middle
      [up, out] = [speed * Math.sin(rises), speed * Math.cos(rises)],
      falls = jetFalls(Math.max(0, y - foot), up),
      strike = [x + Math.sin(turn) * out * falls, foot, z + Math.cos(turn) * out * falls],
      hits = Math.hypot(out, GRAVITY * falls - up);
    for (let i = 0; i < drops; i++) {
      const own_ = 1 + spread() * uneven,
        [vx, vy, vz] = [
          Math.sin(turn) * out * own_ + spread() * strays * speed,
          up * own_,
          Math.cos(turn) * out * own_ + spread() * strays * speed,
        ],
        around = random() * TAU,
        off = (Math.sqrt(random()) * thick) / 2;
      rows.from.push(x + Math.cos(around) * off, y, z + Math.sin(around) * off, random());
      rows.way.push(vx, vy, vz);
      rows.life.push(jetFalls(Math.max(0, y - foot), vy), size * (0.45 + 1.3 * random() ** 3));
    }
    for (let i = 0; i < drops * splashes; i++) {
      const around = random() * TAU,
        fast = hits * SPLASH.speed * (0.4 + 0.9 * random()),
        climbs = fast * (SPLASH.up + 0.25 * random()),
        away = Math.sqrt(Math.max(0, fast * fast - climbs * climbs * 0.8)) * 0.8,
        wide = thick + falls * strays * speed;
      rows.from.push(strike[0] + spread() * wide, foot, strike[2] + spread() * wide, random());
      rows.way.push(Math.cos(around) * away, climbs, Math.sin(around) * away);
      rows.life.push(jetFalls(0, climbs), size * SPLASH.size * (0.5 + random()));
    }
  });
  return rows;
}

/**
 * @param {object} o
 * @param {THREE.Object3D | null} [o.parent] What the mesh joins.
 * @param {object[]} o.jets Where each leaves, `x`, `y`, `z`, its `speed`, how steeply it `rises` and which way it is `turn`ed (radians, as `createWaterJets` takes them), the `foot` it falls to and
 *   how `thick` it is there; and anything of {@link THROWN_DROPS} for itself.
 * @param {{ value: number }} [o.time] The clock, seconds.
 * @param {Partial<typeof THROWN_DROPS>} [o.look] For all of them.
 * @returns {{ mesh: THREE.Mesh, count: number, dispose: () => void }}
 */
export function createThrownDrops({ parent = null, jets, time = { value: 0 }, look = {} }) {
  const own = { ...THROWN_DROPS, ...look },
    { from, way, life } = dropsOf(jets, own),
    geometry = new THREE.InstancedBufferGeometry(),
    count = life.length / 2,
    material = new THREE.MeshStandardMaterial({
      color: own.white,
      roughness: 0.35,
      metalness: 0,
      transparent: true,
      depthWrite: false,
      opacity: own.dense,
    });
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('aFrom', new THREE.InstancedBufferAttribute(new Float32Array(from), 4));
  geometry.setAttribute('aWay', new THREE.InstancedBufferAttribute(new Float32Array(way), 3));
  geometry.setAttribute('aLife', new THREE.InstancedBufferAttribute(new Float32Array(life), 2));
  geometry.instanceCount = count;
  material.onBeforeCompile = shader => {
    shader.uniforms.uDrops = time;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec4 aFrom; attribute vec3 aWay; attribute vec2 aLife; uniform float uDrops; varying vec3 vDrop;',
      )
      .replace(
        '#include <project_vertex>',
        /* glsl */ `
        // each flies over and over, never twice at one time; drawn out along its way as an eye sees what is quick
        float since = fract(uDrops / aLife.x + aFrom.w) * aLife.x, aged = since / aLife.x;
        vec3 flies = aFrom.xyz + aWay * since - vec3(0.0, ${(GRAVITY / 2).toFixed(4)} * since * since, 0.0), goes = aWay - vec3(0.0, ${GRAVITY.toFixed(4)} * since, 0.0);
        vec4 mvPosition = modelViewMatrix * vec4(flies, 1.0); vec3 along = (modelViewMatrix * vec4(goes, 0.0)).xyz;
        vec2 way = length(along.xy) > 1e-3 ? normalize(along.xy) : vec2(0.0, 1.0);
        // torn finer as it goes; never under a pixel or so, but fainter then
        float wide = aLife.y * mix(1.25, 0.75, aged), least = -mvPosition.z * 0.0011, drawn = max(wide, least), faint = min(1.0, wide / drawn);
        mvPosition.xy += (vec2(way.y, -way.x) * position.x + way * position.y * (1.0 + min(length(along) * 0.35, 3.0))) * drawn * 0.5;
        vDrop = vec3(position.xy, faint * smoothstep(0.0, 0.03, aged) * smoothstep(1.0, 0.94, aged));
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDrop;')
      .replace(
        '#include <map_fragment>',
        '#include <map_fragment>\ndiffuseColor.a *= vDrop.z * (1.0 - smoothstep(0.35, 1.0, length(vDrop.xy)));\nif (diffuseColor.a < 0.01) discard;',
      )
      // light goes through a drop and on to the next: no side of the white is dark
      .replace(
        '#include <opaque_fragment>',
        'outgoingLight = outgoingLight * 0.8 + reflectedLight.indirectDiffuse * 0.6;\n#include <opaque_fragment>',
      );
  };
  material.customProgramCacheKey = () => 'roamwright-thrown-drops';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  parent?.add(mesh);
  return {
    ...{ mesh, count },
    dispose() {
      mesh.removeFromParent();
      geometry.dispose();
      material.dispose();
    },
  };
}
