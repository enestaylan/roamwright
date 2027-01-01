/**
 * What the world's pages tell of the campus and of each place on it that people look for: `scripts/place-pages.mjs` puts these words on the
 * page at that place's address, which its `slug` is, and its picture, taken from the view that `place.js` has of it, beside them. Every other place has a page too, by its name alone.
 *
 * What is told of a building is what can be seen of it; nothing is told of courses, hours or people, which change.
 * @module
 */
import { SKYLINE_PAGES } from './around/skyline.js';
import { CREDITS, LAWNS, ROADS, WATERS, WOODS } from './data/map.js';
import { HOUSES } from './data/houses.js';
import { CITY_HOUSES } from './data/plain-houses.js';
import { GREEN_PAGES } from './green/pages.js';
import { STAFF_ROWS } from './data/staff-houses.js';

const UNIVERSITY = {
  '@type': 'CollegeOrUniversity',
  name: 'Bilkent University',
  alternateName: ['Bilkent Üniversitesi', 'İhsan Doğramacı Bilkent Üniversitesi'],
  url: 'https://w3.bilkent.edu.tr/',
  sameAs: ['https://en.wikipedia.org/wiki/Bilkent_University'],
  address: { '@type': 'PostalAddress', addressLocality: 'Ankara', addressCountry: 'TR' },
};

