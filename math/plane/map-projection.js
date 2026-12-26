/**
 * Places on the globe to metres of a world and back. A world is flat and a map's data is in degrees, so a flat sheet is laid
 * against the globe at one place, the world's origin, and everything near it is measured on that sheet.
 *
 * The sheet is a transverse Mercator projection about the origin's own meridian, on the WGS84 ellipsoid (the one satellite
 * positions and open map data use). Angles are true everywhere on it: a street corner of 90 degrees stays one. Lengths are true
 * along the origin's meridian and grow to the east and the west of it, by the share `x² / 2R²` (R the globe's radius):
 *
 * | Metres east or west of the origin | Too long by      |
 * | --------------------------------- | ---------------- |
 * | 1 km                              | 0.01 mm a km     |
 * | 10 km                             | 1.2 mm a km      |
 * | 50 km                             | 3 cm a km        |
 * | 100 km                            | 12 cm a km       |
 *
 * There and back again gives the same place to well under a millimetre within a few hundred kilometres. What the sheet does not
 * show is that the globe falls away under it: 8 m at 10 km and, by the square of the distance, 785 m at 100 km. Heights are taken
 * as they are given, over the sea.
 *
 * @level matter
 * @module
 */

const EQUATOR = 6378137, // the WGS84 ellipsoid: its radius at the equator, metres,
  FLATTENING = 1 / 298.257223563; // and how much shorter it is from pole to pole
const DEGREE = Math.PI / 180;

const THIRD = FLATTENING / (2 - FLATTENING), // the ellipsoid's third flattening, which the series below run in
  ECCENTRICITY = Math.sqrt(FLATTENING * (2 - FLATTENING)),
  RECTIFYING = (EQUATOR / (1 + THIRD)) * (1 + THIRD ** 2 / 4 + THIRD ** 4 / 64); // the radius of a circle as long round as a meridian
// Krüger's series to the third power of the flattening: from the conformal sphere to the sheet, back, and from the sphere's latitude to the globe's
const TO_SHEET = [
    THIRD / 2 - (2 / 3) * THIRD ** 2 + (5 / 16) * THIRD ** 3,
    (13 / 48) * THIRD ** 2 - (3 / 5) * THIRD ** 3,
    (61 / 240) * THIRD ** 3,
  ],
  FROM_SHEET = [
    THIRD / 2 - (2 / 3) * THIRD ** 2 + (37 / 96) * THIRD ** 3,
    (1 / 48) * THIRD ** 2 + (1 / 15) * THIRD ** 3,
    (17 / 480) * THIRD ** 3,
  ];

const conformal = latitude => {
  const sine = Math.sin(latitude);
  return Math.sinh(Math.atanh(sine) - ECCENTRICITY * Math.atanh(ECCENTRICITY * sine)); // the tangent of the sphere's latitude
};

/**
 * A flat sheet of metres about one place on the globe.
 *
 * @param {object} origin The place that becomes the world's origin: take the middle of what will be shown.
 * @param {number} origin.longitude Degrees east.
 * @param {number} origin.latitude Degrees north, between -85 and 85.
 * @returns {{ toWorld: (longitude: number, latitude: number) => [number, number], toGlobe: (x: number, z: number) => [number, number], stretchAt: (x: number) => number }}
 *   `toWorld` gives metres `[x, z]`, X to the east and Z to the south (north is -Z, as on a map seen from above);
 *   `toGlobe` gives `[longitude, latitude]` in degrees; `stretchAt` how many metres of the sheet one true metre takes `x`
 *   metres east or west of the origin (1 at the origin).
 * @throws {RangeError} For an origin that is no place on the globe, or too near a pole.
 */
export function createMapProjection({ longitude: originLongitude, latitude: originLatitude }) {
  if (!Number.isFinite(originLongitude) || !(Math.abs(originLatitude) <= 85))
    throw new RangeError('createMapProjection: the origin needs a longitude and a latitude between -85 and 85 degrees');
  const northOf = latitude => project(latitude, 0)[1],
    middle = northOf(originLatitude * DEGREE);

  // Metres east of the origin's meridian and north of the equator, for a latitude and an angle from that meridian in radians.
  function project(latitude, angle) {
    const tangent = conformal(latitude),
      along = Math.atan2(tangent, Math.cos(angle)),
      across = Math.asinh(Math.sin(angle) / Math.hypot(tangent, Math.cos(angle)));
    let north = along,
      east = across;
    TO_SHEET.forEach((term, i) => {
      const turns = 2 * (i + 1);
      north += term * Math.sin(turns * along) * Math.cosh(turns * across);
      east += term * Math.cos(turns * along) * Math.sinh(turns * across);
    });
    return [RECTIFYING * east, RECTIFYING * north];
  }

  function toWorld(longitude, latitude) {
    const turn = ((((longitude - originLongitude + 180) % 360) + 360) % 360) - 180, // the short way round, over the date line too
      [east, north] = project(latitude * DEGREE, turn * DEGREE);
    return [east, middle - north];
  }

  function toGlobe(x, z) {
    const sheetNorth = (middle - z) / RECTIFYING,
      sheetEast = x / RECTIFYING;
    let along = sheetNorth,
      across = sheetEast;
    FROM_SHEET.forEach((term, i) => {
      const turns = 2 * (i + 1);
      along -= term * Math.sin(turns * sheetNorth) * Math.cosh(turns * sheetEast);
      across -= term * Math.cos(turns * sheetNorth) * Math.sinh(turns * sheetEast);
    });
    const wanted = Math.sin(along) / Math.hypot(Math.sinh(across), Math.cos(along));
    let latitude = Math.atan(wanted);
    // the globe's latitude whose conformal one this is: each turn leaves a two-hundredth of the error before it
    for (let i = 0; i < 6; i++) latitude += (Math.atan(wanted) - Math.atan(conformal(latitude))) * 1.003;
    const longitude = originLongitude + Math.atan2(Math.sinh(across), Math.cos(along)) / DEGREE;
    return [((((longitude + 180) % 360) + 360) % 360) - 180, latitude / DEGREE];
  }

  return { toWorld, toGlobe, stretchAt: x => 1 + (x / EQUATOR) ** 2 / 2 };
}
