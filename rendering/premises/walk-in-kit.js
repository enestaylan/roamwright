/**
 * What all buildings that are walked into share: their materials out of doors and indoors, the glass, and the one light of their rooms by the hour.
 * Made once for a page: each material is a shader of its own.
 *
 * ```js
 * const kit = createWalkInKit({ mirrored: skyTexture });
 * kit.update(dt, daylight); // once a frame: the sky's light now, as `updateRoomLight` takes it
 * ```
 *
 * @level place
 * @need the materials of buildings one walks into, lit by their windows and lamps
 * @module
 */
import * as THREE from 'three';
import { createRoomMirror } from '../materials/room-mirror.js';
import { createIndoorKit } from '../rooms/indoor-kit.js';
import { createRoomLightRuntime, lampsOpen, updateRoomLight } from '../rooms/room-light.js';
import { footShadeMaterial } from '../shadows/foot-shades.js';
import { gleamMaterial } from './gleam-material.js';
import { cityGlassUniforms, createCityGlass } from '../towns/city-glass.js';
import { createSharedTurns } from '../../runtime/frames/shared-turns.js';
import { askOfHouse } from '../../geometry/premises/held-plans.js';
import { cityUniforms, createCityMaterial } from '../towns/city-material.js';

/** How the stuffs of furniture and doors take the light, as `MeshStandardMaterial` has it. */
export const FURNITURE_STUFFS = Object.freeze({
  wood: Object.freeze({ roughness: 0.62 }),
  metal: Object.freeze({ roughness: 0.42, metalness: 0.2 }),
  cloth: Object.freeze({ roughness: 0.95 }),
  stone: Object.freeze({ roughness: 0.85 }),
  polished: Object.freeze({ roughness: 0.22, metalness: 0.05 }),
});

const COATED = { day: 0.8, night: 0.32 }, // how much of itself coated glass shows: by day it mirrors the sky, by night one sees a lit hall through it
  TINTED = { vertexColors: true, roughness: 0.05, metalness: 0.35, transparent: true, opacity: COATED.day, depthWrite: false }, // glass coated against the sun: a fifth of the light comes through
  CLEAR = { color: 0xcfdcdc, roughness: 0.06, transparent: true, opacity: 0.16, depthWrite: false },
  BURNS = 3, // how bright a lamp's glass is, times white, and
  OUT = 0.62, // by day, when the lamp is out
  NO_STREET = -1e4, // the height of the street whose mud splashes a wall's foot: far under every room
  LAMP_TINT = [1, 0.9, 0.76], // of the lamps of `ROOM_LAMPS`, linear
  NOWHERE = { x0: 0, x1: 1, y0: 0, y1: 1, z0: 0, z1: 1 };

const createFading = glass => Object.assign(createCityGlass(glass), { transparent: true, depthWrite: false });

// A mesh without a face of each kind a house's outside is drawn with, never seen: the card links their programs while workers still make the houses.
function samplesOf(...materials) {
  const samples = new THREE.Group(),
    geometry = new THREE.BufferGeometry();
  for (const name of ['position', 'normal']) geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3), 3));
  geometry.setDrawRange(0, 0);
  samples.add(...materials.map(material => new THREE.Mesh(geometry, material)));
  samples.name = 'what houses are drawn with';
  samples.visible = false;
  return samples;
}

/**
 * Makes the kit.
 *
 * @param {object} o
 * @param {THREE.Texture} o.mirrored The sky that windows seen from afar mirror (`cityGlassUniforms`).
 * @param {ReturnType<typeof cityUniforms>} [o.uniforms] Those a town's materials share already, so that rain and night fall on these buildings too.
 * @param {Record<string, THREE.Material>} [o.stuffs] A world's own materials for `wood`, `metal`, `cloth`, `stone`, `polished` and `mirror`, their colour in the vertices.
 * @param {boolean} [o.whole=false] Draw all the leaves of a room, however far away, including their shadows.
 * @param {number} [o.outdoors=0.22] How much of the scene's open sky light is left under a roof, 0 to 1.
 * @param {number} [o.through=0.62] How much of the sun's own light their glass lets in, 0 to 1.
 * @param {number} [o.dayLamp=0.3] How bright the lamps are by day, 0 to 1.
 * @param {number} [o.dayWindow=2] How much light of the sky comes in by a window, and @param {number} [o.sunBounce=1] of the sun's: less than `ROOM_LIGHT` has for small windows.
 * @param {((meshes: THREE.Mesh[]) => Promise<void>) | null} [o.toCard=null] Sends the furniture of a room to the card before it is shown (`send` of `createSentAhead`); without it the frame that shows it does.
 * @param {{ run: Function, prepareOnce: Function, hurry?: Function } | null} [o.workers] The world's workers, to furnish its rooms and work out their light ('room furniture' and 'room light' of `worldJobs`); without them the page does it. With `hurry`, both jobs go first during an arrival.
 * @param {ReturnType<import('../props/goods-stock.js').createGoodsStock>} [o.stock] Who paints the goods of its rooms' shelves; without one each shelf draws its own.
 * @returns {{ whole: boolean, awaited: Set<object>, samples: () => THREE.Group, outside: THREE.Material, painted: THREE.Material, window: THREE.Material, clear: THREE.Material, fading: () => THREE.Material, inside: Record<string, THREE.Material>, stock: object | null, glass: object, uniforms: object, update: (dt: number, sky: object) => void,
 *   dispose: () => void }} `inside.city` for what is built of `CityFaces`, the others for `GeometryBuilder`s; `glass` the uniforms of the painted panes and the clear exterior windows; `lampLight` the colour of the rooms' lamps, as bright as they burn now.
 *   `samples` gives what the card links their outsides by before they are made; `awaited` has the houses somebody waits to look into, whose rooms go before all else; `turns`, `furnisher` and `bakeWorker` are for who builds rooms with it.
 */
