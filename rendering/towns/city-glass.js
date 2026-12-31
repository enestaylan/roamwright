/**
 * The windows of a town of today: every pane shows a furnished room that has no geometry, with curtains or blinds of its own, and
 * mirrors the sky over the houses opposite. By night some are alight. The panes come from `CityFaces` with a `ROOM` for a surface.
 *
 * ```js
 * const glassUniforms = cityGlassUniforms(cityUniforms(), texture), // the sky the panes mirror
 *   windows = createCityGlass(glassUniforms),
 *   clear = createCityGlass(glassUniforms, { clear: true }); // the same panes when the rooms themselves are drawn
 * glassUniforms.uAwake.value = awakeAt(21.5); // how many rooms are alight at half past nine
 * ```
 *
 * @level part
 * @need windows with a furnished room behind each, for a town of today
 * @module
 */

import { FRONT_STEPS, ROOM } from '../../geometry/builder/city-surface.js';
import { GOODS_KINDS } from '../../geometry/towns/shop-trades.js';
import { screenLightRead } from '../light/screen-light-read.js';
import { farFront, isFront } from './city-far-front-shader.js';
import { backLight } from './city-material.js';
import { layTownShade, sunShadeRead } from './city-sun-shade-read.js';
import { shopDazzle } from './city-shop-dazzle-shader.js';
import { shopGoods } from './city-shop-shader.js';
import { paneVertex } from './city-surface-shader.js';
import { streetHeightFragment } from './street-heights.js';
import { mappedRoom } from '../materials/interior-mapping.js';
import { createProjectedMaterial, projectedVaryings } from '../materials/surface-projection.js';

const MOST = 25.5; // metres: `ROOM_MOST` of geometry/towns/city-window.js
const is = name => `kind == ${ROOM[name]}`;

const glassDeclarations = /* glsl */ `
uniform sampler2D uDetail, uSkyMap;
uniform vec3 uDaylight, uFacing, uSkylight, uCovered;
uniform float uSkyLevel, uWet, uNight, uRooms, uHour, uPlain;
${streetHeightFragment}${sunShadeRead}uniform vec2 uAwake; uniform vec3 uFacingSun;
varying vec4 vPaint; varying vec2 vAlong; varying vec2 vSeen; flat varying vec2 vMade;
float paneHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float boxAt(vec2 p, vec2 low, vec2 high) { vec2 a = step(low, p) * step(p, high); return a.x * a.y; }
// the coat on the glass of a tower: clear, green, bronze or grey
vec3 coated(float h) { return h < 0.4 ? vec3(0.84, 0.95, 1.0) : h < 0.68 ? vec3(0.66, 0.86, 0.82) : h < 0.77 ? vec3(0.8, 0.71, 0.6) : vec3(0.56, 0.62, 0.68); }
`;

const declarations = /* glsl */ `${glassDeclarations}${shopGoods}${shopDazzle}vec4 paneSolid; // a curtain wall's panel or bar between its panes: its colour, and how much of the pixel it covers
`;

