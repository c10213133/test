// Registry of days. Each day lives in its own files: dayN_data.js (steps, talk, food), dayN.js (scenes), dayN.json (models).
import { DAYS, LEVELS, TALK, FOOD } from './data.js';
export { DAYS, LEVELS, TALK, FOOD };
// id -> { json: model file, size: its bytes (progress bar; pack.py fills it in), needs: other entries that must stand first, build: () => Promise<(world, models) => void> }
// days.js builds the entries a day needs when it starts and frees them when another day does, so build() may run many times.
export const REG = {
  1231: { needs: ['streets', 'halls', 'icon', 'hsr'], build: () => import('./icon.js').then(m => w => w.firstDay(m)) },
  temples0: { json: 'temples0.json', size: 372809, build: () => import('./temples.js').then(m => m.kitTemples) }, // small things that days 2 and 4 share
  temples2: { json: 'temples2.json', size: 4455495, needs: ['temples0'], build: () => import('./temples.js').then(m => m.kitTemples) }, // models of the temples and the old town
  oldriver: { json: 'oldriver.json', size: 937976, needs: ['temples2'], build: () => import('./temples.js').then(m => m.kitTemples) }, // shop rows, houses over the canals, terrace, massage room
  temples4: { json: 'temples4.json', size: 252833, needs: ['temples0'], build: () => import('./temples.js').then(m => m.kitTemples) },
  '0101': { json: 'day2.json', size: 210099, needs: ['temples2', 'oldriver', 'town', 'wild'], build: () => import('./day2.js').then(m => m.buildDay2) },
};
const BASE = { ...FOOD }; // several days use the same food names, so each day puts its own lines back when it starts
export const useFood = id => Object.assign(FOOD, BASE, LEVELS[id].food);
export function addDay(id, reg, { level, talk = {}, food = {} }) {
  REG[id] = reg; LEVELS[id] = level; level.food = food; Object.assign(TALK, talk); Object.assign(FOOD, food); const d = DAYS.find(q => q.id === id); if (d) d.open = true;
}
// add new days below, one line each
REG.streets = { json: 'streets2.json', size: 2469325, build: () => import('./streets.js').then(m => m.buildStreets) }; // models shared by the city days
REG.lanes = { json: 'lanes2.json', size: 847477, build: () => import('./streets.js').then(m => m.buildStreets) }; // markets and lanes of day 3 only
REG.market = { json: 'chatu.json', size: 324092, build: () => import('./chatu.js').then(m => m.kitChatu) }; // goods, booths and lamps of the weekend market
REG.yao = { json: 'yao.json', size: 213297, build: () => import('./yao.js').then(m => m.kitYao) }; // cars, fruit, pans, engine parts: Yaowarat, Talat Noi, Tor Kor
REG.float = { json: 'float.json', size: 425652, needs: ['market'], build: () => import('./float.js').then(m => m.kitFloat) }; // boats, loads, landings and houses of the floating market (0103)
REG.ayut = { json: 'ayut.json', size: 481717, needs: ['temples4'], build: () => import('./ayut.js').then(m => m.kitAyut) }; // chedis, prangs and ruins of Ayutthaya (0103)
REG.halls = { json: 'halls2.json', size: 1292825, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.icon = { json: 'icon.json', size: 1281125, build: () => import('./streets.js').then(m => m.buildStreets) }; // the hotel street, the floating market, the pier and the ship of the first day
REG.homes = { json: 'homes2.json', size: 292718, build: () => import('./streets.js').then(m => m.buildStreets) }; // cafe, roofs, rooms and beach stands of the later days
REG.hsr = { json: 'hsr.json', size: 938570, build: () => import('./hsr.js').then(m => m.kitPlatform) }; // the platform of the first scene
REG.front3 = { json: 'front3.json', size: 312472, build: () => import('./streets.js').then(m => m.buildStreets) }; // terraces, sea town, aircraft cabin
REG.terrace = { json: 'terrace.json', size: 521829, build: () => import('./pools.js').then(m => m.kitPools) }; // sun beds, parasols, pots, the swim-up bar (0104, 0108, 0109)
REG.plane = { json: 'plane.json', size: 209296, build: () => import('./pools.js').then(m => m.kitPools) }; // the cabin of the aircraft (0104, 0110)
REG.rooms = { json: 'rooms.json', size: 560067, build: () => import('./pools.js').then(m => m.kitPools) }; // breakfast, cafe, hotel room, home (0103, 0104, 0110)
REG.harbour = { json: 'harbour.json', size: 335887, build: () => import('./pools.js').then(m => m.kitPools) }; // fishing boats and fish hall of Khao Lak (0108)
REG.town = { json: 'town2.json', size: 684714, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // garden plants, pots, cats and dogs
REG.bar = { json: 'bar4.json', size: 705722, build: () => import('./skybar.js').then(m => m.kitBar) }; // the rooftop bar of day 4
REG.hotaru = { json: 'hotaru.json', size: 924313, build: () => import('./hotaru.js').then(m => m.kitHotaru) }; // the omakase counter of day 4
REG.raga = { json: 'raga.json', size: 1596022, build: () => import('./raga.js').then(m => m.kitRaga) }; // the dive ship of days 5, 6 and 9
REG.buffet = { json: 'buffet.json', size: 802213, build: () => import('./buffet.js').then(m => m.kitBuffet) }; // the meal on board
REG.ship8 = { needs: ['beach', 'raga', 'buffet'], build: () => Promise.all([import('./raga.js'), import('./buffet.js')]).then(([m, b]) => w => m.buildShip8(w, b.buffet)) }; // the meal on board, and the ship at the pier
REG.supper = { needs: ['shore', 'raga', 'buffet'], build: () => Promise.all([import('./raga.js'), import('./buffet.js')]).then(([m, b]) => w => m.buildSupper(w, b.buffet)) }; // dinner on board at the pier, and she sails (0104)
REG.shore = { json: 'shore2.json', size: 732442, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // islands, capes, what lies on a beach
REG.wild = { json: 'wild2.json', size: 950834, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // trees and wild plants
REG.safari = { json: 'safari.json', size: 339859, build: () => import('./safari.js').then(m => m.kitSafari) }; // cats, pelicans, cars and gates of the safari park
REG.beasts = { json: 'fauna2.json', size: 571166, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // safari animals
REG.reef2 = { json: 'sea2.json', size: 683247, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // reef rocks, corals and fish
REG.reef4 = { json: 'reef4.json', size: 193775, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // rocks of the dive sites, the other divers
REG.fig3 = { json: 'fig3.json', size: 663827, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // the great fig of Ayutthaya
REG.wreck2 = { json: 'wreck2.json', size: 341309, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) }; // hull and deck house
REG.morning8 = { needs: ['0105', 'wreck2'], build: () => import('./day8_dive.js').then(m => m.buildMorningDives) };
REG.cabin = { json: 'cabin.json', needs: ['shore', 'raga'], size: 1, build: () => import('./cabin.js').then(m => m.buildCabin) }; // the double cabin and the sun deck at night
REG.similan = { json: 'similan.json', size: 1042299, needs: ['shore', 'raga'], build: () => import('./similan.js').then(m => (w, g) => (m.kitSimilan(w, g), m.buildSimilan(w))) }; // Similan island 8 and the tender (0105)
import { LEVEL as L5, TALK as T5, FOOD as F5 } from './day5_data.js';
addDay('0105', { json: 'day5.json', needs: ['shore', 'reef2', 'reef4', 'raga', 'cabin', 'buffet', 'similan'], size: 946427, build: () => import('./day5.js').then(m => m.buildDay5) }, { level: L5, talk: T5, food: F5 });
import { LEVEL as L0102, TALK as T0102, FOOD as F0102 } from './day3_data.js'; addDay('0102', { json: 'day3.json', needs: ['streets', 'lanes', 'market', 'yao', 'town', 'wild', 'beasts', 'safari'], size: 1087552, build: () => import('./day3.js').then(m => m.buildDay3) }, { level: L0102, talk: T0102, food: F0102 });
import { LEVEL as L4, TALK as T4, FOOD as F4 } from './day4_data.js'; addDay('0103', { json: 'day4.json', size: 272774, needs: ['temples4', 'town', 'wild', 'fig3', 'bar', 'hotaru', 'rooms', 'float', 'ayut'], build: () => import('./day4.js').then(m => m.buildDay4) }, { level: L4, talk: T4, food: F4 });
import { LEVEL as L5b, TALK as T5b, FOOD as F5b } from './day5b_data.js'; addDay('0104', { needs: ['halls', 'homes', 'shore', 'terrace', 'plane', 'rooms', 'raga', 'supper'], json: 'day5b.json', size: 359049, build: () => import('./day5b.js').then(m => m.buildDay5b) }, { level: L5b, talk: T5b, food: F5b });
import { DAY8, DAY9, TALK6, FOOD6 } from './day6_data.js';
REG.beach = { json: 'day6.json', needs: ['shore', 'town', 'front3', 'terrace', 'harbour'], size: 892715, build: () => import('./day6.js').then(m => m.buildDay6) }; // 1/8 and 1/9 share models and scenes
// 1/8 starts with two morning dives, so it also needs the reef builder and the wreck
addDay('0108', { needs: ['beach', 'morning8', 'ship8'], build: async () => () => { } }, { level: DAY8, talk: TALK6, food: FOOD6 });
addDay('0109', { needs: ['beach'], build: async () => () => { } }, { level: DAY9, food: FOOD6 });
import { DAY10, TALK7, FOOD7 } from './day7_data.js';
addDay('0110', { json: 'day7.json', needs: ['halls', 'homes', 'shore', 'town', 'plane', 'rooms'], size: 654560, build: () => import('./day7.js').then(m => m.buildDay7) }, { level: DAY10, talk: TALK7, food: FOOD7 });
// a shorter, livelier trip: see plan.js
import { trim } from './plan.js'; for (const id in LEVELS) trim(id, LEVELS[id]);

// hints name the right button: phones have a Photo button, keyboards have F
const shot = matchMedia('(pointer:coarse)').matches ? 'Tap Photo' : 'Press F'; for (const id in LEVELS) for (const s of LEVELS[id].steps) s.hint = s.hint.replace('{photo}', shot);
