/**
 * Draws the books of a shelf on the one block that stands for them (`shelveBooks`, geometry/props/shelved-books.js): each look is followed past the edge of the block into the shelf, to the back,
 * the pages or the cover it meets there, or on through a gap. Uneven tops, leaning ends, piles and bookends are so right from every side, at eight corners a shelf, and nothing changes as one
 * comes near. Far off, where a book is smaller than a dot, their colours run together.
 *
 * ```js
 * const books = createBookRows();
 * books.valuesOf({ books: shelveBooks({ wide: 0.8 }), colors: BOOK_CLOTHS, deep: 0.17, gloss: 0.3 }); // what the block's corners carry
 * ```
 *
 * @level matter
 * @module
 */
import * as THREE from 'three';
import { BOOK_CLOTHS, BOOK_TAPES, bookTapes, clothsOf, LYING } from '../../geometry/props/shelved-books.js';

const { many, long, cloths, bins } = BOOK_TAPES,
  PALETTES = 48, // how many worlds' sets of colours there is room for
  MOST = 256, // books in one long row
  float = value => value.toFixed(5);

/** The uniforms, and the walk of a look into the shelf. `stockBooks` gives false where it meets nothing. */
export const BOOKS_DECLARED = /* glsl */ `
uniform highp sampler2D uBookEnds, uBookRows, uBookCloths;
struct StockBook { float t; int face; int n; vec2 at; float away; };
int bookAt( float x, int tape ) {
  float b = clamp( x, 0.0, ${float(long - 0.001)} ) * ${float(bins / long)};
  vec4 bin = texelFetch( uBookEnds, ivec2( int( b ), tape ), 0 );
  return int( bin.r * 255.0 + 0.5 ) + ( fract( b ) >= bin.g * 1.0039 ? 1 : 0 );
}
// Along the books between two places of the long row, their feet at zero. The way is not one long: t counts in it.
void walkBooks( vec3 from, vec3 way, float low, float high, float room, float deep, int tape, inout StockBook best ) {
  float t = 0.0;
  int face = from.z < 1e-5 ? 0 : 1;
  if ( from.x < low || from.x > high ) {
    if ( ( from.x < low ) == ( way.x <= 0.0 ) ) return;
    t = ( ( from.x < low ? low : high ) - from.x ) / way.x;
    face = 2;
  }
  vec3 on = from + way * t;
  if ( on.z > deep || on.y < 0.0 ) return;
  int n = bookAt( clamp( on.x, low + 1e-4, high - 1e-4 ), tape );
  for ( int i = 0; i < 7; i ++ ) {
    if ( t >= best.t ) return;
    vec4 book = texelFetch( uBookRows, ivec2( n, tape ), 0 );
    float tall = min( book.z, room );
    on = from + way * t;
    if ( on.y <= tall && tall > 0.0 ) {
      best = StockBook( t, face, n, face == 0 ? vec2( ( on.x - book.x ) / ( book.y - book.x ), on.y ) : on.zy, on.z );
      return;
    }
    float over = tall > 0.0 && way.y < 0.0 ? ( tall - from.y ) / way.y : 1e6;
    float next = abs( way.x ) > 1e-6 ? ( ( way.x > 0.0 ? book.y : book.x ) - from.x ) / way.x : 1e6;
    float back = way.z > 1e-6 ? ( deep - from.z ) / way.z : 1e6;
    if ( over <= next && over <= back ) {
      if ( over >= best.t ) return;
      on = from + way * over;
      best = StockBook( over, 1, n, vec2( ( on.x - book.x ) / ( book.y - book.x ), on.z ), on.z );
      return;
    }
    if ( back <= next || from.y + way.y * next < 0.0 ) return;
    t = next + 1e-6;
    n += way.x > 0.0 ? 1 : -1;
    if ( from.x + way.x * t < low || from.x + way.x * t > high || n < 0 ) return;
    face = 2;
  }
}
vec3 bookCloth( int cloth, float palette ) { return texelFetch( uBookCloths, ivec2( cloth, int( palette + 0.5 ) ), 0 ).rgb; }
// pixel: metres one dot is wide. kind: tape, palette, start of the row. told: how far they stand, how much the last lean, what those stand off, how much of the row there is. more: share of labels, whether a bookend stands
bool stockBooks( vec3 at, float pixel, vec3 room, vec3 kind, vec4 told, vec2 more, out vec3 colour, out vec3 bent ) {
  int tape = int( kind.x + 0.5 );
  vec3 way = at - vStockEye;
  float far = smoothstep( 0.3, 1.0, pixel / 0.026 );
  bent = vec3( 0.0, 0.0, 1.0 );
  StockBook hit = StockBook( 1e5, -1, 0, vec2( 0.0 ), 0.0 );
  vec3 from = vec3( at.x + kind.z, at.y, at.z );
  walkBooks( from, way, kind.z, kind.z + told.x, room.y, room.z, tape, hit );
  if ( told.y > 0.0 && told.w > told.x ) // the leaning ones stand upright in a frame that leans with them
    walkBooks( from + vec3( told.y * at.y - told.z, 0.0, 0.0 ), way + vec3( told.y * way.y, 0.0, 0.0 ), kind.z + told.x, kind.z + told.w, room.y, room.z, tape, hit );
  if ( told.y < 0.0 ) { // a pile: its front, its top or its left end
    vec3 low = vec3( told.w + 0.006, 0.0, 0.0 ), high = vec3( told.w + 0.006 + told.z, - told.y * ${float(LYING)}, room.z * 0.92 );
    vec3 safe = mix( way, vec3( 1e-6 ), lessThan( abs( way ), vec3( 1e-6 ) ) ), a = ( low - at ) / safe, b = ( high - at ) / safe;
    vec3 near = min( a, b ), past = max( a, b );
    float t = max( max( near.x, near.y ), max( near.z, 0.0 ) );
    if ( t < min( past.x, min( past.y, past.z ) ) && t < hit.t ) {
      vec3 on = at + way * t;
      float layer = min( floor( on.y / ${float(LYING)} ), - told.y - 1.0 ), up = on.y / ${float(LYING)} - layer;
      int first = bookAt( kind.z + 1e-4, tape );
      vec4 book = texelFetch( uBookRows, ivec2( first + int( layer ) * 3, tape ), 0 );
      vec3 cloth = bookCloth( int( mod( book.w, 64.0 ) ), kind.y );
      bool top = near.y >= max( near.x, near.z ) && t > 0.0;
      float side = min( up, 1.0 - up );
      colour = top ? cloth * 0.86 : near.x > near.z && t > 0.0 && side > 0.1 ? vec3( 0.66, 0.62, 0.52 ) : cloth * ( 0.7 + 0.3 * smoothstep( 0.0, 0.12, side ) );
      bent = top ? vec3( 0.0, 1.0, 0.0 ) : vec3( 0.0, ( up - 0.5 ) * 0.7, 0.9 );
      return true;
    }
  }
  if ( hit.face < 0 ) return false;
  vec4 book = texelFetch( uBookRows, ivec2( hit.n, tape ), 0 );
  float dress = mod( book.w, 64.0 ), print = fract( floor( book.w / 64.0 ) / 256.0 ), wide = book.y - book.x, label = floor( book.w / 16384.0 ) / 255.0;
  float tall = min( book.z, room.y );
  vec3 cloth = bookCloth( int( dress + 0.5 ), kind.y );
  float bright = dot( cloth, vec3( 0.3, 0.6, 0.1 ) );
  if ( hit.face == 0 ) {
    vec2 on = hit.at;
    float side = min( on.x, 1.0 - on.x ) * wide, spot = max( pixel, 1e-4 );
    colour = cloth;
    vec3 ink = bright > 0.3 ? cloth * 0.22 : mix( vec3( 0.82, 0.76, 0.6 ), vec3( 0.86 ), step( 0.5, print ) );
    // its name down its back, its maker's mark at the foot, and here and there a band or a title on a ground of its own
    float share = on.y / tall, crisp = 1.0 - smoothstep( 0.0016, 0.0045, spot );
    float ground = step( 0.72, print ) * step( 0.62, share ) * step( share, 0.62 + 0.24 * fract( print * 17.0 ) );
    colour = mix( colour, mix( cloth * 0.45, vec3( 0.75, 0.7, 0.58 ), step( bright, 0.3 ) ), ground * 0.8 );
    float begins = 0.3 + 0.12 * fract( print * 7.0 ), ends = 0.72 + 0.2 * fract( print * 13.0 ), band = smoothstep( 0.0, 0.0005 + spot, wide * 0.24 - abs( on.x - 0.5 ) * wide );
    float letter = step( 0.42, bookChance( vec2( floor( on.y / 0.0023 ), print * 91.0 + floor( ( on.x - 0.5 ) * wide / 0.0021 ) ) ) ) * step( 0.16, bookChance( vec2( floor( on.y / 0.024 ), print * 37.0 ) ) );
    float written = band * step( begins, share ) * step( share, ends ) * mix( 0.5, letter, crisp ) * step( 0.012, wide );
    colour = mix( colour, ink, written * mix( 0.3, 0.72, crisp ) * ( 1.0 - ground * step( 0.3, bright ) ) );
    if ( label < more.x ) { // what the library stuck on it
      float low = 0.012 + 0.008 * fract( print * 5.0 ), edge = smoothstep( 0.0, spot, on.y - low ) * smoothstep( 0.0, spot, low + 0.034 - on.y ) * smoothstep( 0.0, spot, min( wide, 0.026 ) * 0.5 - abs( on.x - 0.5 ) * wide );
      float line = fract( ( on.y - low ) / 0.0085 ), typed = step( 0.35, line ) * step( line, 0.75 ) * step( 0.35, bookChance( vec2( floor( on.x * wide / 0.0016 ), floor( ( on.y - low ) / 0.0085 ) + print * 53.0 ) ) );
      colour = mix( colour, vec3( 0.86, 0.85, 0.81 ) * ( 1.0 - 0.6 * mix( 0.2, typed, crisp ) * step( abs( on.x - 0.5 ) * wide, 0.0095 ) ), edge );
    }
    // its back is round, a groove along each side, and between two books one looks into the dark
    float bowed = ( on.x - 0.5 ) * 2.0;
    colour *= 1.0 - 0.3 * bowed * bowed * bowed * bowed - 0.55 * bookLine( side, 0.0007, spot );
    colour *= 0.86 + 0.14 * fract( print * 23.0 );
    bent = normalize( vec3( bowed * 0.55, 0.0, 1.0 ) );
  } else if ( hit.face == 1 ) {
    float side = min( hit.at.x, 1.0 - hit.at.x ) * wide;
    bool isPages = side > 0.0022 && hit.at.y > 0.004;
    colour = ( isPages ? vec3( 0.72, 0.68, 0.57 ) * ( 0.86 + 0.14 * bookChance( vec2( floor( hit.at.x * 60.0 ), print * 71.0 ) ) ) : cloth ) * ( 1.0 - 0.6 * smoothstep( 0.0, room.z, hit.away ) );
    bent = vec3( 0.0, 1.0, 0.0 );
  } else {
    bool isHeld = more.y > 0.5 && way.x < 0.0 && at.y + way.y * hit.t < 0.15 && at.x + way.x * hit.t > told.x - 0.001;
    colour = ( isHeld ? vec3( 0.022, 0.023, 0.025 ) : cloth ) * ( 0.8 - 0.4 * smoothstep( 0.0, room.z, hit.away ) );
    bent = vec3( - sign( way.x ), 0.0, 0.0 );
  }
  if ( far > 0.0 ) { // no single book is seen any more: a hand's breadth of them is of one shade, and still farther all are
    vec2 lots = floor( vec2( at.x, 0.0 ) / 0.085 );
    vec3 mean = bookCloth( ${cloths}, kind.y ), lot = bookCloth( int( bookChance( lots + kind.xz * 13.7 ) * ${cloths - 0.01} ), kind.y );
    vec3 together = mix( mean, lot, 0.4 * ( 1.0 - smoothstep( 0.35, 1.0, pixel / 0.085 ) ) ) * 0.8;
    float brim = hit.face == 0 ? 1.0 : 0.45;
    colour = mix( colour, together * brim, far );
    bent = normalize( mix( bent, vec3( 0.0, 0.0, 1.0 ), far ) );
  }
  colour *= 1.0 - 0.3 * smoothstep( 0.55, 1.0, at.y / room.y ) * step( 0.5, vStockFace.z );
  return true;
}`;