// A room by daylight and lamplight. In reach: cell (which room), h (where the eye's ray meets its box, 0 to 1 each way), tt and tm (how
// far that is), d, o and p (the ray, its start and the place on the wall, in rooms). Across grows to the left, as the box is seen.
const shade = /* glsl */ `
  int kind = int(vMade.x + 0.5); float seed = floor(vMade.y + 0.5);
  vec2 who = cell + seed * vec2(1.0, 7.0); float a = paneHash(who), b = paneHash(who + 19.3), c = paneHash(who + 47.7), e = paneHash(who + 71.1);
  bool works = ${is('office')} || ${is('school')} || ${is('curtain')} || ${is('lobby')} || ${is('store')};
  // whoever is in goes from room to room, so a window is dark for a while and lit again; the people of one storey of an office stay late
  // together and leave together, and a few lamps burn all night
  float turn = works ? fract(uHour * (0.16 + 0.1 * paneHash(vec2(cell.y, seed + 5.0))) + mix(c, paneHash(vec2(cell.y, seed + 3.0)), 0.75)) : fract(uHour * (0.3 + 0.55 * a) + c);
  float awake = ${is('shop')} || ${is('lobby')} ? 1.0 : step(turn, works ? uAwake.y : uAwake.x), lit = mix(works ? 0.05 + step(0.8, c) * 0.2 : step(0.86, c) * 0.4, awake, uNight);
  float shut = smoothstep(0.0, 0.3, uHour - 23.0 - 0.8 * paneHash(vec2(seed, 5.0))) * (1.0 - smoothstep(30.0, 31.0, uHour)) + 1.0 - smoothstep(6.0, 7.0, uHour); // a hall is dark from closing till morning
  if (${is('shop')} || ${is('lobby')}) lit = ${is('shop')} ? mix(0.5, 1.0, uNight) : mix(0.22, 1.0, uNight);
  if (${is('stair')}) lit = mix(0.15, 0.7, uNight);
  if (${is('store')}) lit = max(lit, uNight * step(0.45, paneHash(vec2(seed, 3.0)))); // on the ground floor somebody closes up yet, or a lamp is left on
  if (${is('school')}) lit = mix(step(0.5, c) * 0.5, awake, uNight); // a lesson is held by lamplight at noon too
  if (${is('hall')}) lit = mix(0.12, 1.0, uNight) * mix(1.0, 0.14, shut); // full of light all evening, until it is shut
  lit *= mix(1.0, lampSeen(), step(0.02, uNight));
  bool side = tm == tt.x, flat_ = tm == tt.y, back = tm == tt.z;
  vec3 warm = works ? (${is('lobby')} || ${is('store')} ? vec3(1.0, 0.84, 0.62) : officeLamp(paneHash(vec2(seed, cell.y)))) : mix(vec3(1.0, 0.66, 0.36), vec3(1.0, 0.84, 0.62), e);
  bool watches = (${is('home')}) && e > 0.94; // by nothing but the light of a screen
  // no two rooms have the same lamps, which tells by night, when a window is nothing but its light
  if (${is('home')} || ${is('office')} || ${is('school')} || ${is('curtain')}) warm *= mix(1.0, 0.22 + 1.15 * e * e + 0.25 * b, uNight);
  if (watches) { warm = vec3(0.42, 0.5, 0.66); lit *= 0.7; }
  vec3 paper = works ? mix(vec3(0.62, 0.63, 0.62), vec3(0.5, 0.52, 0.55), b) : mix(mix(vec3(0.62, 0.55, 0.44), vec3(0.45, 0.52, 0.5), step(0.4, a)), vec3(0.6, 0.42, 0.34), step(0.8, a));
  if (${is('school')}) paper = mix(vec3(0.72, 0.7, 0.64), vec3(0.6, 0.64, 0.64), b);
  if (${is('shop')}) paper = mix(vec3(0.42, 0.37, 0.3), vec3(0.2, 0.23, 0.25), step(0.55, a));
  if (${is('lobby')}) paper = mix(vec3(0.3, 0.27, 0.23), vec3(0.2, 0.2, 0.21), step(0.5, b));
  bool loud = ${is('shop')} && uDazzle > 0.5 && uPlain < 0.5; vec3 shine = vec3(0.0);
  if (loud) { warm = mix(vec3(1.0, 0.9, 0.76), vec3(0.92, 0.97, 1.0), step(0.6, e)); lit *= mix(1.15, 1.9, uNight); paper = c < 0.45 ? wareHue(b) * 0.9 : c < 0.8 ? vec3(0.7, 0.69, 0.66) : vec3(0.06, 0.06, 0.07); }
  vec3 colour = paper; float glow = 0.0;
  vec3 m = h * ROOM; // metres
  float away = length(vL - cameraPosition), px = away * 0.0011; // metres that a pixel covers in the room
  int trade = int(mod(seed, ${GOODS_KINDS.toFixed(1)}) + 0.5); float own = b; // a shop numbers its room by its goods (windowNumber in shop-trades.js)
  // what hangs at the glass is known first: of the room behind a drawn curtain nothing is worked out
  vec2 g = fract(p); vec3 cloth = vPaint.rgb; float hung = 0.0, thin = 0.0;
  if (${is('home')}) {
    float open = abs(g.x - 0.5), fold = 0.72 + 0.28 * sin(g.x * ROOM.x * 38.0 + 3.0 * sin(g.y * 5.0));
    if (a < 0.16) { hung = 1.0; thin = 0.55; } // nets all over
    else if (a < 0.52) hung = step(0.09 + 0.12 * b, open);
    else if (a < 0.8) { hung = step(1.0 - (0.2 + 0.55 * b * b), g.y); fold = 1.0; } // a blind part of the way down
    cloth *= mix(1.0, fold, 0.75);
  } else if (${is('school')}) {
    // by turns a roller blind of pale cloth, slats hung across the window, slats pushed to one side, and nothing: each room as whoever sits there left it
    float low = 1.0 - 0.9 * e * e; vec3 linen = mix(vec3(0.74, 0.69, 0.57), vec3(0.6, 0.63, 0.63), step(0.55, c));
    if (b < 0.34) { hung = step(low, g.y); cloth = linen * (0.94 + 0.06 * sin(g.x * ROOM.x * 9.0)); thin = 0.1; }
    else if (b < 0.6) { hung = step(low, g.y); float slat = abs(fract(g.y * ROOM.y / 0.045) - 0.5) * 2.0; cloth = mix(vec3(0.6), mix(vec3(0.42), vec3(0.78), slat), fine); thin = 0.28; }
    else if (b < 0.76) { hung = step(g.x, 0.22 + 0.5 * a); float strip = abs(fract(g.x * ROOM.x / 0.11) - 0.5) * 2.0; cloth = linen * mix(0.86, mix(0.62, 1.0, strip), fine); thin = 0.12; }
  } else if (${is('office')} || ${is('curtain')}) {
    // each pane has its own blind, whatever room it belongs to, and most of a storey's are alike
    float panes = ${is('curtain')} ? 2.0 : ROOM.x > 5.0 ? 4.0 : 1.0; vec2 pane = vec2(floor(p.x * panes), cell.y) + seed * 1.7;
    hung = step(blindFoot(mix(paneHash(pane), paneHash(vec2(cell.y, seed + 4.0)), 0.25)), g.y); float slat = abs(fract(g.y * ROOM.y / 0.05) - 0.5) * 2.0; cloth = mix(vec3(0.3, 0.3, 0.29), vec3(0.22), slat * fine) * (${is('curtain')} ? 0.55 : 1.0); thin = 0.12;
  }
  bool isDrawn = hung > 0.5 && thin == 0.0;
  // what stands in the room comes first, flat shapes at two depths: where one is met the wall behind it is not worked out
  // the shelves of a shop are long to work out: that is done in one place, once it is known which of them the ray meets
  bool met = false, asks = false; vec3 shelf = vec3(0.0);
  for (int i = 0; i < 2 && uPlain < 0.5 && !isDrawn; i++) {
    float deep = (${is('shop')} ? (i == 0 ? 0.5 : 2.7) : (i == 0 ? 0.9 + a : 2.4 + b)) / ROOM.z, far = deep / d.z;
    if (far >= tm) continue;
    vec2 at = (vec2(o.xy) + d.xy * far) * ROOM.xy; vec3 thing = vec3(0.0); float there = 0.0;
    if (${is('home')}) {
      if (i == 0 && b > 0.35) { // a plant in its pot on the sill side
        vec2 l = (at - vec2(ROOM.x * (0.3 + 0.4 * e), 0.95)); float r = length(l * vec2(1.0, 0.8)), leaf = step(r, 0.24 + 0.14 * sin(atan(l.y, l.x) * 9.0 + a * 9.0));
        there = max(leaf * step(-0.1, l.y), boxAt(l, vec2(-0.12, -0.3), vec2(0.12, -0.06))); thing = l.y > -0.06 ? vec3(0.07, 0.15, 0.05) : vec3(0.4, 0.18, 0.1);
      } else { // a sofa or a table, and a lamp by it
        float sofa = boxAt(at, vec2(ROOM.x * 0.2, 0.0), vec2(ROOM.x * 0.2 + 1.9, 0.82)); there = sofa; thing = mix(vec3(0.3, 0.12, 0.1), vec3(0.16, 0.2, 0.24), step(0.5, c));
        vec2 l = at - vec2(ROOM.x * 0.2 + 2.15, 1.4); float hood = step(abs(l.y), 0.16) * step(abs(l.x), 0.24 - 0.5 * (l.y + 0.16)), stem = step(abs(l.x), 0.015) * step(l.y, 0.0);
        if (hood + stem > 0.0) { there = 1.0; thing = vec3(0.65, 0.55, 0.4); glow = max(glow, hood * lit * 3.2); }
      }
    } else if (${is('office')} || ${is('school')} || ${is('curtain')}) {
      vec2 desk = vec2(mod(at.x + a * 1.6, 1.7), at.y); there = max(boxAt(desk, vec2(0.05, 0.68), vec2(1.55, 0.76)), max(boxAt(desk, vec2(0.5, 0.86), vec2(1.1, 1.24)), boxAt(desk, vec2(0.62, 0.0), vec2(0.98, 0.66))));
      thing = desk.y > 0.8 ? vec3(0.03) : desk.y > 0.67 ? vec3(0.5, 0.42, 0.32) : vec3(0.06, 0.07, 0.09);
      if (desk.y > 0.88 && desk.y < 1.22 && paneHash(floor((at.xx + a * 1.6) / 1.7) + who) > 0.55) glow = max(glow, there * 0.6 * lit);
    } else if (${is('shop')}) {
      if (i == 0) { there = loud ? loudShow(at, trade, own, px, thing) : show(at, trade, own, px, thing); if (loud && there > 0.5) shine = thing * 0.35; }
      else { // a low stand of shelves in the middle of the floor, open at both ends, a few things on its top
        float x = at.x - ROOM.x * 0.5, low = step(abs(x), ROOM.x * 0.5 - 1.15) * step(at.y, 1.24); there = low; thing = vec3(0.36, 0.31, 0.25); if (low > 0.5 && at.y <= 1.2) { shelf = vec3(at + vec2(20.0, 0.0), own + 0.17); asks = true; }
      }
    } else if (${is('lobby')}) { there = i == 1 ? boxAt(at, vec2(ROOM.x * 0.35, 0.0), vec2(ROOM.x * 0.35 + 3.4, 1.1)) : step(abs(mod(at.x + b * 3.0, 5.2) - 2.6), 0.24); thing = i == 1 ? (at.y > 1.05 ? vec3(0.3, 0.28, 0.25) : vec3(0.1, 0.075, 0.055) * (0.8 + 0.4 * step(0.5, fract(at.x * 2.2)))) : vec3(0.24, 0.23, 0.21) * (0.6 + 0.4 * smoothstep(-0.24, 0.24, mod(at.x + b * 3.0, 5.2) - 2.6)); }
    if (there > 0.5) { colour = thing; h = o + d * far; flat_ = false; met = true; break; }
  }
  if (met) {
    // the wall is hidden
  } else if (flat_) {
    if (d.y < 0.0) colour = ${is('shop')} || ${is('lobby')} ? vec3(0.34, 0.31, 0.28) * (0.85 + 0.3 * mod(floor(m.x / 0.6) + floor(m.z / 0.6), 2.0)) : works ? vec3(0.17, 0.19, 0.22) : vec3(0.27, 0.16, 0.09);
    else {
      colour = vec3(0.7);
      vec2 grid = abs(fract(vec2(m.x / 2.4, m.z / 1.8)) - 0.5); if (works || ${is('shop')}) glow = step(grid.x, 0.24) * step(grid.y, ${is('shop')} ? 0.05 : 0.07) * lit * 7.0;
      else if (!watches) glow = (1.0 - smoothstep(0.14, 0.2, length(m.xz - vec2(ROOM.x * 0.5, 2.0)))) * lit * 5.0;
    }
  } else if (uPlain > 0.5 || isDrawn) {
    // a wall in its own colour
  } else if (back) {
    if (${is('home')}) {
      // a door, pictures, a shelf of books
      float door = boxAt(m.xy, vec2(ROOM.x * a * 0.6, 0.0), vec2(ROOM.x * a * 0.6 + 0.9, 2.1));
      colour = mix(colour, vec3(0.42, 0.32, 0.22) * (0.6 + b), door);
      vec2 hung = vec2(ROOM.x * (0.25 + 0.5 * b), 1.55); colour = mix(colour, vec3(a, e, c) * 0.5, boxAt(m.xy, hung - vec2(0.35, 0.28), hung + vec2(0.35, 0.28)) * (1.0 - door));
      if (e > 0.5) { float books = boxAt(m.xy, vec2(ROOM.x * 0.62, 0.3), vec2(ROOM.x * 0.62 + 1.3, 2.2)); vec2 shelf = vec2(m.x / 0.06, m.y / 0.36);
        colour = mix(colour, mix(vec3(0.2, 0.13, 0.08), vec3(paneHash(floor(shelf)), paneHash(floor(shelf) + 5.0), 0.3) * 0.5, step(0.2, fract(shelf.y))), books); }
    } else if (${is('shop')}) {
      // the counter stands before a stretch of bare wall with a picture on it, shelves to both sides
      float counter = ROOM.x * (0.25 + 0.5 * e);
      if (abs(m.x - counter) <= 0.95) { colour = mix(colour, shopHue(own, 0.5) * (0.7 + 0.3 * sin(m.x * 9.0 + 3.0 * sin(m.y * 7.0))), shopBox(vec2(m.x - counter, m.y - 1.85), vec2(0.5, 0.34), px)); glow = 0.12 * lit * smoothstep(1.4, 2.6, m.y); }
      else if (m.y < 2.02) { shelf = vec3(m.xy, own); asks = true; }
    } else if (${is('lobby')}) { // slats of wood or slabs of stone, washed with light from above
      float seam = step(0.03, abs(fract(m.x / (a > 0.4 ? 0.22 : 1.5)) - 0.5) * (a > 0.4 ? 0.22 : 1.5));
      colour = (a > 0.4 ? vec3(0.3, 0.17, 0.08) : vec3(0.4, 0.37, 0.32)) * (0.45 + 0.55 * seam); glow = 0.35 * lit * smoothstep(1.6, 0.0, ROOM.y - m.y) * seam;
      // the lifts in their stone surrounds: two leaves of steel with a dark line between
      vec2 door = vec2(abs(mod(m.x, 4.2) - 2.1), m.y); float surround = step(door.x, 0.74) * step(door.y, 2.36), leaf = step(door.x, 0.55) * step(door.y, 2.16) ;
      colour = mix(colour, vec3(0.12, 0.115, 0.11), surround); colour = mix(colour, vec3(0.2, 0.195, 0.185) * (0.75 + 0.35 * m.y / 2.2) * step(0.008 + px * 0.5, door.x), leaf); glow *= 1.0 - surround;
      if (abs(door.x - 0.66) < 0.02 && abs(m.y - 1.15) < 0.05) glow = 1.6 * lit;
    } else if (works) colour *= 1.0 - 0.45 * boxAt(vec2(fract(m.x / 3.1) * 3.1, m.y), vec2(0.4, 0.0), vec2(1.35, 2.15));
  } else if (side && ${is('shop')} && m.y < 2.02) { shelf = vec3(m.zy + vec2(d.x > 0.0 ? 40.0 : 60.0, 0.0), own); asks = true; }
  if (asks) colour = shelves(shelf.xy, trade, shelf.z, px);
  if (loud && !met && (back || side) && m.y > 2.1) { float on; vec3 picture = lightBoxes((back ? m.xy : m.zy - vec2(d.x > 0.0 ? 40.0 : 60.0, 0.0)) - vec2(0.0, 2.1), own, trade, px, on); colour = mix(colour, picture, on); shine = picture * on * 0.75; glow *= 1.0 - on; }
  // by day the light falls in at the window and is lost in the room; the lamps make up for it from above
  float depth = h.z * ROOM.z, sky = vSeen.y;
  vec3 day = uDaylight * (0.1 + 0.9 * sky) * (0.05 + 0.42 / (1.0 + depth * depth * 0.55)) * (flat_ && d.y > 0.0 ? 0.6 : 1.0);
  float hang = length((h - vec3(0.5, 0.95, 0.45)) * ROOM * vec3(0.5, 1.0, 0.5));
  vec3 lamp = warm * lit * (${is('hall')} ? 2.6 / (1.0 + 0.1 * hang * hang) : ${is('lobby')} ? mix(0.9, 1.7, uNight) / (1.0 + 0.35 * hang * hang) : works ? 0.7 : ${is('shop')} ? 0.75 : 1.5 / (1.0 + 0.6 * hang * hang)) * mix(1.0, uRooms, uNight);
  vec3 seen = colour * (day + lamp) * (0.75 + 0.25 * smoothstep(0.0, 0.12, min(min(h.x, 1.0 - h.x), min(h.y, 1.0 - h.y)))) + warm * glow * mix(0.6, 1.0, uNight) + shine * mix(0.55, 1.0, uNight);
  if (${is('store')}) seen *= mix(0.35, 0.8, uNight);
  vec3 before = cloth * (uDaylight * (0.1 + 0.9 * sky) * 0.34 + warm * lit * (0.12 + 0.42 * uNight));
  seen = mix(seen, before, hung * (1.0 - thin));
  // from afar a room is a dark hole with a little of its own colour
  seen = mix(seen, mix(seen, day * 0.16 + warm * lit * 0.24, ${is('shop')} || ${is('lobby')} ? 0.2 : ${is('school')} ? 0.5 * (1.0 - hung) : 0.6), 1.0 - fine);
  // a curtain wall: solid between the storeys, thin bars between the panes
  paneSolid = vec4(0.0);
  if (${is('curtain')}) {
    float pixel = max(fwidth(p.x) * ROOM.x, 1e-4), up = max(fwidth(p.y) * ROOM.y, 1e-4);
    float solid = 1.0 - smoothstep(-up, up, (g.y - 0.2) * ROOM.y) * smoothstep(-up, up, (0.95 - g.y) * ROOM.y);
    float bar = clamp((0.045 - abs(fract(p.x * 2.0 + 0.5) - 0.5) * ROOM.x * 0.5) / pixel + 0.5, 0.0, 1.0) * min(1.0, 0.13 / pixel), line = max(clamp((0.03 - abs(g.y - 0.2) * ROOM.y) / up + 0.5, 0.0, 1.0), clamp((0.03 - abs(g.y - 0.95) * ROOM.y) / up + 0.5, 0.0, 1.0)) * min(1.0, 0.06 / up);
    paneSolid = vec4(mix(vPaint.rgb, vec3(0.2, 0.21, 0.22), max(bar, line) * 0.7), max(solid * 0.92, max(bar, line)));
  }
  return seen;`;

