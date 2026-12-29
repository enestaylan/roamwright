/**
 * The text of the panes' shader for a whole front seen from afar (`frontKind`, geometry/towns/city-far-front.js): the wall and all its windows on one
 * face. The edges of the windows are worked out as the share of a pixel that they cover, so nothing trembles however small they are; a room's own light goes over
 * into the mean of all as rooms grow smaller than a pixel.
 *
 * @level matter
 * @module
 */
import { FRONT_STEPS, ROOM } from '../../geometry/builder/city-surface.js';

const LAST = (FRONT_STEPS - 1).toFixed(1);

/** Whether a pane is a whole front: a shader's test of its `kind`. */
export const isFront = `kind >= ${ROOM.front}`;

/**
 * The function `frontAt(kind, seed, room, normal, plain, ray)`, which gives how much of the pixel is glass and sets `frontWall`, what the wall between throws
 * back, `frontLight`, the light that comes out of the windows, and `frontShare`, how much of what they mirror is seen.
 */
export const farFront = /* glsl */ `
// how far up its window a blind ends: most are up, the rest stop at a few heights
float blindFoot(float h) { return h < 0.56 ? 1.1 : h < 0.76 ? 0.8 : h < 0.9 ? 0.55 : h < 0.97 ? 0.3 : 0.0; }
// the lamps of an office: amber, white, or cold
// how much of a lamp the eye sees beside the daylight there is
float lampSeen() { return 1.0 / (1.0 + 4.0 * dot(uDaylight, vec3(0.21, 0.72, 0.07))); }
vec3 officeLamp(float h) { return h < 0.5 ? vec3(1.0, 0.72, 0.43) : h < 0.8 ? vec3(1.0, 0.86, 0.68) : vec3(0.88, 0.95, 1.0); }
vec3 frontWall, frontLight; float frontShare, frontRough;
// how much of a pixel w wide lies in the stretch from low to high of a row of cells
float rowCover(float x, float w, float low, float high) {
  vec2 e = vec2(x - w * 0.5, x + w * 0.5), full = floor(e) * (high - low) + clamp(fract(e) - low, 0.0, high - low);
  return clamp((full.y - full.x) / w, 0.0, 1.0);
}
float frontAt(int kind, float seed, vec2 room, vec3 plain, vec3 ray, vec4 cloud) {
  int size = kind - ${ROOM.front}; float across = float(size % ${FRONT_STEPS}) / ${LAST}, up = float(size / ${FRONT_STEPS}) / ${LAST};
  bool sheet = across > 0.97 && up > 0.97, band = across > 0.97, works = seed > 127.5; float own = mod(seed, 64.0), piers = step(63.5, mod(seed, 128.0));
  vec2 p = vAlong / room, w = clamp(fwidth(p), 1e-4, 8.0), cell = floor(p), g = p - cell;
  float foot = sheet ? 0.2 : (1.0 - up) * 0.62, head = sheet ? 0.95 : foot + up, bar = (sheet ? 0.055 : 0.05) / room.x;
  float wide = sheet ? rowCover(p.x * 2.0, w.x * 2.0, bar * 2.0, 1.0 - bar * 2.0) : band ? rowCover(p.x, w.x, bar, 1.0 - bar) : rowCover(p.x, w.x, 0.5 - across * 0.5, 0.5 + across * 0.5);
  float high = rowCover(p.y, w.y, foot, head), glass = wide * high, soft = smoothstep(0.3, 1.0, max(w.x, w.y));
  // behind the windows: offices are lit by the part of a storey, homes by the room
  float floor_ = paneHash(vec2(cell.y, own + 3.0)); vec2 who = (works ? vec2(floor(cell.x / (3.0 + 6.0 * floor_) + paneHash(vec2(cell.y, own))), cell.y) : cell) + own * vec2(3.0, 7.0);
  float a = paneHash(who), b = paneHash(cell + own * 5.0 + 19.3), c = paneHash(cell + own * 5.0 + 47.7), sky = vSeen.y;
  // a storey of an office is lit from end to end or dark, but for a room or two
  float turn = works ? fract(uHour * 0.2 + mix(a, floor_, 0.72)) : fract(uHour * (0.3 + 0.55 * a) + c);
  float share = works ? uAwake.y : uAwake.x, on = mix(step(turn, share), share, soft), hung = mix(step(blindFoot(b), (g.y - foot) / up), 0.14, soft);
  vec3 day = uDaylight * (0.1 + 0.9 * sky), warm = mix(works ? officeLamp(paneHash(vec2(cell.y, own + 11.0)) * 0.7 + a * 0.3) : mix(vec3(1.0, 0.6, 0.3), vec3(1.0, 0.82, 0.58), b), vec3(1.0, 0.76, 0.5), soft);
  frontLight = day * (0.035 + 0.02 * b + 0.13 * hung) + warm * on * mix(0.05, (works ? 0.5 : 0.6) * (0.35 + 1.0 * c * c), uNight) * (1.0 + 1.6 * soft * uNight) * lampSeen() * (1.0 - 0.45 * hung) * mix(mix(0.45, 1.3, clamp((g.y - foot) / up, 0.0, 1.0)), 0.9, soft); // brightest under its ceiling
  // a window sits in its wall: its head lies in shade
  if (!sheet) frontLight *= 1.0 - 0.5 * (1.0 - soft) * smoothstep(head - 0.16 * up, head, g.y);
  float graze = 1.0 - clamp(-dot(ray, plain), 0.0, 1.0), least = sheet ? 0.55 : works ? 0.24 : 0.17;
  frontShare = least + (1.0 - least) * pow(graze, 5.0); frontRough = mix(0.86, 0.08, glass);
  // the wall: clouded, streaked down from the sills; between piers it lies back and is darker
  float streak = texture2D(uDetail, vec2(vAlong.x * 0.11 + own * 0.17, vAlong.y * 0.004)).g;
  frontWall = vPaint.rgb * (0.82 + 0.26 * cloud.r) * (0.93 + 0.14 * streak);
  if (sheet) frontWall = mix(frontWall, vec3(0.2, 0.21, 0.22), 0.4 * (1.0 - wide));
  else if (band) frontWall = mix(frontWall, vec3(0.09), high * (1.0 - wide));
  else frontWall *= mix(1.0, mix(0.94, 0.5, piers), wide);
  frontWall *= 1.0 - glass;
  return glass;
}
`;
