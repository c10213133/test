import { DAYS, LEVELS, TALK, FOOD } from './data.js';
export { DAYS, LEVELS, TALK, FOOD };
export const REG = {
L01: { needs: ['streets', 'halls', 'icon', 'hsr', 'jet6', 'first6'], build: () => import('./icon.js').then(m => w => w.firstDay(m)) },
temples0: { json: 'temples0.json', size: 95430, build: () => import('./temples.js').then(m => m.kitTemples) },
temples2: { json: 'temples2.json', size: 1078516, needs: ['temples0'], build: () => import('./temples.js').then(m => m.kitTemples) },
oldriver: { json: 'oldriver.json', size: 200591, needs: ['temples2'], build: () => import('./temples.js').then(m => m.kitTemples) },
temples4: { json: 'temples4.json', size: 121200, needs: ['temples0'], build: () => import('./temples.js').then(m => m.kitTemples) },
'L02': { json: 'day2.json', size: 43278, needs: ['temples2', 'oldriver', 'town', 'wild'], build: () => import('./day2.js').then(m => m.buildDay2) },
};
const BASE = { ...FOOD };
export const useFood = id => Object.assign(FOOD, BASE, LEVELS[id].food);
export function addDay(id, reg, { level, talk = {}, food = {} }) {
REG[id] = reg; LEVELS[id] = level; level.food = food; Object.assign(TALK, talk); Object.assign(FOOD, food); const d = DAYS.find(q => q.id === id); if (d) d.open = true;
}
REG.streets = { json: 'streets2.json', size: 452971, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.lanes = { json: 'lanes2.json', size: 164559, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.market = { json: 'chatu.json', size: 116666, build: () => import('./chatu.js').then(m => m.kitChatu) };
REG.yao = { json: 'yao.json', size: 77609, build: () => import('./yao.js').then(m => m.kitYao) };
REG.float = { json: 'float.json', size: 181821, needs: ['market'], build: () => import('./float.js').then(m => m.kitFloat) };
REG.ayut = { json: 'ayut.json', size: 171086, needs: ['temples4'], build: () => import('./ayut.js').then(m => m.kitAyut) };
REG.halls = { json: 'halls2.json', size: 187015, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.icon = { json: 'icon.json', size: 197807, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.jet6 = { json: 'jet6.json', size: 17522, build: () => import('./rooms6.js').then(m => m.kitRooms6) };
REG.first6 = { json: 'first6.json', size: 72723, build: () => import('./rooms6.js').then(m => (w, g) => { m.kitRooms6(w, g); w.restRoom = (g, z) => m.lounge(w, g, z); }) };
REG.morn6 = { json: 'morn6.json', size: 56290, build: () => import('./rooms6.js').then(m => m.kitRooms6) };
REG.homes = { json: 'homes2.json', size: 55001, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.hsr = { json: 'hsr.json', size: 150279, build: () => import('./hsr.js').then(m => m.kitPlatform) };
REG.front3 = { json: 'front3.json', size: 60425, build: () => import('./streets.js').then(m => m.buildStreets) };
REG.terrace = { json: 'terrace.json', size: 131855, build: () => import('./pools.js').then(m => m.kitPools) };
REG.plane = { json: 'plane.json', size: 29339, build: () => import('./pools.js').then(m => m.kitPools) };
REG.rooms = { json: 'rooms.json', size: 126252, build: () => import('./pools.js').then(m => m.kitPools) };
REG.harbour = { json: 'harbour.json', size: 95076, build: () => import('./pools.js').then(m => m.kitPools) };
REG.cat = { json: 'bluecat.json', size: 72093, build: () => import('./catlife.js').then(m => m.kitCat) };
REG.town = { json: 'town2.json', size: 301101, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.bar = { json: 'bar4.json', size: 178184, build: () => import('./skybar.js').then(m => m.kitBar) };
REG.hotaru = { json: 'hotaru.json', size: 212224, build: () => import('./hotaru.js').then(m => m.kitHotaru) };
REG.raga = { json: 'raga.json', size: 268442, build: () => import('./raga.js').then(m => m.kitRaga) };
REG.buffet = { json: 'buffet.json', size: 351868, build: () => import('./buffet.js').then(m => m.kitBuffet) };
REG.ship8 = { needs: ['beach', 'raga', 'buffet'], build: () => Promise.all([import('./raga.js'), import('./buffet.js')]).then(([m, b]) => w => m.buildShip8(w, b.buffet)) };
REG.supper = { needs: ['shore', 'raga', 'buffet'], build: () => Promise.all([import('./raga.js'), import('./buffet.js')]).then(([m, b]) => w => m.buildSupper(w, b.buffet)) };
REG.shore = { json: 'shore2.json', size: 379720, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.wild = { json: 'wild2.json', size: 474184, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.safari = { json: 'safari.json', size: 153549, build: () => import('./safari.js').then(m => m.kitSafari) };
REG.beasts = { json: 'fauna2.json', size: 256443, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.reef2 = { json: 'sea2.json', size: 331803, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.reef4 = { json: 'reef4.json', size: 108882, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.fig3 = { json: 'fig3.json', size: 329680, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.wreck2 = { json: 'wreck2.json', size: 154663, build: () => import('./nature.js').then(m => (w, g) => m.adopt(w.kit, g)) };
REG.sea = { json: 'day5.json', size: 64757, needs: ['shore', 'reef2', 'reef4'], build: () => import('./day5.js').then(m => m.buildSea), early: () => import('./reef.js').then(m => m.paintSheets()) };
REG.morning8 = { needs: ['sea', 'wreck2'], build: () => import('./day8_dive.js').then(m => m.buildMorningDives) };
REG.cabin = { json: 'cabin.json', needs: ['shore', 'raga'], size: 1, build: () => import('./cabin.js').then(m => m.buildCabin) };
REG.similan = { json: 'similan.json', size: 590194, needs: ['shore', 'raga'], build: () => import('./similan.js').then(m => (w, g) => (m.kitSimilan(w, g), m.buildSimilan(w))) };
import { LEVEL as L5, TALK as T5, FOOD as F5 } from './day5_data.js';
addDay('L06', { json: 'day5.json', needs: ['shore', 'reef2', 'reef4', 'raga', 'cabin', 'buffet', 'similan'], size: 946427, build: () => import('./day5.js').then(m => m.buildDay5) }, { level: L5, talk: T5, food: F5 });
import { LEVEL as L_3, TALK as T_3, FOOD as F_3 } from './day3_data.js'; addDay('L03', { json: 'day3.json', needs: ['streets', 'lanes', 'market', 'yao', 'town', 'wild', 'beasts', 'safari'], size: 1087552, build: () => import('./day3.js').then(m => m.buildDay3) }, { level: L_3, talk: T_3, food: F_3 });
import { LEVEL as L4, TALK as T4, FOOD as F4 } from './day4_data.js'; addDay('L04', { json: 'day4.json', size: 49835, needs: ['temples4', 'town', 'wild', 'fig3', 'bar', 'hotaru', 'rooms', 'morn6', 'float', 'ayut'], build: () => import('./day4.js').then(m => m.buildDay4) }, { level: L4, talk: T4, food: F4 });
import { LEVEL as L5b, TALK as T5b, FOOD as F5b } from './day5b_data.js'; addDay('L05', { needs: ['halls', 'homes', 'cat', 'shore', 'terrace', 'plane', 'rooms', 'morn6', 'jet6', 'raga', 'supper'], json: 'day5b.json', size: 60241, build: () => import('./day5b.js').then(m => m.buildDay5b) }, { level: L5b, talk: T5b, food: F5b });
import { DAY8, DAY9, TALK6, FOOD6 } from './day6_data.js';
REG.beach = { json: 'day6.json', needs: ['shore', 'town', 'front3', 'terrace', 'harbour'], size: 892715, build: () => import('./day6.js').then(m => m.buildDay6) };
addDay('L09', { needs: ['morning8', 'beach', 'ship8'], build: async () => () => { } }, { level: DAY8, talk: TALK6, food: FOOD6 });
addDay('L10', { needs: ['beach'], build: async () => () => { } }, { level: DAY9, food: FOOD6 });
import { DAY10, TALK7, FOOD7 } from './day7_data.js';
addDay('L11', { json: 'day7.json', needs: ['halls', 'homes', 'shore', 'town', 'plane', 'rooms', 'cat'], size: 654560, build: () => import('./day7.js').then(m => m.buildDay7) }, { level: DAY10, talk: TALK7, food: FOOD7 });
import { trim } from './plan.js'; for (const id in LEVELS) trim(id, LEVELS[id]);
const shot = matchMedia('(pointer:coarse)').matches ? 'Tap Photo' : 'Press F'; for (const id in LEVELS) for (const s of LEVELS[id].steps) s.hint = s.hint.replace('{photo}', shot);