// What a pane mirrors: the sky, or the houses over the way, with their own dark windows, the street below them.
const mirror = /* glsl */ `
vec3 plainMirror(vec3 ray, vec3 plain) {
  vec3 r = reflect(ray, plain), sky = textureLod(uSkyMap, vec2(atan(r.z, r.x) / 6.2831853 + 0.5, asin(clamp(abs(r.y), 0.03, 1.0)) / 3.14159265 + 0.5), 0.0).rgb * uSkyLevel * unglow(r);
  return mix(uFacing * 0.8, sky, smoothstep(-0.5, 0.35, r.y));
}
vec3 mirrored(vec3 ray, vec3 normal, vec3 plain) {
  vec3 r = reflect(ray, normal); float turn = atan(r.z, r.x), over = 1.0 - vSeen.y;
  vec3 sky = textureLod(uSkyMap, vec2(turn / 6.2831853 + 0.5, asin(clamp(abs(r.y), 0.0, 1.0)) / 3.14159265 + 0.5), 0.0).rgb * uSkyLevel * unglow(r);
  // what stands opposite looks this way: in the sun where the sun stands behind the eye, in blue shade where it stands before it
  vec3 facing = max(vec3(0.0), uFacing + uFacingSun * (max(0.0, dot(normalize(-r.xz + vec2(1e-5)), normalize(uShadeSun.xz + vec2(1e-5)))) - 0.32));
  float away = 19.0 / max(dot(r, plain), 0.3), pixel = (length(vL - cameraPosition) + away) * 0.0012; vec3 q = vL + r * away;
  float along = dot(q, vec3(plain.z, 0.0, -plain.x)), block = floor(along / 13.0), one = paneHash(vec2(block, 3.0)), up = q.y - vStreet;
  float tall = 9.0 + 34.0 * one * one; if (over > 0.05) tall = max(tall, vL.y - vStreet + 19.0 * over / sqrt(max(1.0 - over * over, 0.05)) * (0.6 + 0.4 * one));
  float house = 1.0 - smoothstep(tall - pixel, tall + pixel, up), soft = clamp(pixel * 0.8, 0.0, 1.0);
  vec2 grid = vec2(along / (2.3 + one), up / 3.4), at = fract(grid);
  float window = mix(boxAt(at, vec2(0.28, 0.25), vec2(0.72, 0.8)), 0.24, max(soft, 0.55 * smoothstep(12.0, 40.0, up)));
  vec3 kind = mix(mix(vec3(1.0, 0.96, 0.88), vec3(0.86, 0.66, 0.54), step(0.6, paneHash(vec2(block, 5.0)))), vec3(0.72, 0.75, 0.78), step(0.8, paneHash(vec2(block, 6.0))));
  vec3 wall = facing * kind * (0.6 + 0.6 * paneHash(vec2(block, 8.0))) * mix(1.0, 0.3, window) + sky * (0.12 + 0.1 * window) + vec3(1.0, 0.7, 0.4) * window * mix(step(0.72, paneHash(floor(grid))), 0.28, max(soft, 0.6)) * uNight * 0.12;
  wall = mix(facing * vec3(0.4, 0.43, 0.48), wall, smoothstep(-0.2, 0.2, up)); // the road
  // over the houses opposite stand others, paler with the air between; the sky is never seen down to the ground
  float far = 0.1 + 0.2 * paneHash(vec2(floor(turn * 7.0), 4.0)) + 0.1 * paneHash(vec2(floor(turn * 23.0), 9.0)), behind = 1.0 - smoothstep(far - 0.01, far + 0.01, r.y);
  sky = mix(sky, mix(facing * (0.85 + 0.2 * paneHash(vec2(floor(turn * 23.0), 2.0))), sky, 0.5 + 0.4 * clamp(r.y * 3.0, 0.0, 1.0)), behind);
  // who looks down on a tower sees the town below in it: roofs and streets, paler with every metre of air
  if (r.y < 0.0 && up > 0.0) { float deep = (vL.y - vStreet) / max(-r.y, 0.01); vec2 place = floor((vL.xz + r.xz * deep) / 26.0);
    vec3 below = facing * (0.45 + 0.5 * paneHash(place)); sky = mix(below, textureLod(uSkyMap, vec2(turn / 6.2831853 + 0.5, 0.51), 0.0).rgb * uSkyLevel * unglow(r), 1.0 - exp(-deep / 1500.0)); }
  vec3 seen = mix(sky, wall, house);
  if (vL.y - vStreet < 13.0) {
    // the trees along the kerb
    vec3 t = vL + r * (3.4 / max(dot(r, plain), 0.09)); float s = dot(t, vec3(plain.z, 0.0, -plain.x)) / 9.0, id = floor(s), size = paneHash(vec2(id, 12.0));
    vec2 l = vec2((fract(s) - 0.5) * 9.0, t.y - vStreet - 6.2) / vec2(2.9, 2.6); vec4 leaves = texture2D(uDetail, vec2(l.x * 0.31 + id * 0.37, l.y * 0.29));
    float crown = smoothstep(1.0, 0.86, length(l) + (leaves.r - 0.5) * 0.9 + (leaves.g - 0.5) * 0.35) * step(0.3, size), trunk = step(abs(l.x), 0.05) * step(l.y, 0.0) * step(0.3, size);
    seen = mix(seen, facing * mix(vec3(0.16, 0.22, 0.07), vec3(0.6, 0.78, 0.24), smoothstep(0.35, 0.8, leaves.g * 0.6 + leaves.b * 0.4) * (0.6 + 0.4 * l.y)), crown); seen = mix(seen, facing * 0.4, trunk * (1.0 - crown));
  }
  return seen;
}`;

