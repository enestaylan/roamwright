/**
 * The goods of a shop, thousands of them, for a handful of draws. The rows a room's shelves tell (`geometry/props/stock-rows.js`) are blocks whose fronts are painted with goods, all of
 * one room in one draw; within an arm's few lengths of the eye the first of each row stand there as shapes, with a block of the others behind them. Both come from one outline and one
 * sheet of labels, so that nothing changes as one comes near.
 *
 * ```js
 * const stock = createGoodsStock({ labels: { honey: { title: 'Dere', words: 'Çam balı', ground: 0xf2c14e } } }),
 *   kit = createWalkInKit({ mirrored: skyTexture, stock }); // the rooms of its buildings are now filled by it
 * ```
 *
 * @level matter
 * @need shelves full of goods in a supermarket or a shop at sixty frames a second
 * @module
 */
import * as THREE from 'three';
import { FORM_NAMES, formShape, labelSpan, OUTLINE_STEPS, outlineTable, STOCK_FORMS, WORN_OVER } from '../../geometry/props/stock-forms.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { createLabelSheet } from './label-sheet.js';

/** How near goods are shapes and how many of them there may be, and how finely they are made. */
export const STOCK_REACH = Object.freeze({
  near: 4.6, // metres from the eye within which a row's first goods are shapes
  most: 3600, // of them, all told
  moves: 0.6, // metres the eye goes before they are chosen anew
  sides: 14, // faces round a round good
});

const BEHIND = 0.35, // metres before a row its light is asked at
  AHEAD = 1.2, // metres past the edge of the view that goods are kept, for who turns their head
  COLD = [0.94, 1, 1.06], // the light of a case that has lamps of its own
  EVEN = { sky: [0.8, 0.06, 0, 0], lamp: [0.32, 0.3, 0.26] }, // what goods are lit by until their light is worked out
  SHARED = `
uniform sampler2D uLabels;
uniform float uAcross;
vec3 stockLabel( float label, vec3 plain, vec2 at, vec2 dx, vec2 dy ) {
  if ( label < 0.5 ) return plain;
  vec2 cell = vec2( mod( label, uAcross ), floor( label / uAcross + 1e-3 ) );
  vec2 inside = clamp( vec2( at.x, 1.0 - at.y ), 0.035, 0.965 );
  float most = 0.3 / uAcross; // no coarser than a cell: else its neighbours' colours come in
  vec2 gx = clamp( dx / uAcross, - most, most ), gy = clamp( dy / uAcross, - most, most );
  return textureGrad( uLabels, ( cell + inside ) / uAcross, gx, gy ).rgb;
}`;

