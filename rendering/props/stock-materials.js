/**
 * What the goods of a room's shelves are drawn with: the blocks that stand for whole rows, their fronts painted with goods from one table of outlines, and the shapes of the first of them near by.
 * Books have a way of their own (`book-rows.js`).
 *
 * @level matter
 * @module
 */
import * as THREE from 'three';
import { FORM_NAMES, OUTLINE_STEPS, WORN_OVER } from '../../geometry/props/stock-forms.js';
import { BOOKS_DECLARED, BOOKS_HELPED } from './book-rows.js';

const SHARED = `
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
  float stockThere = 1.0;
  vec3 stockBent = vec3( 0.0, 0.0, 1.0 );
  vec3 stockAt = vStockAt;
  bool stockTop = vStockFace.y > 0.5, stockSide = abs( vStockFace.x ) > 0.5;
  vec2 stockOn = stockTop ? stockAt.xz : stockSide ? vec2( vStockFace.x < 0.0 ? - stockAt.z : stockAt.z, stockAt.y ) : stockAt.xy;
  vec2 stockDx = dFdx( stockOn ), stockDy = dFdy( stockOn );
  vec2 stockWide = abs( stockDx ) + abs( stockDy );
  int stockForm = int( vStockKind.x + 0.5 );
  if ( stockForm == ${FORM_NAMES.length} ) {
    if ( ! stockBooks( stockAt, stockWide.x, vStockRoom, vStockKind.yzw, vec4( vStockBody.rgb, vStockLid.r ), vStockLid.gb, diffuseColor.rgb, stockBent ) ) discard;
  } else {
  vec4 stockShape = texelFetch( uForms, ivec2( 0, stockForm ), 0 );
  float stockSharp = stockShape.b, stockHeaped = step( 0.5, stockShape.a );
  stockOn.x += 0.5 * stockHeaped * mod( floor( stockOn.y ), 2.0 );
  vec2 stockCell = floor( stockOn ), stockIn = stockOn - stockCell;
  float stockChance = fract( sin( dot( stockCell + vStockKind.w, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
  float stockRoom = 1.0 - vStockKind.z;
  vec2 stockOff = ( stockIn - 0.5 ) * 2.0;
  stockOff.x /= stockRoom;
  float stockEdge = clamp( stockWide.x * 1.5, 0.02, 1.0 );
  float stockCover, stockHalf;
  vec3 stockColour;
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
  if ( ! stockTop && stockHeaped < 0.5 ) diffuseColor.rgb *= 1.0 - 0.34 * smoothstep( 0.55, 1.0, stockAt.y / vStockHigh );
  }`;

const varyings = `
varying vec3 vStockAt;
flat varying vec3 vStockFace;
flat varying vec3 vStockEye;
flat varying vec4 vStockKind;
flat varying vec4 vStockBody;
flat varying vec3 vStockLid;
flat varying float vStockFull;
flat varying float vStockHigh;
flat varying vec3 vStockRoom;
flat varying vec3 vStockOut;`;

/**
 * The material of the rows.
 *
 * @param {Record<string, { value: unknown }>} shared What `createGoodsStock` hands to its shaders.
 * @returns {THREE.MeshStandardMaterial}
 */
export function rowMaterial(shared) {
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
vStockFace = normal; vStockKind = aKind; vStockBody = aBody; vStockLid = aLid.rgb; vStockFull = aLid.a; vStockHigh = aCount.y;
vStockRoom = aCount.xyz; vStockEye = vec3( 0.0 ); vStockOut = normalMatrix * mat3( instanceMatrix ) * vec3( 0.0, 0.0, 1.0 );
if ( aKind.x > ${FORM_NAMES.length - 0.5} ) {
  vec3 eye = ( inverse( modelMatrix * instanceMatrix ) * vec4( cameraPosition, 1.0 ) ).xyz;
  vStockEye = vec3( eye.x + 0.5, eye.y, - eye.z ) * aCount.xyz;
}`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\nuniform sampler2D uForms;\nuniform vec2 uSpans[ ${height} ];${SHARED}${varyings}${BOOKS_HELPED}${BOOKS_DECLARED}`,
      )
      .replace('#include <color_fragment>', PAINTED)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix( 0.95, mix( 0.95, 0.22, vStockBody.a ), stockThere );')
      .replace(
        '#include <normal_fragment_maps>',
        `vec3 stockUp = normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz - normal * dot( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, normal ) + vec3( 0.0, 1e-4, 0.0 ) );
if ( vStockKind.x > ${FORM_NAMES.length - 0.5} ) { // books look out of the shelf's front, whichever side of the block one sees them by
  vec3 stockOut = normalize( vStockOut );
  normal = normalize( cross( stockUp, stockOut ) * stockBent.x + normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) * stockBent.y + stockOut * stockBent.z );
} else normal = normalize( cross( stockUp, normal ) * stockBent.x + stockUp * stockBent.y + normal * stockBent.z );`,
      );
  };
  material.customProgramCacheKey = () => 'goods in rows';
  return material;
}

/**
 * The material of the shapes near by.
 *
 * @param {Record<string, { value: unknown }>} shared The same.
 * @returns {THREE.MeshStandardMaterial}
 */
export function goodMaterial(shared) {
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
/**
 * A block one long each way: x across its middle, y up from its foot, z back from its front. Nobody sees its back or its underside.
 *
 * @returns {{ position: Float32Array, normal: Float32Array, index: number[] }}
 */
export function rowBox() {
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
