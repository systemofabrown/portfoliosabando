// Echo Basin Interactive, browser version: every place, text and number the page uses.
// World units are metres: x = east, y = up, z = south. The Unreal level is in centimetres (X east, Y south, Z up).
export const ORIGIN = [2760, -1520];              // level metres that sit at the page's 0, 0
export const U = (x, y, z) => [x / 100 - ORIGIN[0], z / 100, y / 100 - ORIGIN[1]];   // level cm -> page metres
export const RAD = Math.PI / 180;

export const SITE = { lat: 35.3647, lon: -111.5031, tz: -7 };          // Sunset Crater Volcano National Monument
export const START = { hour: 17.0, month: 9, day: 1 };                 // the level's opening clock

export const INK = '#0b0e0f', PAPER = '#f7f5f1', RUST = '#b63625', SAND = '#e9c8b1';

// The town's buildings: where the camera lands, how each reads on screen
export const BUILDINGS = [
  { id: 'hall', name: 'Council Hall', team: 'Lopez + Associates', mine: true, views: true,
    line: 'Serpentine Hall: council chamber, offices and an amphitheater cut into an old lava dome.',
    c: U(226256, -144241, 12598), dist: 268, yaw: -40.8, pitch: -16.25, tag: U(228800, -144100, 15800) },
  { id: 'czr', name: 'CZR', team: 'CZR',
    line: 'A stone terrace building on the crater rim, with a plaza and two round sliding doors.',
    c: U(317780, -190490, 37000), dist: 221, yaw: -59, pitch: -10.9, tag: U(317780, -190490, 39800) },
  { id: 'diversity', name: 'Diversity', team: 'Diversity',
    line: 'Patterned walls that zigzag up the slope between round turrets and a kiva.',
    c: U(280062, -121795, 30577), dist: 300, yaw: -121.4, pitch: -12.6, tag: U(282600, -124900, 35500) },
  { id: 'lucky6', name: 'Lucky6', team: 'Lucky6',
    line: 'Seven brick towers on the contour, joined by walkways and nets, a gondola stop at each.',
    c: U(240179, -91801, 14851), dist: 230, yaw: -12.8, pitch: -4, tag: U(289000, -94300, 20500) },
  { id: 'mnm', name: 'MNM', team: 'MNM',
    line: 'The light communicator in the crater floor: its beam is the town\'s landmark.',
    c: U(281300, -167933, 26600), dist: 200, yaw: 165, pitch: -30, tag: U(281600, -168500, 29200) },
  { id: '828', name: '828', team: '828',
    line: 'A star of white halls round an open amphitheater, cut into the crater\'s west rim.',
    c: U(274850, -172935, 26500), dist: 145, yaw: -108, pitch: -27, tag: U(274850, -172935, 28800) },
  { id: 'village', name: 'The Village', team: 'Studio',
    line: 'Stacked adobe houses above the crater, where the townsfolk live.',
    c: U(287400, -179200, 30200), dist: 168, yaw: -96, pitch: -16, tag: U(287376, -179177, 34200) },
];

export const TOWN = { c: U(280000, -165000, 20000), dist: 2200, yaw: -90, pitch: -35, fov: 50, min: 120, max: 4200 };