// The fronts of a row, painted: which good a point belongs to, what covers it there, and which way it looks.
const PAINTED = `
  vec3 stockAt = vStockAt;
  bool stockTop = vStockFace.y > 0.5, stockSide = abs( vStockFace.x ) > 0.5;
  vec2 stockOn = stockTop ? stockAt.xz : stockSide ? vec2( vStockFace.x < 0.0 ? - stockAt.z : stockAt.z, stockAt.y ) : stockAt.xy;
  vec2 stockDx = dFdx( stockOn ), stockDy = dFdy( stockOn );
  vec2 stockWide = abs( stockDx ) + abs( stockDy );
  int stockForm = int( vStockKind.x + 0.5 );
  vec4 stockShape = texelFetch( uForms, ivec2( 0, stockForm ), 0 );
  float stockSharp = stockShape.b, stockHeaped = step( 0.5, stockShape.a );
  stockOn.x += 0.5 * stockHeaped * mod( floor( stockOn.y ), 2.0 );
  vec2 stockCell = floor( stockOn ), stockIn = stockOn - stockCell;
  float stockChance = fract( sin( dot( stockCell + vStockKind.w, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float stockRoom = 1.0 - vStockKind.z;
  vec2 stockOff = ( stockIn - 0.5 ) * 2.0;
  stockOff.x /= stockRoom;
  float stockEdge = clamp( stockWide.x * 1.5, 0.02, 1.0 );
  float stockCover, stockHalf, stockThere;
  vec3 stockColour, stockBent = vec3( 0.0, 0.0, 1.0 );
  if ( stockTop ) {
    vec4 last = texelFetch( uForms, ivec2( ${OUTLINE_STEPS} - 1, stockForm ), 0 );
    stockHalf = 1.0;
    float roundness = 1.0 - stockSharp;
    vec2 off = vec2( stockOff.x, stockOff.y / stockRoom );
    float outward = mix( max( abs( off.x ), abs( off.y ) ), length( off ), roundness );
    stockThere = 1.0 - smoothstep( stockHalf - stockEdge, stockHalf + stockEdge, outward );
    stockCover = last.g;
    stockColour = stockCover > 0.75 ? vStockLid : stockCover > 0.25 ? stockLabel( vStockKind.y, vStockBody.rgb, vec2( stockIn.x, 0.5 + 0.4 * ( stockIn.y - 0.5 ) ), stockDx, stockDy ) : vStockBody.rgb;
    stockBent = normalize( vec3( off * 0.7 * roundness * stockHeaped, 1.0 ) );
  } else {
    float rung = stockIn.y * ${OUTLINE_STEPS}.0 - 0.5;
    vec4 low = texelFetch( uForms, ivec2( clamp( int( floor( rung ) ), 0, ${OUTLINE_STEPS} - 1 ), stockForm ), 0 );
    vec4 high = texelFetch( uForms, ivec2( clamp( int( floor( rung ) ) + 1, 0, ${OUTLINE_STEPS} - 1 ), stockForm ), 0 );
    stockHalf = mix( low.r, high.r, fract( rung ) );
    stockCover = fract( rung ) < 0.5 ? low.g : high.g;
    stockThere = 1.0 - smoothstep( stockHalf - stockEdge, stockHalf + stockEdge, abs( stockOff.x ) );
    float over = clamp( stockOff.x / max( stockHalf, 0.05 ), - 0.99, 0.99 );
    float along = mix( asin( over ) / ${WORN_OVER.toFixed(4)}, over * 0.5, stockSharp ) + 0.5; // as labelAcross has it
    vec2 span = uSpans[ stockForm ];
    vec3 worn = stockLabel( vStockKind.y, vStockBody.rgb, vec2( along, ( stockIn.y - span.x ) / ( span.y - span.x ) ), stockDx, stockDy / vec2( 1.0, span.y - span.x ) );
    stockColour = stockCover > 0.75 ? vStockLid : stockCover > 0.25 ? worn : vStockBody.rgb;
    float turned = over * ( 1.0 - stockSharp );
    stockBent = normalize( vec3( turned * 0.95, stockHeaped * stockOff.y * 0.7, sqrt( 1.0 - turned * turned * 0.9 ) ) );
    stockColour *= 0.62 + 0.38 * sqrt( 1.0 - over * over * ( 1.0 - stockSharp ) );
  }
  // far off, where a good is smaller than a dot, what they are together
  float stockFine = 1.0 - smoothstep( 0.35, 0.9, max( stockWide.x, stockWide.y ) );
  stockThere = mix( 0.86, stockThere, stockFine );
  stockBent = mix( vec3( 0.0, 0.0, 1.0 ), stockBent, stockFine );
  float stockTaken = step( vStockFull, stockChance ) * stockFine * ( stockTop ? 0.0 : 1.0 );
  stockColour *= mix( 1.0, 0.93 + 0.12 * fract( stockChance * 7.13 ), stockFine ) * ( 1.0 - 0.6 * stockTaken );
  // between two goods one looks into the shelf
  diffuseColor.rgb = mix( vStockBody.rgb * 0.17 + 0.02, stockColour, stockThere );
  if ( ! stockTop && stockHeaped < 0.5 ) diffuseColor.rgb *= 1.0 - 0.34 * smoothstep( 0.55, 1.0, stockAt.y / vStockHigh );`;

const varyings = `
varying vec3 vStockAt;
flat varying vec3 vStockFace;
flat varying vec4 vStockKind;
flat varying vec4 vStockBody;
flat varying vec3 vStockLid;
flat varying float vStockFull;
flat varying float vStockHigh;`;

function rowMaterial(shared) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.5 }),
    { height } = shared.uForms.value.image;
  material.name = 'rows of goods';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aKind; // its form, its label, the share of a place that is gap, its seed