/** Two small helpers of the walk: a number from nought to one for a place, and how much of a dot a dark line covers. */
export const BOOKS_HELPED = /* glsl */ `
float bookChance( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * vec3( 0.1031, 0.1030, 0.0973 ) ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
float bookLine( float e, float wide, float pixel ) { return clamp( ( wide - e ) / max( pixel, 1e-4 ) + 0.5, 0.0, 1.0 ); }`;

const still = (data, width, height, type) => {
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, type);
  texture.needsUpdate = true; // read by the texel: no filter, no smaller pictures of it
  return texture;
};

// Which book is at a place of a long row: for each bin the one at its left end, and where in it that one ends.
function endsTexture() {
  const data = new Uint8Array(bins * many * 4),
    each = long / bins;
  bookTapes().forEach((books, tape) => {
    let n = 0;
    for (let i = 0; i < bins; i++) {
      while (n + 1 < books.length && books[n].x1 <= i * each) n++;
      const ends = (books[n].x1 - i * each) / each;
      data.set([n, ends < 1 ? Math.min(254, Math.max(0, Math.round(ends * 254))) : 255, 0, 255], (tape * bins + i) * 4);
    }
  });
  return still(data, bins, many, THREE.UnsignedByteType);
}

// Each book: its two sides and its height, metres, and in one number its cloth (64), its print (256) and its label (256).
function rowsTexture() {
  const data = new Float32Array(MOST * many * 4);
  bookTapes().forEach((books, tape) =>
    books.forEach(({ x0, x1, high, cloth, label, print }, n) =>
      data.set([x0, x1, high, cloth + 64 * (Math.floor(print * 255.9) + 256 * Math.floor(label * 254))], (tape * MOST + n) * 4),
    ),
  );
  return still(data, MOST, many, THREE.FloatType);
}