const PLAIN_MIRROR = [700, 1000]; // metres between which a pane goes over from a true mirror to a plain one

// The reflection belongs to the pane. It keeps its tilt and its view across the street as a room takes the place of its picture.
const reflection = /* glsl */ `
    // no two panes hang quite true, and old glass is not flat
    vec2 id = ${is('curtain')} ? floor(vec2(vAlong.x / (vSeen.x * ${(MOST / 2).toFixed(2)}), vAlong.y / (vPaint.a * ${MOST.toFixed(1)}))) : vec2(floor(vAlong.y / 1.3), 0.0);
    float loose = ${is('curtain')} ? 0.004 : ${is('office')} || ${is('school')} ? 0.004 : ${is('home')} ? 0.012 : 0.003; vec2 lean = vec2(paneHash(id + seed), paneHash(id + seed + 9.0)) - 0.5;
    // rolled glass is a little wavy, float glass bends only near its edges
    vec2 bow = sin(vAlong * vec2(2.1, 2.9) + seed); lean = lean * loose * 2.0 + bow * loose * (${is('home')} ? 0.5 : 0.3);
    vec3 across = vec3(plain.z, 0.0, -plain.x), normal = normalize(plain + across * lean.x + vec3(0.0, lean.y, 0.0));
    float grazing = 1.0 - clamp(-dot(ray, normal), 0.0, 1.0), least = ${is('curtain')} ? 0.5 : ${is('office')} ? 0.26 : ${is('school')} ? 0.16 : ${is('lobby')} ? 0.14 : 0.1;
    paneShare = least + (1.0 - least) * pow(grazing, 5.0);
    paneMirror = mirrored(ray, normal, plain) * (${is('curtain')} ? coated(paneHash(vec2(seed, 2.0))) : vec3(1.0));
    { vec3 bent = reflect(ray, normal); paneMirror += (${is('office')} || ${is('curtain')} ? 0.2 : 0.45) * screenLightAt(vL + bent * 7.0, bent); } // the screens over the way, out of focus`;