// Gondola docks: x, y, z (level cm), the way the slot opens, travel-menu name
export const DOCKS = [
  { id: 'lower', name: 'Lower Station', p: [158312, -157400, 6897], yaw: 90, order: 10 },
  { id: 'hall', name: 'Council Hall Deck', p: [226354, -139553, 13086], yaw: 180, order: 20 },
  { id: 'div', name: 'Diversity Station', p: [286001, -134525, 36726], yaw: 90, order: 30 },
  { id: 'l1', name: 'Lucky6 Tower 1', p: [215679, -90945, 9235], yaw: 135.4, order: 40 },
  { id: 'l2', name: 'Lucky6 Tower 2', p: [237861, -87586, 13235], yaw: 124.1, order: 41 },
  { id: 'l3', name: 'Lucky6 Tower 3', p: [262675, -100168, 16235], yaw: 112.9, order: 42 },
  { id: 'l4', name: 'Lucky6 Tower 4', p: [289069, -94268, 16235], yaw: 90.4, order: 43 },
  { id: 'l5', name: 'Lucky6 Tower 5', p: [315760, -99287, 16235], yaw: 68.1, order: 44 },
  { id: 'l6', name: 'Lucky6 Tower 6', p: [336247, -116454, 20235], yaw: 45.4, order: 45 },
  { id: 'l7', name: 'Lucky6 Tower 7', p: [358712, -134556, 20235], yaw: 21.2, order: 46 },
  { id: 'czr', name: 'CZR Station', p: [322251, -182951, 36666], yaw: 0, order: 50 },
  { id: '828', name: '828 Overlook', p: [243989, -178413, 26246], yaw: 135, order: 60 },
];

// The start menu: title, line, where its live picture is taken from, and the hour
export const CARDS = [
  { id: 'orbit', title: 'Orbit', line: 'The whole town from above. Point at a building to see whose it is, and fly in.', cam: { c: U(285000, -150000, 16000), dist: 1500, yaw: -55, pitch: -24, fov: 45 }, spin: 1.2, hour: 16.8 },
  { id: 'walk', title: 'Walkthrough', line: 'Ride the gondola, hike the trails and step inside the Council Hall.', cam: { move: 'orbit', sit: [-495.61, 130.41, 80, 180], c: [-495.61, 131.35, 80], dist: 4.6, far: 1.12, arc: [345, 138, -.33], pitch: -6, speed: 3.6, fov: 36, off: [.2, -.11], offN: [0, -.22], dof: [4.6, .55, .7], ex: 1.05 }, hour: 17.2, still: 'gallery/labyrinth.jpg', move: 'left' },
  { id: 'vr', title: 'VR', line: 'Stand inside the Lopez + Associates building and look around at sunset.', cam: { move: 'pan', p: [-458, 139.85, 79], yaw: 180, pitch: -4, range: 20, speed: 1.6, fov: 56, ex: 1.2, focus: 30 }, hour: 17.7, still: 'gallery/office.jpg', move: 'right' },
  { id: 'gallery', title: 'Gallery', line: 'Our renderings, framed.', cam: { move: 'gallery', fov: 46 }, still: 'gallery/lucky6-night.jpg', move: 'right', hour: 14.5 },
  { id: 'cinema', title: 'Cinema', line: 'The project films, and fly-throughs of the basin, the hall and the gondolas.', cam: { move: 'drift', p: [-501.5, 116.6, 84.5], yaw: 194, pitch: -4.5, range: 3, speed: .16, dir: [.7, .05, .75], fov: 40, ex: 2, focus: 20, screen: true }, still: 'gallery/dome.jpg', move: 'in', hour: 19.3 },
  { id: 'technical', title: 'Technical Area', line: 'Plans, sections and the gondola, sheet by sheet.', cam: { move: 'drift', p: [-473.1, 135.75, 73.9], yaw: 76, pitch: -21, range: .9, speed: .06, dir: [1, 0, .3], fov: 42, ex: 1.6, focus: 3.4, dof: [3.4, .4, .7] }, still: 'gallery/bowl-top.jpg', move: 'up', hour: 19.2 },
  { id: 'extras', title: 'Extras', line: 'The studio, the credits and what makes Echo Basin different.', cam: { c: U(228800, -144100, 13400), dist: 150, yaw: 20, pitch: -28, fov: 45 }, spin: -1.6, hour: 17.4, still: 'gallery/hall-air.jpg' },
];