attribute vec4 aCount; // how many side by side, over and behind each other; the share of its depth that is drawn as shapes
attribute vec4 aBody; // its colour, and how smooth it is
attribute vec4 aLid; // that of its lid, and the share of its front places that are filled
${varyings}`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
if ( position.z > - 0.5 ) transformed.z = - aCount.w;
if ( aCount.w > 0.99 ) transformed = vec3( 0.0 ); // nothing stands behind the first
vStockAt = vec3( position.x + 0.5, position.y, - transformed.z ) * aCount.xyz;
vStockFace = normal; vStockKind = aKind; vStockBody = aBody; vStockLid = aLid.rgb; vStockFull = aLid.a; vStockHigh = aCount.y;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D uForms;\nuniform vec2 uSpans[ ${height} ];${SHARED}${varyings}`)
      .replace('#include <color_fragment>', PAINTED)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.95, mix( 0.95, 0.22, vStockBody.a ), stockThere );')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 stockUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz - normal * dot( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, normal ) + vec3( 0.0, 1e-4, 0.0 ) );
vec3 stockRight = cross( stockUp, normal );
normal = normalize( stockRight * stockBent.x + stockUp * stockBent.y + normal * stockBent.z );`,
      );
  };
  material.customProgramCacheKey = () => 'goods in rows';
  return material;
}

function goodMaterial(shared) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.5 });
  material.name = 'goods near by';
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, shared);
    const lines = `
varying vec3 vWorn;
flat varying vec4 vStockBody;
flat varying vec4 vStockLid;`;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec3 aWorn;\nattribute vec4 aBody;\nattribute vec4 aLid;${lines}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorn = aWorn; vStockBody = aBody; vStockLid = aLid;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${SHARED}${lines}`)
      .replace(
        '#include <color_fragment>',
        `vec3 stockWorn = stockLabel( vStockLid.a, vStockBody.rgb, vWorn.xy, dFdx( vWorn.xy ), dFdy( vWorn.xy ) );
diffuseColor.rgb = vWorn.z > 1.5 ? vStockLid.rgb : vWorn.z > 0.5 ? stockWorn : vStockBody.rgb;`,
      )
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.95, 0.22, vStockBody.a );');
  };
  material.customProgramCacheKey = () => 'goods near by';
  return material;
}