const clearPane = /* glsl */ `
  {
    int kind = int(vMade.x + 0.5); float seed = floor(vMade.y + 0.5);
    vec3 plain = normalize(vLN), ray = normalize(vL - cameraPosition), paneMirror; float paneShare;
    ${reflection}
    diffuseColor = vec4(paneMirror, paneShare);
  }`;

const paint = /* glsl */ `
  diffuseColor.rgb = vec3(0.0);
  vec3 paneLight, paneMirror; float paneShare, paneRough = 0.07;
  int kind = int(vMade.x + 0.5); float seed = floor(vMade.y + 0.5);
  vec3 plain = normalize(vLN), ray = normalize(vL - cameraPosition);
  if (${isFront}) {
    vec2 room = vec2(vSeen.x, vPaint.a) * ${MOST.toFixed(1)}, pane = floor(vAlong / room) + seed;
    float glass = frontAt(kind, seed, room, plain, ray, texture2D(uDetail, vAlong * 0.017 + seed * 0.13));
    vec3 across = vec3(plain.z, 0.0, -plain.x), normal = normalize(plain + across * (paneHash(pane) - 0.5) * 0.008 + vec3(0.0, (paneHash(pane + 9.0) - 0.5) * 0.008, 0.0));
    diffuseColor.rgb = frontWall; paneLight = frontLight * glass; paneShare = frontShare; paneRough = frontRough;
    // a kilometre off nobody tells what a pane mirrors: the sky there and the mean of what stands opposite
    float off = smoothstep(${PLAIN_MIRROR[0].toFixed(1)}, ${PLAIN_MIRROR[1].toFixed(1)}, distance(vL, cameraPosition)); vec3 seen = off < 1.0 ? mirrored(ray, normal, plain) : vec3(0.0);
    if (off > 0.0) seen = mix(seen, plainMirror(ray, plain), off);
    paneMirror = seen * glass * (kind == ${ROOM.front + FRONT_STEPS * FRONT_STEPS - 1} ? coated(paneHash(vec2(mod(seed, 64.0), 2.0))) : vec3(1.0));
  } else {
    float pixel = max(max(fwidth(vAlong.x), fwidth(vAlong.y)), 1e-4), steep = 1.0 - smoothstep(0.35, 0.8, abs(plain.y));
    paneLight = steep > 0.0 ? roomBehind(1.0 - smoothstep(${is('shop')} || ${is('lobby')} ? 0.025 : 0.01, ${is('shop')} || ${is('lobby')} ? 0.12 : 0.05, pixel), normalize(vNormal)) * steep : vec3(0.0);
    ${reflection}
    vec4 wave = texture2D(uDetail, vAlong * 0.31 + seed * 0.13);
    // dust and the marks of rain
    float dirt = (0.05 + 0.09 * smoothstep(0.45, 0.8, wave.g * 0.4 + wave.r * 0.6)) * (${is('home')} || ${is('stair')} || ${is('store')} ? 1.0 : 0.4) * (1.0 - 0.6 * uWet);
    diffuseColor.rgb = vec3(0.4, 0.38, 0.34) * dirt; paneLight *= 1.0 - dirt;
    if (${is('rail')}) { paneLight = vPaint.rgb * uDaylight * (0.12 + 0.25 * vSeen.y); paneShare = max(paneShare, 0.2); }
    if (${is('curtain')}) { diffuseColor.rgb = mix(diffuseColor.rgb, paneSolid.rgb, paneSolid.a * 0.8); paneLight *= 1.0 - paneSolid.a; paneShare *= 1.0 - 0.45 * paneSolid.a; paneRough = mix(paneRough, 0.25, paneSolid.a); }
  }`;