export const GALLERY = [
  ['village', 'The Village', 'Adobe houses above the crater, last light'], ['lucky6-night', 'Lucky6 towers', 'Two gondolas on the evening line'], ['exploded', 'Serpentine Hall, exploded', 'Every floor lifted off the one below'],
  ['hall-air', 'Council Hall from the air', 'The hall, its deck and the amphitheater'], ['town', 'Echo Basin', 'The crater, the beam and the town round it'], ['dome', 'The sound dome', 'Morning mist in the amphitheater'],
  ['landing', 'Landing', 'A gondola comes in to the Council Hall deck'], ['bowl-top', 'Straight down', 'Sun rays, seating and the hall in one drawing'], ['labyrinth', 'The labyrinth deck', 'Where the gondola lets you off'],
  ['towers-night', 'Gateway towers', 'Fire bowls lit, clouds moving over'], ['labyrinth-night', 'The labyrinth by night', 'Uplights on the andesite'], ['well', 'Down the well', 'The council chamber under its court'],
  ['sunrise', 'Sunrise', 'First light behind the cone'], ['rainbow', 'Morning rainbow', 'From the west terrace, after rain'], ['snow', 'First snow', 'Sunset Crater in January'],
  ['lucky6-haze', 'Lucky6 in haze', 'Spiral lattice tops over the pines'], ['chase', 'On the line', 'Behind the gondola, on the way to the hall'], ['glass', 'Stained glass', 'The council\'s emblem in the chamber wall'], ['office', 'West office', 'Snow light on the third floor'],
];

export const FEATURES = [                                 // the two project films, with their sound
  ['serpentine-hall', 'Serpentine Hall', 'The music video', 183, 'eGEan_1aQiM'], ['exploded-axon', 'Exploded axonometric', 'The model, taken apart and put back together', 151],
];
export const FILM = [
  ['01-echo-basin', 'Through the clouds', 12], ['02-shot-02', 'The cone at first light', 14], ['03-shot-03', 'The mountain, fair weather', 12], ['04-shot-04', 'Council Hall from the air', 12], ['05-shot-05', 'The stage', 12], ['06-shot-06', 'Round the sound dome', 12],
  ['07-shot-07', 'The west front in mist', 12], ['08-shot-08', 'Stained glass', 8], ['09-shot-09', 'Straight down on the bowl', 12], ['10-shot-10', 'The labyrinth deck', 12], ['11-shot-11', 'The council chamber', 12], ['13-shot-13', 'Into the well', 12],
  ['14-shot-14', 'Towers and glass', 12], ['15-shot-15', 'Night over the front deck', 12], ['16-shot-16', 'The labyrinth by night', 12], ['17-shot-17', 'Before dawn', 12], ['18-shot-18', 'First light over the basin', 12], ['19-shot-19', 'Sunrise behind the cone', 12],
  ['20-shot-21', 'Snow light in the office', 12], ['21-shot-22', 'Rain at the west window', 12], ['22-shot-23', 'Morning rainbow', 12], ['23-shot-24', 'The emblem, close', 12], ['24-shot-20', 'All the way round', 20],
];
export const CLIPS = [
  ['gondola-chase', 'Chasing the gondola', 15], ['gondola-gopro', 'On the roof', 15], ['gondola-landing-evening', 'Landing, evening', 20], ['gondola-landing', 'Landing, overcast', 19], ['gondola-departure-morning', 'Departure, morning', 17], ['gondola-departure', 'Departure, midday', 17], ['gondola-departure-evening', 'Departure, evening', 17],
  ['03-shot-03-snow', 'The mountain in snow', 12], ['03-shot-03-rain', 'The mountain in a storm', 12],
];

export const SHEETS = [
  ['site-plan', 'Site plan', 'The Council Hall in its context, with the main road and the trail.', 'jpg'],
  ['plan1', 'Floor plan 1', 'Amphitheater: the stage, the seating and the access platform.', 'png'], ['plan2', 'Floor plan 2', 'Entry level, where the gondola arrives: gondola station, elevators, walkway.', 'png'],
  ['plan3', 'Floor plan 3', 'Council chamber: walkway, multipurpose space, judicial office.', 'png'], ['plan4', 'Floor plan 4', 'Resources, public works, health and wellness, housing, enrollment and education offices.', 'png'],
  ['plan5', 'Floor plan 5', 'Human resources, finance and accounting, law and justice, government operations.', 'png'], ['plan6', 'Floor plan 6', 'The chair\'s office, the lobby and the board members.', 'png'], ['plan7', 'Floor plan 7', 'The top floor and the towers.', 'png'],
  ['perspective-section', 'Perspective section', 'Through the hall, the court and the terrace, from the chamber to the council offices.', 'jpg'], ['gondola-schematic', 'Terracotta gondola', 'Cabin and airframe schematic: plan, sections, program and materials.', 'jpg'],
];