/** The places people look for; the first is the one the visit opens at. */
const PLACES = [
  {
    slug: 'ihsan-dogramaci-statue',
    name: 'İhsan Doğramacı Statue',
    native: 'İhsan Doğramacı Heykeli',
    title: 'İhsan Doğramacı statue, Bilkent University, in 3D',
    description:
      'The bronze statue of Bilkent’s founder on the main square: who made it, what its plinth says, and a 3D walk round it in your browser.',
    text: [
      'The founder of the university stands in bronze in the middle of the main campus, on the square between the library stairs and the pool. He faces north, towards the library, in a suit and round glasses, with his right hand resting on a pillar of books.',
      'The figure is the work of the Azerbaijani sculptor Omar Eldarov. It was a gift of Heydar Aliyev, then president of Azerbaijan, and the date cut into the red-brown granite plinth is 26 June 2002. With its plinth it is close to five metres tall.',
      'For most students this is the middle of the map: the place to wait for somebody, and the place where graduates have their picture taken in June. The visit to the 3D campus begins here, a few steps from the plinth.',
    ],
  },
  {
    slug: 'main-square',
    name: 'Main Square',
    native: 'Ana Meydan',
    title: 'Bilkent main square and its pool in 3D',
    description:
      'Fan-laid setts, copper maples, a long pool and the founder’s statue: walk Bilkent’s main square in 3D, among students, at any hour of the day.',
    text: [
      'The main square is the level heart of a campus built on a slope. Its floor is laid in fans of grey setts between bands of rose granite; globe lamps and brown benches stand along its edges, and a wall of cedars and spruces closes it to the road.',
      'Behind the statue lies the pool, and behind the pool a raised terrace with four copper maples, dark red from spring to autumn. Broad steps lead north from the square down to the library; to the south the ground climbs past the science fountain towards the food court.',
      'In the 3D campus the square is quiet while lectures run and fills within half a minute when they end. Turn the clock to late afternoon and the pale walls of the faculties round it take the colour of the sun.',
    ],
  },
  {
    slug: 'library',
    name: 'Bilkent Library',
    native: 'Kütüphane',
    title: 'Bilkent University Library in 3D, main campus',
    description:
      'Two buildings with a street of stairs between them, at the foot of the main square: walk up to the Bilkent University Library in 3D in your browser.',
    text: [
      'The library is two buildings with a street of stairs between them. A Block, the older one, has a round drum of four stacked galleries and square corner towers; B Block beside it is lower, with walls folded like a screen on its south side.',
      'A glazed bridge on white ribs joins the two above the passage, and under it a curved wall of small wooden panes holds the main door. The passage steps down to the north in short flights with long landings between them, with benches under the vault.',
      'It lies at the foot of the stairs from the main square, so that the founder’s statue looks straight at it. Follow the passage to the oak doors under the bridge. Step into the entrance hall and go up one floor to cross to B Block.',
    ],
  },
  ...GREEN_PAGES,
  {
    slug: 'faculty-of-science',
    name: 'Faculty of Science',
    native: 'Fen Fakültesi (SA, SB)',
    title: 'Bilkent Faculty of Science: SA, SB and the fountain in 3D',
    description:
      'The concave front of SA, the stepped cubes of SB and the science fountain in its bowl of steps: Bilkent’s Faculty of Science to walk through in 3D.',
    text: [
      'The Faculty of Science has two main buildings south of the square. SB is a group of stepped pale cubes with a curved canopy flying out towards the square on tall travertine columns; nine broad steps climb to its door.',
      'SA answers it with a concave front over a colonnade of paired square columns. The colonnade runs on past the building as a free curved screen, and before it lies the science fountain: a round bowl with rows of stone seats rising about it, the best place on the campus to sit in the sun between two lectures.',
      'Both buildings can be entered in the 3D campus: corridors, lecture rooms with their benches, laboratories and offices are where they are in the real ones, as far as pictures and plans tell.',
    ],
  },
  {
    slug: 'ab',
    name: 'AB',
    native: 'AB Binası',
    title: 'The AB building at Bilkent University in 3D',
    description:
      'Enter AB on Bilkent’s main campus in Ankara. Explore five floors of offices and seminar rooms near the nanotechnology research centres.',
    text: [
      'Look for the letters AB on the east side. Three steps lead under the canopy and into a hall that runs across the building.',
      'Straight ahead, a lift and a stair connect all five floors. The corridors to either side end in daylight. On the first two floors, look for the seminar rooms near the landing.',
      'The interior is a reconstruction based on photographs of nearby university buildings. The arrangement of rooms is approximate.',
    ],
  },
  {
    slug: 'sn',
    name: 'SN',
    native: 'SN Binası',
    title: 'The SN building at Bilkent University in 3D',
    description:
      'Step inside SN, the small two-storey science building south of SA on Bilkent’s main campus. See its laboratories, offices and seminar room in 3D.',
    text: [
      'SN is the narrow, pale building on the walk behind SA. It has two floors under a flat roof, and its door faces the walk.',
      'The hall takes up the whole front of the house. From there a corridor runs along the west windows, past the laboratories on the ground floor. Take the stair for the seminar room and the offices.',
      'The interior is a reconstruction based on photographs of nearby university buildings. The arrangement of rooms is approximate.',
    ],
  },
  {
    slug: 'sl',
    name: 'SL',
    native: 'SL Binası',
    title: 'The SL building at Bilkent University in 3D',
    description:
      'Walk through SL, the long science building south of SA at Bilkent University, with its physics and chemistry laboratories, classrooms and computers in 3D.',
    text: [
      'SL lies beside SN, behind SA. Steps lead up to the main door. A second door is near the east end, where the path from SA meets the wall.',
      'A long corridor joins the two. The large rooms are on its south side: benches with sockets for physics, islands with sinks and glassware for chemistry, and a classroom with long rows of desks. Upstairs there is a computer room.',
      'The interior is a reconstruction based on photographs of nearby university buildings. The arrangement of rooms is approximate.',
    ],
  },
  {
    slug: 'nanotam',
    name: 'NANOTAM',
    native: 'Nanoteknoloji Araştırma Merkezi',
    title: 'NANOTAM at Bilkent University in 3D',
    description:
      'See Bilkent’s Nanotechnology Research Center from the west entrance, then follow the garden path below its red window bands.',
    text: [
      'The red letters of NANOTAM run down a cream tower beside the west entrance. Six steps lead up from the lavender beds to a glass door. Above it, a narrow strip of glass rises almost to the roof.',
      'The hillside hides two floors from the road. From the garden on the other side you can count all five. Red sunshades project over long rows of windows between the tiled towers.',
      'The doors stay closed in the 3D campus. For a closer look at the lower floors, take the garden walk from UNAM.',
    ],
  },
  {
    slug: 'unam-su',
    name: 'UNAM (SU)',
    native: 'Ulusal Nanoteknoloji Araştırma Merkezi',
    title: 'UNAM, the SU building at Bilkent University in 3D',
    description:
      'Find the terracotta stair tower, the covered walk and the garden paths around Bilkent’s National Nanotechnology Research Center.',
    text: [
      'From the car park, look for the red letters on the low canopy. They mark the entrance to UNAM, the SU building on Bilkent’s main campus. A pair of small windows on each landing gives away the staircase in the terracotta tower beside it.',
      'Narrow tiled piers divide the long rows of windows. The white top floor projects beyond them and casts a shadow across the wall.',
      'In the 3D campus you can follow the covered walk past the tower or cross the garden towards NANOTAM. The research building itself is closed to visitors.',
    ],
  },
  {
    slug: 'faculty-of-law',
    name: 'Faculty of Law',
    native: 'Hukuk Fakültesi (B)',
    title: 'Bilkent Faculty of Law (B Building) in 3D',
    description:
      'B Building closes the main square to the west with a half-round end of tall windows. See Bilkent’s Faculty of Law in 3D and step inside.',
    text: [
      'B Building stands on the west side of the main square and houses the Faculty of Law. It shows the square a half-round end of tall, even windows between flat piers, with the winter garden of a café at its foot.',
      'Its long sides are pale travertine and grey-beige render. The piers carry fields of small square holes, and the windows stand in upright sets two storeys high under a low, dark red roof. Birches grow along the wall.',
      'The main entrance faces the Faculty of Science. From the square, walk between the parasols and through the glass door into the winter garden. The stairs beyond the pastry counter lead up to the café on the main floor.',
    ],
  },
  {
    slug: 'faculty-of-economics',
    name: 'Economics, Administrative and Social Sciences',
    native: 'İktisadi, İdari ve Sosyal Bilimler Fakültesi (A, H) and İşletme Fakültesi (MA)',
    title: 'Bilkent economics and business buildings (A, H, MA) in 3D',
    description:
      'The largest building of the main campus: A, H and MA with their courts and prow-shaped bays, for economics, social sciences and business, in 3D.',
    text: [
      'The largest block of the main campus is really several buildings grown together round courts. A and H, dark olive-brown and aubergine-grey with pale bands under their windows, belong to the Faculty of Economics, Administrative and Social Sciences; MA, in travertine and glass, to the Faculty of Business Administration.',
      'The most used way in is on the west side, in the corner where A meets the lecture block. The paved ground before it is one of the best-known meeting places of the university: students simply call it “İktisat önü”, in front of Economics.',
      'On the avenue to the east the building pushes out bays shaped like the prow of a ship, and MA has a tall porch on a single round column. The 3D campus lets you in by either door.',
    ],
  },
  {
    slug: 'faculty-of-education',
    name: 'Faculty of Education',
    native: 'Eğitim Fakültesi (G)',
    title: 'Bilkent Faculty of Education (G Building) in 3D',
    description:
      'Two dark towers, a deep eave and creepers at the corners: Bilkent’s Faculty of Education, G Building, to walk round and to enter in 3D.',
    text: [
      'G Building lies east of the main square and is home to the Faculty of Education. Its walls are grey-brown roughcast with paler panels under dark ribbon windows, broken every few metres by a chamfered bay, and a deep eave shades the top floor.',
      'The main entrance is on the north side: six travertine steps lead to a porch between two dark towers. A second broad flight, with a café beside it, faces the avenue to the east, and on the south side a door opens on a small court with ivy and café tables.',
      'In the 3D campus every one of these doors can be used, and the corridors behind them lead from one to the other as they should.',
    ],
  },
  {
    slug: 'faculty-of-engineering',
    name: 'Faculty of Engineering',
    native: 'Mühendislik Fakültesi (EA, EB, EE)',
    title: 'Bilkent Faculty of Engineering: EA, EB and EE in 3D',
    description:
      'EE behind its full-height glass portal, EB with the Mithat Çoruh lecture hall, EA in long pale balconies: Bilkent Engineering to explore in 3D.',
    text: [
      'The engineering buildings stand at the north end of the main campus, below the library. EE, for electrical and electronics engineering, is a cube of travertine that one enters through a portal as high as the building itself, with blue-grey glass and white double doors at the back of it.',
      'EB, its neighbour, turns blind travertine walls under a coat of creeper to the road; the Mithat Çoruh lecture hall is inside, with an entrance of its own up four marble steps. EA next to it rises to eight storeys behind long bands of pale balconies.',
      'In the 3D campus you can fly over the three to see how they sit on the hillside, then go in by the portal and find the halls, lecture rooms and laboratories.',
    ],
  },
  {
    slug: 'art-design-and-architecture',
    name: 'Art, Design and Architecture',
    native: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi (FA, FB, FC, FD, FF)',
    title: 'Bilkent Art, Design and Architecture (F buildings) in 3D',
    description:
      'A round loggia on tall thin columns and a court of columns that carry nothing: Bilkent’s art, design and architecture buildings, FA to FF, in 3D.',
    text: [
      'The Faculty of Art, Design and Architecture fills the southern, highest part of the main campus with five buildings, FA, FB, FC, FD and FF. FF is the largest: in the corner of its two wings curved steps lead up through a round loggia on tall, thin columns to the door.',
      'The smaller four stand about a paved court where eight round columns of pinkish stone rise in a grid and carry nothing at all, a piece of architecture for its own sake. Their walls are cream and pale yellow, with glazed corners that let the studios be seen from outside.',
      'Walk up the promenade from the science fountain in the 3D campus and the court opens on your left.',
    ],
  },
  {
    slug: 'rectorate',
    name: 'Rectorate',
    native: 'Rektörlük (EA)',
    title: 'Bilkent University Rectorate (EA Building) in 3D',
    description:
      'Eight storeys of long pale balconies above a deep concrete porch: the rectorate of Bilkent University, seen and entered in a 3D campus.',
    text: [
      'The university is run from EA, the tallest building of the academic campus: eight storeys on the slope north of the library, drawn in long bands of cream balconies with a projecting pier every few metres.',
      'A deep brown concrete canopy spans the road before it, so that cars set down under a roof. Four dark steps lead to a pair of revolving doors, and two white flagpoles stand beside them. Sumac and ash trees grow round the building.',
      'From the upper floors, and from the air in the 3D campus, one sees over the library roofs to the main square and the faculties on their hill.',
    ],
  },
  {
    slug: 'food-court',
    name: 'Food Court and Bookshop',
    native: 'Yemek Alanı, Kitabevi',
    title: 'Bilkent food court and bookshop, main campus, in 3D',
    description:
      'A long shed with a terrace of parasols at the top of the promenade: the food court and bookshop of Bilkent’s main campus, to walk into in 3D.',
    text: [
      'At the top of the promenade a long, low shed with a metal roof on white posts holds the food court. Wide grey steps lead up to its glazed doors, and its terrace is full of tables under parasols as soon as the weather allows.',
      'Older students know the place by other names: it was Speed for many years, and “Speed önü”, in front of Speed, is still where people say they will meet. The students’ centre and the bookshop share the north end of the building.',
      'In the 3D campus the doors open on red armchairs, round tables and a line of counters, busiest at noon.',
    ],
  },
  {
    slug: 'marmara-canteen',
    name: 'Marmara Canteen',
    native: 'Marmara Yemekhanesi',
    title: 'Marmara canteen (Yemekhane), Bilkent, in 3D',
    description:
      'Honey-coloured travertine, two sunken glass walls and long tables inside: the Marmara canteen of Bilkent University in a walkable 3D campus.',
    text: [
      'The big students’ canteen stands beside the library, across a path lined with stone planters and box trees clipped into spirals. It is a long building of two storeys, faced with courses of honey-coloured travertine and lit by narrow upright windows in groups.',
      'Its two entrances are glass walls sunk between stone piers on the west side. The southern one is level with the path; the northern one is reached by five dark steps, for the ground falls that way.',
      'Go in at noon in the 3D campus: there is a queue with trays, and nearly every table is taken.',
    ],
  },
  {
    slug: 'sports-hall',
    name: 'Main Sports Hall',
    native: 'Merkez Spor Salonu',
    title: 'Bilkent main sports hall (Merkez Spor Salonu) in 3D',
    description:
      'Yellow panels under a broad orange eave, a court before a stand of red and yellow seats and a conditioning room behind glass: Bilkent’s main sports hall in 3D.',
    text: [
      'The sports hall of the main campus is easy to find: it is the one with yellow panels between tall, dark windows and a broad orange eave above them. It stands on the promenade between the science buildings and the food court.',
      'A straight outside stair climbs to the upper door, the conditioning room and the top of the stand; the lower doors, at street level, lead to the changing rooms, the court and the tennis tables that stand under the rows of seats. There is one court, marked for basketball, volleyball and badminton.',
      'In the 3D campus you may walk on to the court, or come in at the top of the stand and go down between the seats, as the spectators do.',
    ],
  },
  {
    slug: 'starbucks',
    name: 'Starbucks by the lights',
    native: 'Bilkent Park Starbucks',
    title: 'Starbucks by the lights, Bilkent, Ankara, in 3D',
    description:
      'The coffee house that stands alone at the lights of Bilkent Park: a round hall with a stove, a veranda and two gardens, to walk into in 3D.',
    text: [
      'Most coffee shops of this quarter are rooms in a mall. This one is a house of its own, low and eight-sided under a roof of terracotta tiles, among cedars and pines where the drive of the Bilkent Park estate leaves the avenue. A timber ramp with black rails leads up to its veranda.',
      'Inside, eight white columns stand in a ring under a glass lantern, with a stove clad in stone in the middle and tan sofas round it. The ceiling is of dark boards between white beams; the counter follows the bend of the wall under a green bulkhead, with cakes behind glass at one end.',
      'There is a garden before the house, under green parasols, and a quieter one of white pebbles behind it, closed by a clipped hedge. In the 3D campus it is a flight of two kilometres from the main square; step in by either glass door and find a seat.',
    ],
  },
  {
    slug: 'ankuva-shopping-center',
    name: 'Ankuva Shopping Center',
    native: 'Ankuva AVM',
    title: 'Ankuva Shopping Center and Rollhouse in Bilkent, Ankara, in 3D',
    description:
      'Step through the green arch at Ankuva, follow the gallery past the jeweller’s windows and take the lift down to the bowling lanes at Rollhouse.',
    text: [
      'Ankuva stands just west of Bilkent Center. From the restaurant terraces, look for the white letters on the green arch below the Rollhouse sign. The glass doors behind it open onto a passage to the shopping hall.',
      'Two rows of steel columns run the length of the hall. Between them, dark squares set into the pale floor tiles lead past the cafés. Take an escalator up to the gallery and follow the glass rail to the jeweller’s windows at the far end. From here you can look back along the ribs of the vaulted roof.',
      'In the 3D model, the stairs and lift on the north side lead down to Rollhouse. Walk past the lounge to the bowling lanes. A doorway just beyond the end of the seating area leads to the billiard tables.',
    ],
  },
  {
    slug: 'bilkent-center',
    name: 'Bilkent Center',
    native: 'Bilkent Center AVM',
    title: 'Bilkent Center, Ankara, in 3D: shops, market and food street',
    description:
      'The coloured glass gable, the glazed street of shops, the market, the food court and the street of restaurants at Bilkent Center, to walk into in 3D.',
    text: [
      'Bilkent Center is the shopping centre at the northern end of the university’s land, where the avenue comes down to the lights. One knows it from afar by the gable of coloured glass over its doors, red, orange, yellow, green and blue in a frame of dark steel, and by the yellow and green letters on its roof.',
      'Behind the gable lies a street under a pitched glass roof. The big market opens on its north side, with fruit, bread, cheese and fish at the back and a row of tills before the doors; shops stand along the other. A striped walk under pink and orange lights leads on to twenty more, and the food court lies at the western end.',
      'The street of restaurants to the east has water down its middle, small islands of green in it and lamps of cast iron. In the 3D campus the centre is two kilometres north of the main square: fly there, land among the benches of the court, and go in by the gable, by the restaurants, or by the moving walks that climb from the lower court.',
    ],
  },
  {
    slug: 'mayfest-lawn',
    name: 'Mayfest Lawn',
    native: 'Şenlik Çim Alanı',
    title: 'Mayfest lawn, Bilkent University, in 3D',
    description:
      'The great lawn where Bilkent holds its spring festival, with the whole campus rising behind it. Walk it or fly over it in 3D in your browser.',
    text: [
      'East of the faculties the ground opens into a lawn of about eighty by a hundred and twenty metres. For most of the year it is a place for a ball, a book or a nap; in spring the stage of Mayfest, the university’s festival, goes up on it.',
      'It is also the best place to see how the campus is built. The buildings climb the hill in steps, pale walls between dark cedars and maples, from the library at the lower end to the art faculty at the top.',
      'In the 3D campus, take off from the grass and fly westwards: the main square lies straight ahead behind the first row of roofs.',
    ],
  },
  {
    slug: 'dormitories',
    name: 'Dormitories',
    native: 'Yurtlar',
    title: 'Bilkent dormitories (Yurtlar) in 3D, main campus',
    description:
      'The yellow row of 71 to 74, the crescent of 69 and 70, the long wings of 75 to 78 and the tall 81: walk among Bilkent’s dormitories in 3D.',
    text: [
      'The dormitories stand at the upper, southern end of the main campus, round a great open lawn. Each house goes by its number: 69 and 70 bend round a small court, 71 to 74 are the four tall yellow ones that climb the hill in a row, and 75 to 78 lie long and pale among trees.',
      'The newest, 81 and 82, are of pale stone with narrow windows and a dark glazed front between them; cream sails shade the tables at their foot. Beside them lie the students’ own sports hall, a pool, and below on the slope a running track with its field.',
      'In the 3D campus follow the green railings up over the lawn, or come by the road past the bus stop, and stop at one of the cafés where the students of the houses sit. Enter 69 through the lower arcade of Sofa Cafe or take the stairs up to the restaurant. The four yellow houses have a games room downstairs and study tables on the mezzanine. The doors of 75 to 78 also stand open. Past the desk in the hall lie the study halls, the shared kitchens and the students’ own rooms.',
    ],
  },
  {
    slug: 'meteksan-market',
    name: 'Meteksan Market',
    title: 'Meteksan Market, Bilkent University, in 3D',
    description:
      'Walk through a 3D reconstruction of the campus grocery below the engineering buildings, from the yellow entrance frame to the bakery shelves.',
    text: [
      'Follow the bend in the road below Electrical and Electronics Engineering and look for a low building with a yellow steel frame above the doors. The white letters spell out Meteksan Market.',
      'This reconstruction shows the shop as a working campus grocery. Walk in past the fruit stands and turn towards the aisles. The chilled cabinets line the back wall, with bread at the far end.',
      'By the tills, the windows look out onto the road that leads downhill to the staff houses.',
    ],
  },
  {
    slug: 'staff-house-2',
    name: 'Staff Houses',
    native: 'Lojmanlar',
    title: 'Bilkent staff houses (Lojmanlar) in 3D',
    description:
      'Explore the streets of Bilkent’s staff quarter in 3D, past numbered gates, garden walls and red roofs on the hillside north of the market.',
    text: [
      'On the downhill side of the market, the road curves past a garden fence and the sign for 2. Lojman. The number identifies the building. Look for another number by the next gate.',
      'From the street you can see how the houses fit the hillside. A level that disappears into the ground on one side opens onto the garden on the other. Some families have enclosed their balconies in glass.',
      'The homes stay private in the model. Follow the paths outside to find the playground and the gardens between the buildings.',
    ],
  },
  {
    slug: 'unicef-house',
    name: 'UNICEF House',
    title: 'The UNICEF house at Bilkent University in 3D',
    description:
      'Find the small UNICEF house below Bilkent’s engineering buildings and see its neighbour, Building U, from the street in the 3D campus.',
    text: [
      'At the corner of the staff quarter, look across the parking area for a blue and white sign. The four pairs of windows beneath the red tiled roof belong to UNICEF House.',
      'The taller building beyond it is Building U, home to the Office of the Dean of Students. Its wings follow the slope back towards the engineering buildings.',
      'You can see both buildings from outside in the model. Head east along the road to reach Meteksan Market.',
    ],
  },
  ...SKYLINE_PAGES,
  {
    slug: 'dogramacizade-ali-pasa-mosque',
    name: 'Doğramacızade Ali Paşa Mosque',
    native: 'Doğramacızade Ali Paşa Camii',
    title: 'Doğramacızade Ali Paşa Mosque in Bilkent, Ankara, in 3D',
    description:
      'Walk through the garden of Doğramacızade Ali Paşa Mosque in Bilkent, cross the courtyard and step into the prayer hall beneath its glass dome.',
    text: [
      'A slender square minaret marks the mosque beyond Bilkent Center. Erkut Şahinbaş designed the building, which opened in 2008. From the garden you can see the glass dome rising out of a low, bronze-coloured roof.',
      'Follow the terrace to the opening in the middle of the long stone wall. Two covered walks flank the courtyard. Dark stone beds hold four young trees, and pale bands of pebbles cross the paving to the steps of the prayer hall.',
      'The mosque’s name runs along the travertine above the carved doors. Inside, the stripes in the carpet mark the prayer rows. Look up past the rings of lights to see the timber ceiling fold in towards the dome.',
    ],
  },
  {
    slug: 'odeon',
    name: 'Bilkent Odeon',
    native: 'Bilkent Odeon',
    title: 'Bilkent Odeon, the covered open-air theatre, in 3D',
    description:
      'Walk into the Bilkent Odeon in 3D: rows of white pierced chairs under a stretched roof, the stage set for an orchestra and the fountain before its doors.',
    text: [
      'The Odeon lies in the hillside north-east of the staff quarter. Its architects, Erkut Şahinbaş and Alpay Güleyen, first planned it as an open theatre. Then it was given its great steel arch, a stretched roof over some four thousand seats and a curtain of glass before the stage.',
      'Come up from the fountain, cross the forecourt and take the curved steps to the glass doors between the two towers. From the foyer a stair at either side leads to the floor before the stage, and from there the aisles climb to a gallery with pairs of columns.',
      'Graduations are held here, and the university’s symphony orchestra plays here. In the 3D campus you find the stage on a day of rehearsal, with chairs and music stands set out and a few students in the rows with a book or a sandwich.',
    ],
  },
];