/**
 * Makes what all shelves of books of a page share.
 *
 * @returns {{ uniforms: object, valuesOf: (row: { books: import('../../geometry/props/shelved-books.js').ShelvedBooks, colors?: number[], deep: number, gloss: number }) => { kind: number[], count: number[], body: number[], lid: number[] }, dispose: () => void }}
 *   `valuesOf` tells what the corners of a row's block carry beside its form, and throws where more sets of colours are used than there is room for.
 */
export function createBookRows() {
  const colours = new Float32Array((cloths + 1) * PALETTES * 4),
    sheet = still(colours, cloths + 1, PALETTES, THREE.FloatType),
    uniforms = { uBookEnds: { value: endsTexture() }, uBookRows: { value: rowsTexture() }, uBookCloths: { value: sheet } },
    known = new Map();
  const paletteOf = colors => {
    const key = colors.join();
    if (known.has(key)) return known.get(key);
    const at = known.size,
      list = clothsOf(colors);
    if (at === PALETTES) throw new RangeError(`The books of a page have at most ${PALETTES} sets of colours.`);
    known.set(key, at);
    const mean = [0, 1, 2].map(axis => list.reduce((sum, colour) => sum + colour[axis], 0) / list.length);
    [...list, mean].forEach((colour, i) => colours.set([...colour, 1], (at * (cloths + 1) + i) * 4));
    sheet.needsUpdate = true;
    return at;
  };
  return {
    uniforms,
    valuesOf: ({ books: { tape, start, up, lean, jump, end, high, wide, labels, held }, colors = BOOK_CLOTHS, deep, gloss }) => ({
      kind: [tape, paletteOf(colors), start],
      count: [wide, high, deep],
      body: [up, lean, jump, gloss],
      lid: [end, labels, held ? 1 : 0, 1],
    }),
    dispose: () => Object.values(uniforms).forEach(({ value }) => value.dispose()),
  };
}