export const ABOUT = {
  lead: 'Echo Basin is a futuristic town set in a volcanic landscape modeled on the real terrain of Sunset Crater, Arizona. Each ARC 401 team designed one civic building. This page is the browser version of Echo Basin Interactive, the project built in Unreal Engine 5.',
  why: ['Instead of separate boards and still renders, the whole studio\'s work lives in one model at real scale. Each building\'s drawings sit inside the building they describe.', 'The time and weather change live. The gondolas serve as a public transportation system.', 'Reviewers, clients and the public can experience Echo Basin as one cohesive civic development, and better understand how the town connects and how its buildings shape the townsfolk\'s daily lives.'],
  credits: [['Course', 'ARC 401, Arizona State University, Fall 2026, Studio Eagle Bull'], ['Serpentine Hall', 'Lopez + Associates: Liselle Lopez, Adelyne Bledsoe-Hartshorn, Nick Zalle, Nolan Hegnes, Erick Sabando'], ['Town buildings', 'CZR, Diversity, Lucky6, MNM and 828, each designed by its ARC 401 team'], ['Echo Basin Interactive', 'Erick Sabando'], ['How it was built', 'First in Unreal Engine 5, as a full interactive project, and then converted to three.js so it runs in a web browser'], ['Terrain', 'Shared studio model of Sunset Crater Volcano National Monument'], ['Stars', 'Hipparcos star catalogue, by way of d3-celestial'], ['Browser version', 'three.js, three-mesh-bvh and meshoptimizer'], ['The walker', 'Modeled for this page on the public-domain MakeHuman body. His walk follows the joint angles of 54 adults, measured by Moissenet, Leboeuf and Armand (Scientific Reports, 2019, CC BY 4.0)']],
};

// Places to stand (level cm), the way they face, and whether the look-around tour stops there
export const SPOTS = [
  { name: 'Arrival', line: 'The lower gondola station, west of the cone.', p: [158900, -156100, 6920], yaw: -10 },
  { name: 'Front Deck', line: 'The council\'s terrace over the amphitheater, looking west.', p: [226250, -144000, 12987], yaw: 180, pitch: -9, vr: true },
  { name: 'Council Chamber', line: 'The room where the town decides, under its glass well.', p: [228600, -144300, 13346], yaw: 0, vr: true },
  { name: 'Inner Deck', line: 'The ring of offices round the well.', p: [228600, -144800, 13802], yaw: 20, pitch: -4, vr: true },
  { name: 'Stage', line: 'Inside the sun, facing the seats.', p: [224300, -143900, 11176], yaw: 0, vr: true },
  { name: 'Amphitheater Seats', line: 'Facing the sound dome.', p: [226400, -143900, 11755], yaw: 180, pitch: -8, vr: true },
  { name: 'Green Roof', line: 'Planted roof over the offices.', p: [229850, -145920, 14790], yaw: 150, pitch: -6, vr: true },
  { name: 'Labyrinth Deck', line: 'Where the gondola lets you off.', p: [228950, -141700, 13100], yaw: 90, vr: true },
];