/** All that `scripts/place-pages.mjs` needs for the pages of this world. */
export const PAGES = {
  name: 'Bilkent University in 3D',
  title: 'Bilkent University in 3D: walk the main campus in Ankara',
  description:
    'Walk or fly through the main campus of Bilkent University, Ankara, in your browser: the square, the library, and faculties you can enter. Free, no download.',
  about: UNIVERSITY,
  // how metres of this world lie on the globe: its origin, and how long a degree is there
  globe: { lat: 39.8691, lon: 32.7491, perLat: 111030, perLon: 85440 },
  note: 'An independent 3D model, made from open map data and by eye. It is not a page of Bilkent University and does not speak for it.',
  credits: CREDITS,
  index: {
    name: 'Campus map and places',
    title: 'Bilkent campus map: the main campus and its places in 3D',
    description:
      'A map of Bilkent University’s main campus in Ankara with its faculties, library, square, canteen and sports hall, each with a picture and a 3D way in.',
    heading: 'Bilkent campus map and places',
    text: ['Merkez Kampüs, on its hillside west of Ankara. Pick a place to read about it and step into the 3D campus at that very spot.'],
    picture: 'aerial',
  },
  map: {
    houses: [...HOUSES, ...STAFF_ROWS, ...CITY_HOUSES.filter(({ file }) => file)].map(({ line }) => line),
    roads: ROADS,
    greens: [LAWNS, WOODS],
    waters: WATERS,
  },
  places: PLACES,
};