// A block one long each way: x across its middle, y up from its foot, z back from its front. Nobody sees its back or its underside.
function rowBox() {
  const position = [],
    normal = [],
    index = [];
  for (const [out, corners] of [
    [
      [0, 0, 1],
      [
        [-0.5, 0, 0],
        [0.5, 0, 0],
        [0.5, 1, 0],
        [-0.5, 1, 0],
      ],
    ],
    [
      [0, 1, 0],
      [
        [-0.5, 1, 0],
        [0.5, 1, 0],
        [0.5, 1, -1],
        [-0.5, 1, -1],
      ],
    ],
    [
      [1, 0, 0],
      [
        [0.5, 0, 0],
        [0.5, 0, -1],
        [0.5, 1, -1],
        [0.5, 1, 0],
      ],
    ],
    [
      [-1, 0, 0],
      [
        [-0.5, 0, -1],
        [-0.5, 0, 0],
        [-0.5, 1, 0],
        [-0.5, 1, -1],
      ],
    ],
  ]) {
    // prettier-ignore
    const first = position.length / 3;
    for (const corner of corners) {
      position.push(...corner);
      normal.push(...out);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  return { position: new Float32Array(position), normal: new Float32Array(normal), index };
}

const attribute = (values, size) => new THREE.InstancedBufferAttribute(values, size);

/**
 * Makes the painter. One is enough for a page.
 *
 * @param {object} o
 * @param {Record<string, object>} o.labels What the goods wear, as `createLabelSheet` takes it.
 * @param {number} [o.size] Pixels along the sheet's side.
 * @param {Partial<typeof STOCK_REACH>} [o.reach] Of {@link STOCK_REACH}, what is otherwise: less for a phone.
 * @returns {{ materials: { goodsInRows: THREE.Material, goodsNear: THREE.Material }, near: THREE.Group, dress: (materials: object) => void,
 *   stand: (rows: import('../../geometry/props/stock-rows.js').StockRow[], o: { matrix?: THREE.Matrix4, world?: THREE.Matrix4 }) => object, update: (camera: THREE.Camera) => void, told: { rows: number, near: number }, dispose: () => void }} `dress` is told those materials once
 *   a kit has made them read a room's light. `stand` gives a set of rows: its `mesh`, drawn in the frame `matrix` leaves them in; `corners`, where and how their light is asked; `light(sky, lamp)`, told what came of it; `dispose`. `near` is the group of the
 *   shapes, in the world's frame, and `world` leads there from the frame of the mesh.
 */
export function createGoodsStock({ labels, size, reach: more = {} }) {
  const reach = { ...STOCK_REACH, ...more },
    sheet = createLabelSheet(labels, { size }),
    { data, width, height } = outlineTable(),
    forms = new THREE.DataTexture(data, width, height),
    shared = {
      uLabels: { value: sheet.texture },
      uAcross: { value: sheet.across },
      uForms: { value: forms },
      uSpans: { value: FORM_NAMES.map(name => new THREE.Vector2(...labelSpan(STOCK_FORMS[name]))) },
    },
    box = rowBox(),
    materials = { goodsInRows: rowMaterial(shared), goodsNear: goodMaterial(shared) },
    near = new THREE.Group(),
    sets = [],
    told = { rows: 0, near: 0 },
    eye = new THREE.Vector3(),
    looks = new THREE.Vector3(),
    last = { eye: new THREE.Vector3(Infinity, 0, 0), looks: new THREE.Vector3() },
    tint = new THREE.Color();
  let dressed = materials;
  forms.needsUpdate = true;
  near.name = 'goods near by';

  // ── the shapes near by, a mesh to a form, made when there is first one of it ──
  const shapes = new Map();
  function shapeOf(name) {
    if (shapes.has(name)) return shapes.get(name);
    const form = STOCK_FORMS[name],
      { position, normal, paint, index } = formShape(form, reach.sides),
      [from, to] = labelSpan(form),
      geometry = new THREE.BufferGeometry();
    for (let i = 1; i < paint.length; i += 3) if (paint[i + 1] < 1.5) paint[i] = Math.min(1, Math.max(0, (paint[i] - from) / (to - from)));
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('aWorn', new THREE.BufferAttribute(paint, 3));
    geometry.setIndex(new THREE.BufferAttribute(index, 1));
    const room = Math.ceil(reach.most / 2),
      parts = { aBody: 4, aLid: 4, aInteriorSky: 4, aInteriorLamp: 3 };
    for (const [part, wide] of Object.entries(parts))
      geometry.setAttribute(part, attribute(new Float32Array(room * wide), wide).setUsage(THREE.DynamicDrawUsage));
    const mesh = new THREE.InstancedMesh(geometry, dressed.goodsNear, room);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    near.add(mesh);
    const shape = { mesh, room, attributes: geometry.attributes };
    shapes.set(name, shape);
    return shape;
  }

  function stand(rows, { matrix = new THREE.Matrix4(), world = new THREE.Matrix4() } = {}) {
    const geometry = new THREE.BufferGeometry(),
      many = rows.length,
      values = Object.fromEntries(Object.entries({ aKind: 4, aCount: 4, aBody: 4, aLid: 4, aInteriorSky: 4, aInteriorLamp: 3 }).map(([name, wide]) => [name, new Float32Array(many * wide)])), // prettier-ignore
      mesh = new THREE.InstancedMesh(geometry, dressed.goodsInRows, many),
      frame = new THREE.Matrix4(),
      corners = { position: new Float32Array(many * 3), normal: new Float32Array(many * 3) },
      at = new THREE.Vector3(),
      out = new THREE.Vector3();
    geometry.setAttribute('position', new THREE.BufferAttribute(box.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(box.normal, 3));
    geometry.setIndex(box.index);
    const held = rows.map((row, i) => {
      const { form, label, size: good, count, gap, color, lid, full, gloss, seed } = row,
        room = [good[0] + gap, good[1], good[2] + gap],
        whole = room.map((each, axis) => each * count[axis]),
        own = new THREE.Matrix4().multiplyMatrices(matrix, row.matrix);
      mesh.setMatrixAt(i, frame.copy(own).scale(at.set(...whole)));
      const mark = sheet.indexOf(label ?? null);
      values.aKind.set([FORM_NAMES.indexOf(form), mark, gap / room[0], (seed % 97) + 0.5], i * 4);
      values.aCount.set([...count, 0], i * 4);
      values.aBody.set([...tint.set(color).toArray(), gloss], i * 4);
      values.aLid.set([...tint.set(lid).toArray(), full], i * 4);
      values.aInteriorSky.set(EVEN.sky, i * 4);
      values.aInteriorLamp.set(
        EVEN.lamp.map((each, axis) => each + row.lit * COLD[axis]),
        i * 3,
      );
      out.setFromMatrixColumn(own, 2).normalize();
      at.set(0, whole[1] / 2, BEHIND).applyMatrix4(own);
      corners.position.set(at.toArray(), i * 3);
      corners.normal.set(out.toArray(), i * 3);
      const inWorld = new THREE.Matrix4().multiplyMatrices(world, own),
        middle = new THREE.Vector3(0, whole[1] / 2, 0).applyMatrix4(inWorld);
      return {
        ...row,
        i,
        room,
        whole,
        mark,
        inWorld,
        middle,
        looks: out.clone().transformDirection(world),
        wide: Math.hypot(whole[0], whole[1]) / 2,
        isNear: false,
      };
    });
    for (const [name, array] of Object.entries(values)) geometry.setAttribute(name, attribute(array, name === 'aInteriorLamp' ? 3 : 4));
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.computeBoundingSphere();
    const set = {
      mesh,
      corners,
      rows: held,
      shown: false,
      light(sky, lamp) {
        values.aInteriorSky.set(sky);
        held.forEach(({ lit }, i) =>
          COLD.forEach((share, axis) => (values.aInteriorLamp[i * 3 + axis] = lamp[i * 3 + axis] + lit * share)),
        );
        geometry.attributes.aInteriorSky.needsUpdate = geometry.attributes.aInteriorLamp.needsUpdate = true;
        last.eye.x = Infinity;
      },
      values,
      dispose() {
        const index = sets.indexOf(set);
        if (index < 0) return;
        sets.splice(index, 1);
        chosen = chosen.filter(each => each.set !== set);
        last.eye.x = Infinity;
        mesh.dispose();
        geometry.dispose();
      },
    };
    sets.push(set);
    last.eye.x = Infinity;
    return set;
  }

  // ── which rows are near ──
  const isShown = ({ mesh }) => {
    for (let each = mesh; each; each = each.parent) if (!each.visible) return false;
    return Boolean(mesh.parent);
  };
  const turn = new THREE.Matrix4(),
    spot = new THREE.Vector3(),
    away = new THREE.Vector3();
  let chosen = [];
  function layOut(row, set, counts, left) {
    const { form, count, size: good, room, inWorld, seed, full, mark, color, lid, gloss, i } = row,
      shape = shapeOf(form),
      { isHeaped, folds } = STOCK_FORMS[form],
      differs = folds ? 0.3 : 0.1, // from one to the next of a colour: what hangs in folds lies in its neighbour's shade
      many = count[0] * count[1],
      chance = mulberry32(seed);
    let next = counts.get(form) ?? 0;
    if (many > left || next + many > shape.room) return 0;
    const [body, top] = [tint.set(color).toArray(), new THREE.Color(lid).toArray()],
      sky = set.values.aInteriorSky.subarray(i * 4, i * 4 + 4),
      lamp = set.values.aInteriorLamp.subarray(i * 3, i * 3 + 3);
    let laid = 0;
    for (let k = 0; k < count[1]; k++)
      for (let j = 0; j < count[0]; j++) {
        const [there, aside, turned, ahead, larger] = [chance(), chance() - 0.5, chance() - 0.5, chance() - 0.5, chance()];
        if (there > full && k === count[1] - 1) continue;
        const loose = isHeaped ? 0.5 : 0.06,
          x = -row.whole[0] / 2 + room[0] * (j + 0.5 + (isHeaped && k % 2 ? 0.5 : 0) + aside * (isHeaped ? 0.3 : 0.04)),
          grown = isHeaped ? 0.92 + 0.16 * larger : 1; // no two fruits are of a size
        if (x + good[0] / 2 > row.whole[0] / 2 + room[0] * 0.1) continue;
        turn.makeRotationY(turned * loose);
        turn.scale(spot.set(good[0] * grown, good[1] * grown, good[2] * grown));
        turn.setPosition(
          x,
          (k + (isHeaped && k ? 0.24 * (larger - 0.6) : 0)) * room[1],
          -room[2] / 2 + (isHeaped ? 0.18 * ahead * good[2] : 0.05 * ahead * good[2]),
        );
        turn.premultiply(inWorld);
        turn.toArray(shape.mesh.instanceMatrix.array, next * 16);
        const bright = 1.05 - differs * (0.5 - ahead),
          { aBody, aLid, aInteriorSky, aInteriorLamp } = shape.attributes;
        aBody.array.set([body[0] * bright, body[1] * bright, body[2] * bright, gloss], next * 4);
        aLid.array.set([top[0], top[1], top[2], mark], next * 4);
        aInteriorSky.array.set(sky, next * 4);
        aInteriorLamp.array.set(lamp, next * 3);
        next++;
        laid++;
      }
    counts.set(form, next);
    return laid;
  }
  function setBack(set, row, share) {
    const { aCount } = set.mesh.geometry.attributes;
    if (aCount.array[row.i * 4 + 3] === share) return;
    aCount.array[row.i * 4 + 3] = share;
    aCount.needsUpdate = true;
  }

  function update(camera) {
    eye.setFromMatrixPosition(camera.matrixWorld);
    camera.getWorldDirection(looks);
    // A door may reveal new shelves while the visitor stands still.
    let changed = false;
    for (let i = 0; i < sets.length; i++) {
      const set = sets[i],
        visible = isShown(set);
      if (set.shown !== visible) changed = true;
      set.shown = visible;
    }
    if (!changed && eye.distanceTo(last.eye) < reach.moves && looks.dot(last.looks) > 0.94) return;
    last.eye.copy(eye);
    last.looks.copy(looks);
    const found = [];
    told.rows = 0;
    for (const set of sets) {
      if (!set.shown) continue;
      told.rows += set.rows.length;
      for (const row of set.rows) {
        away.subVectors(row.middle, eye);
        const far = away.length() - row.wide;
        if (far > reach.near) continue;
        // its back, or what is behind the eye
        if (away.dot(row.looks) > 0.25 + row.wide * 0.2 || away.dot(looks) < -AHEAD - row.wide) continue;
        found.push({ set, row, far });
      }
    }
    found.sort((a, b) => a.far - b.far);
    const counts = new Map(),
      now = [];
    let left = reach.most;
    for (const each of found) {
      const laid = layOut(each.row, each.set, counts, left);
      if (!laid) continue;
      left -= laid;
      now.push(each);
    }
    const kept = new Set(now.map(({ row }) => row));
    for (const { set, row } of chosen) if (!kept.has(row)) setBack(set, row, 0);
    for (const { set, row } of now) setBack(set, row, 1 / row.count[2]);
    chosen = now;
    for (const [name, { mesh, attributes }] of shapes) {
      mesh.count = counts.get(name) ?? 0;
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      for (const [each, wide] of [
        [mesh.instanceMatrix, 16],
        [attributes.aBody, 4],
        [attributes.aLid, 4],
        [attributes.aInteriorSky, 4],
        [attributes.aInteriorLamp, 3],
      ]) {
        // prettier-ignore
        each.clearUpdateRanges();
        each.addUpdateRange(0, mesh.count * wide);
        each.needsUpdate = true;
      }
    }
    told.near = reach.most - left;
  }
  return {
    ...{ materials, near, stand, update, told },
    dress(made) {
      dressed = made;
      for (const { mesh } of shapes.values()) mesh.material = made.goodsNear;
    },
    dispose() {
      for (const set of [...sets]) set.dispose();
      for (const { mesh } of shapes.values()) {
        mesh.dispose();
        mesh.geometry.dispose();
      }
      near.removeFromParent();
      sheet.dispose();
      forms.dispose();
      for (const material of Object.values(materials)) material.dispose();
    },
  };
}