// The live drawings of Serpentine Hall. Cuts and framing are the Unreal version's (level cm).
const HX = 228800, HY = -144100;
export const VIEWS = [
  { n: 'Site plan', t: 'The hall in the bowl of the hill, with its trails.', kind: 'plan', at: 40000, c: [227600, -143600, 13000], w: 42000, sheet: 'site-plan', lit: true },
  { n: 'Floor plan 1', t: 'Amphitheater: the stage, the seating and the access platform.', kind: 'plan', at: 12095, floor: 10625, c: [226250, -144200, 11000], w: 14500, cut: 'fp1', sheet: 'plan1', rooms: [['Amphitheater', 224150, -144268]] },
  { n: 'Floor plan 2', t: 'Entry level, where the gondola arrives.', kind: 'plan', at: 13170, floor: 12850, c: [HX - 300, HY + 900, 12900], w: 12200, cut: 'fp2', sheet: 'plan2', rooms: [['Gondola Station', 228992, -140922], ['Elevators', 227382, -145766], ['Walkway', 226367, -144251]] },
  { n: 'Floor plan 3', t: 'The council chamber and the rooms round it.', kind: 'plan', at: 13466, floor: 13300, c: [HX - 100, HY, 13300], w: 8800, cut: 'fp3', sheet: 'plan3', rooms: [['Walkway', 226329, -144303], ['Multipurpose Space', 228667, -144289], ['Judicial Office', 227004, -144060]] },
  { n: 'Floor plan 4', t: 'The inner deck and the public offices.', kind: 'plan', at: 13945, floor: 13775, c: [HX, HY, 13800], w: 8200, cut: 'fp4', sheet: 'plan4', rooms: [['Cultural & Environmental Resources', 228567, -146101], ['Public Works', 229405, -146053], ['Health and Wellness', 230733, -144625], ['Housing Offices', 230593, -143590], ['Enrollment', 229636, -142562], ['Education Office', 228367, -142195]] },
  { n: 'Floor plan 5', t: 'Offices over the inner deck.', kind: 'plan', at: 14195, floor: 14075, c: [HX, HY, 14100], w: 8200, cut: 'fp5', sheet: 'plan5', rooms: [['Human Resources', 228566, -146098], ['Finances & Accounting', 229708, -145930], ['Law & Justice', 230733, -144621], ['Government Operations', 230617, -143651]] },
  { n: 'Floor plan 6', t: 'The council\'s own offices.', kind: 'plan', at: 14520, floor: 14400, c: [HX, HY, 14400], w: 8200, cut: 'fp6', sheet: 'plan6', rooms: [['Chair Office', 229813, -145885], ['Lobby', 230743, -144627], ['Board Members', 230627, -143658]] },
  { n: 'Floor plan 7', t: 'The top floor and the towers.', kind: 'plan', at: 14795, floor: 14675, c: [HX, HY, 14700], w: 8200, cut: 'fp7', sheet: 'plan7' },
  { n: 'Axonometric', t: 'From the south-west, every edge at the same scale.', kind: 'axon', c: [227400, -142900, 13200], w: 18500 * .62, yaw: -40, pitch: -28.4, lit: true },
  { n: 'Sectional axonometric', t: 'Through the hall and the bowl, looking north, from the main stage up to the council offices.', kind: 'axon', c: [227400, -142900, 13200], w: 18500 * .62, yaw: -40, pitch: -28.4, z: HY, cut: 'saxon', lit: true, free: true },
  { n: 'West elevation', t: 'The gateway towers over the amphitheater.', kind: 'elev', c: [227000, HY, 13300], w: 7600, yaw: 0, near: 219500 },
  { n: 'Long section', t: 'Stage, seats, front deck, chamber and offices, looking north.', kind: 'sect', c: [226900, HY, 13250], w: 7800, yaw: -90, z: HY, cut: 'long' },
  { n: 'Perspective section', t: 'The same cut, seen from inside the picture.', kind: 'persp', c: [227800, HY, 13700], w: 4700, yaw: -90, fov: 50, z: HY, cut: 'long', sheet: 'perspective-section' },
  { n: 'Cross section', t: 'Across the chamber and the well, looking east.', kind: 'sect', c: [HX, HY, 13500], w: 5600, yaw: 0, x: HX, cut: 'cross' },
  { n: 'Exploded axonometric', t: 'How the hall goes together. Drag to turn it.', kind: 'axon', c: [227500, -143700, 19000], w: 25000, yaw: -40, pitch: -30, explode: true, lit: true, free: true },
  { n: 'Free orbit', t: '', kind: 'free' },
];