const LIT_ROOMS = 1.35; // times as bright as by day a lit room looks by night, unless a town says otherwise
const EVENING = 20.5; // the hour a town's night begins at
const ease = (from, to, value) => {
  const t = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const STILLEST = 4; // the hour at which the night before ends and the next day begins

/**
 * How many windows are alight at an hour.
 *
 * @param {number} hour The time, hours; past midnight 24 and over, or from 0 again.
 * @param {number[]} [out] Where to write it; a new list unless given.
 * @returns {number[]} The share of rooms alight at home, then in offices, 0 to 1: homes fill towards evening and go to bed round
 *   midnight, offices empty as they do, but for who works late and who cleans; before the sun is up the first are at breakfast, and the
 *   offices fill after them.
 */
export function awakeAt(hour, out = [0, 0]) {
  const at = ((((hour - STILLEST) % 24) + 24) % 24) + STILLEST;
  out[0] = 0.04 + 0.52 * ease(16.5, 19.5, at) * (1 - ease(21.5, 25.5, at)) + 0.34 * ease(4.8, 6.8, at) * (1 - ease(7.2, 9, at));
  out[1] = 0.05 + (0.5 * (1 - ease(17.5, 20.5, at)) + 0.24 * (1 - ease(20.5, 24.5, at))) * ease(5.5, 9, at);
  return out;
}

/**
 * What the light of a town does to its windows, as uniforms, beside those the other materials share.
 *
 * @param {ReturnType<typeof import('./city-material.js').cityUniforms>} shared The town's (`cityUniforms`).
 * @param {import('three').Texture} sky The sky as an equirectangular picture, which the panes mirror.
 * @returns {object} `uDaylight`: the light that falls in at a window, linear; `uFacing`: the light of a house front mirrored in a pane, the mean of all, and `uFacingSun`: how
 *   much more of it a front has that looks straight to the sun;
 *   `uSkyMap`, and `uSkyLevel`, how bright it is; `uHour`: the time, hours, past midnight 24 and over; `uAwake`: the share of homes and of offices alight,
 *   0 to 1 ({@link awakeAt}); `uRooms`: how many times as bright as by day a room under its lamp looks by night; `uDazzle`: 1 where
 *   the shops show what they have as loudly as they can, 0 in a quiet street; and all of `shared`.
 */
export function cityGlassUniforms(shared, sky) {
  return {
    ...shared,
    uSkyMap: { value: sky },
    uSkyLevel: { value: 1 },
    uDaylight: { value: [0.9, 0.95, 1] },
    uFacing: { value: [0.16, 0.14, 0.12] },
    uFacingSun: { value: [0, 0, 0] },
    uHour: { value: EVENING },
    uAwake: { value: awakeAt(EVENING) },
    uRooms: { value: LIT_ROOMS },
    uDazzle: { value: 0 },
  };
}

// The text with what is known of its panes said outright, so that the card's program holds nothing of the rooms that never come.
const knowing = (text, rooms) => {
  const kinds = rooms.map(name => ROOM[name]);
  return text.replace(/\bkind (==|>=) (\d+)/g, (asked, sign, number) => {
    if (!kinds.includes(Math.min(Number(number), ROOM.front))) return 'false';
    return kinds.length === 1 && (sign === '>=' || Number(number) < ROOM.front) ? 'true' : asked;
  });
};

/**
 * Makes the material of a town's windows.
 *
 * @param {ReturnType<typeof cityGlassUniforms>} uniforms What it reads.
 * @param {object} [options]
 * @param {boolean} [options.clear=false] For a window with a real room behind it. Draw only the reflection over the room.
 * @param {boolean} [options.over=false] For panes laid on a wall without a hole, far off: drawn a hair nearer to the eye.
 * @param {(keyof typeof ROOM)[] | null} [options.rooms] The kinds of room behind these panes, by their names in `ROOM`, where no other ever comes: a program
 *   that knows the shelves of a shop is slow for every other window too, so a street's shops and its other panes are the quicker drawn apart
 *   (`facesApart`). All of them unless given.
 * @returns {import('three').MeshStandardMaterial} The material, for geometry with `aPaint`, `aAlong` and `aKind`.
 */
export function createCityGlass(uniforms, { clear = false, over = false, rooms = null } = {}) {
  const parameters = { roughness: 0.07, metalness: 0 };
  if (over) Object.assign(parameters, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  if (clear) {
    return createProjectedMaterial(
      { ...parameters, transparent: true, depthWrite: false },
      {
        cacheKey: 'city-glass-clear',
        uniforms,
        vertex: paneVertex,
        declarations: projectedVaryings + glassDeclarations + screenLightRead + mirror,
        color: clearPane,
        finish(shader) {
          // What stands opposite is already lit. A second sky from the scene would hide the room.
          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            'outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>',
          );
        },
      },
    );
  }
  const room = mappedRoom({
    dimensions: `vSeen.x * ${MOST.toFixed(1)}, vPaint.a * ${MOST.toFixed(1)}, 5.5`,
    place: `vec2(vSeen.x * ${MOST.toFixed(1)} - vAlong.x, vAlong.y)`,
    shade,
  });
  return createProjectedMaterial(parameters, {
    cacheKey: ['city-glass', ...(rooms ?? [])].join(' '),
    uniforms,
    vertex: paneVertex,
    declarations: projectedVaryings + declarations + screenLightRead,
    color: paint,
    finish(shader) {
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', `${farFront}\n${room}\n${mirror}\nvoid main() {`)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = paneRough;')
        // a scene's own surroundings know no street: what a pane mirrors is worked out above, and theirs would lay a white sky over it
        .replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>\nreflectedLight.indirectSpecular = vec3(0.0); ${layTownShade('vL', 'normalize(vLN)')} ${backLight('vSeen.y')}`,
        )
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += mix(paneLight, paneMirror, paneShare);');
      if (rooms) shader.fragmentShader = knowing(shader.fragmentShader, rooms);
    },
  });
}