export function createWalkInKit({
  mirrored,
  uniforms = cityUniforms(),
  stuffs = {},
  whole = false,
  outdoors = 0.22,
  through = 0.62,
  dayLamp = 0.3,
  dayWindow = 2,
  sunBounce = 1,
  workers = null,
  toCard = null,
  stock = null,
}) {
  const dry = cityUniforms({ detail: uniforms.uDetail.value }), // no rain and no street lamp under a roof
    glass = { ...cityGlassUniforms(uniforms, mirrored), uNight: { value: 0 } }, // its own: no street lamp need burn for a room to be lit
    own = Object.fromEntries(
      Object.entries(FURNITURE_STUFFS).map(([name, look]) => [
        name,
        stuffs[name] ?? new THREE.MeshStandardMaterial({ vertexColors: true, ...look }),
      ]),
    ),
    share = { value: outdoors },
    lampLight = new THREE.Color(0, 0, 0),
    mirror = stuffs.mirror ?? createRoomMirror(),
    indoors = createIndoorKit(
      { city: createCityMaterial(dry), ...own, mirror, ...stock?.materials },
      { unlit: [], outdoors: share, through: { value: through } },
    ),
    clear = new THREE.MeshStandardMaterial(CLEAR),
    tinted = new THREE.MeshStandardMaterial(TINTED),
    flame = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(BURNS, BURNS, BURNS) }),
    flameOpen = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(BURNS, BURNS, BURNS) }), // of a lamp out of doors, which is out by day
    footShade = footShadeMaterial(),
    gleam = gleamMaterial({ light: lampLight }),
    outside = createCityMaterial(uniforms),
    painted = createCityGlass(glass),
    window = createCityGlass(glass, { clear: true }),
    light = Object.assign(createRoomLightRuntime({ id: 'premises', bounds: NOWHERE, uniforms: indoors.uniforms }), {
      dayLamp,
      dayWindow,
      sunBounce,
    });
  stock?.dress(indoors.materials);
  const awaited = new Set(), // the houses somebody waits to look into
    ask = (input, isAwaited) => (isAwaited && workers.hurry ? workers.hurry(input) : input());
  dry.uStreet.value = NO_STREET;
  dry.uIndoors.value = 1;
  return {
    ...{ outside, painted, window, clear, glass, uniforms, stock, whole, toCard },
    fading: () => createFading(glass), // painted panes that give way, each house's as far as they are
    awaited,
    samples: () => samplesOf(outside, painted, window, createFading(glass)),
    turns: createSharedTurns({ isAwaited: () => awaited.size > 0 }), // all rooms that are being built take of a frame together what one may
    bakeWorker: workers ? (input, transfer, isAwaited) => ask(() => workers.run('room light', input, transfer), isAwaited) : undefined,
    sheller: workers ? input => workers.run('house shell', input) : undefined,
    furnisher: workers
      ? ({ plan, isAwaited, ...input }) =>
          ask(() => (plan ? askOfHouse(workers, 'room furniture', plan, input) : workers.run('room furniture', input)), isAwaited)
      : undefined,
    inside: { ...indoors.materials, clear, tinted, flame, flameOpen, footShade, gleam },
    lampLight,
    update(dt, sky) {
      updateRoomLight(light, dt, sky);
      lampLight.setRGB(...LAMP_TINT).multiplyScalar(indoors.uniforms.uLampGlow.value);
      dry.uSkyDark.value = 1 - sky.day;
      const lit = lampsOpen(sky.day);
      flameOpen.color.setScalar(OUT * sky.day + (BURNS - OUT * sky.day) * lit);
      tinted.opacity = COATED.night + (COATED.day - COATED.night) * sky.day;
    },
    dispose() {
      for (const material of [
        outside,
        painted,
        window,
        clear,
        tinted,
        flame,
        flameOpen,
        footShade,
        gleam,
        ...Object.values(indoors.materials),
      ])
        material.dispose();
      stock?.dispose();
    },
  };
}
