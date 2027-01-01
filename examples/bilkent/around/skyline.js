/**
 * Bearings across Ankara from the hill. Both heights are relative to the square. The sight is the top of the landmark
 * on the surrounding relief, or the roof line of a quarter. The eye is above the campus, well inside its border.
 * @module
 */
import { addressSlug } from 'roamwright/runtime/pages/place-addresses.js';

const SKYLINE = [
  {
    name: 'Atakule',
    eye: [318, 102, 78],
    fov: 12,
    sight: [9143, 147, -1903],
    desc: 'Look east across the valley to the round head of Atakule on the Çankaya ridge.',
    text: 'Above the pines on the eastern slope, a slender concrete shaft carries a broad observation deck. The glass dome above the deck gives Atakule its distinctive outline against the sky.',
  },
  {
    name: 'Kocatepe Camii',
    called: 'Kocatepe Mosque',
    eye: [215, 116, -163],
    fov: 14,
    sight: [9322, -70, -5650],
    desc: 'Look northeast across the hills towards the four minarets of Kocatepe Mosque.',
    text: 'The main dome rises above a cascade of smaller domes. From Bilkent the mosque lies beyond the wooded hills of the Middle East Technical University, deep in the city haze.',
  },
  {
    name: 'Ahmet Hamdi Akseki Camii',
    called: 'Ahmet Hamdi Akseki Mosque',
    eye: [260, 88, -535],
    fov: 19,
    sight: [1182, -117, -4152],
    desc: 'Look north across the valley towards the mosque beside Eskişehir Road.',
    text: 'Four narrow minarets flank a low dome near the junction where the road from Bilkent meets the highway. From the campus they stand against the buildings on the far side of the valley.',
  },
  {
    name: 'Ankara Bilkent Şehir Hastanesi',
    called: 'Ankara Bilkent City Hospital',
    eye: [77, 92, -708],
    fov: 21,
    sight: [684, -134, -3533],
    desc: 'Look north over the staff houses towards the pale wings of Bilkent City Hospital.',
    text: 'The hospital occupies a broad stretch of lower ground between the university and Eskişehir Road. Long pale blocks stand side by side, with taller buildings along the highway beyond them.',
  },
  {
    name: 'Söğütözü',
    radius: 450,
    eye: [286, 104, -418],
    fov: 28,
    sight: [3936, -12, -4851],
    desc: 'Look northeast to the towers of Söğütözü along the road into Ankara.',
    text: 'The towers rise in a close group above the lower buildings along Eskişehir Road. The contrast with the open hillside below Bilkent is especially clear in the evening as the windows light up.',
  },
  {
    // The southern ridge hides even the hilltop from the usual height over the campus.
    name: 'Ahlatlıbel',
    eye: [150, 465, -60],
    fov: 42,
    sight: [-372, 176, 3789],
    desc: 'Look south over the car park and dormitories to the ridge at Ahlatlıbel.',
    text: 'The land climbs to the south of the university. The red roofs and dark trees of the campus give way to patches of tawny grass and lines of young pines on the higher slopes.',
  },
  {
    // From both western lookouts the near ridge must fall below the roofs, not just the tallest blocks.
    name: 'Çayyolu',
    radius: 380,
    eye: [-193, 195, 255],
    fov: 33,
    sight: [-5582, -112, -1359],
    desc: 'Look west past the wooded hills of Beytepe towards Çayyolu.',
    text: 'Past the pine belt on the western edge of the campus the ground drops towards the neighbourhoods of western Ankara. The roofs of Çayyolu stretch along the far slopes.',
  },
  {
    name: 'Ümitköy',
    radius: 380,
    eye: [-288, 215, -405],
    fov: 36,
    sight: [-3969, -78, -2711],
    desc: 'Look northwest across the pines towards Ümitköy on the western approach to Ankara.',
    text: 'The blocks of Ümitköy stand south of Eskişehir Road. From the western edge of the university the highway runs across the view, with higher buildings marking the route into the city.',
  },
];

/** In the distant quarters it takes several blocks together to make the roof line. */
export const QUARTERS = SKYLINE.filter(row => row.radius).map(({ sight: [x, , z], radius }) => ({ x, z, radius }));

/** Names on the skyline. Only the lookout over the campus has an address. */
export const SIGHTS = SKYLINE.map(({ name, called, eye: [x, , z], sight, desc }) => ({
  name,
  ...(called && { called }),
  x,
  z,
  sight,
  desc,
  kind: 'landmark',
}));

/** The same view for a visit by map, search or address and for the photograph of the place. */
export const LOOKOUTS = SKYLINE.map(({ name, eye, sight, fov }) => ({
  name: addressSlug(name),
  place: name,
  fly: true,
  level: 0,
  eye,
  look: sight,
  hour: 10,
  fov,
}));

/** Descriptions for the pages of the views, at their usual addresses. */
export const SKYLINE_PAGES = SKYLINE.map(({ name, called, desc, text }) => ({
  slug: addressSlug(called ?? name),
  name: called ?? name,
  ...(called && { native: name }),
  title: `${called ?? name} from Bilkent University in 3D`,
  description: desc,
  text: [text],
}));
