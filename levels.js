// Registry of days. Each day lives in its own files: dayN_data.js (steps, talk, food), dayN.js (scenes), dayN.json (models).
import { DAYS, LEVELS, TALK, FOOD } from './data.js';
export { DAYS, LEVELS, TALK, FOOD };
// id -> { json: model file, size: its bytes (progress bar), build: () => Promise<(world, models) => void> }
export const REG = {
  '0101': { json: 'day2.json', size: 6849446, build: () => import('./day2.js').then(m => m.buildDay2) },
};
const BASE = { ...FOOD }; // several days use the same food names, so each day puts its own lines back when it starts
export const useFood = id => Object.assign(FOOD, BASE, LEVELS[id].food);
export function addDay(id, reg, { level, talk = {}, food = {} }) {
  REG[id] = reg; LEVELS[id] = level; level.food = food; Object.assign(TALK, talk); Object.assign(FOOD, food); const d = DAYS.find(q => q.id === id); if (d) d.open = true;
}
// add new days below, one line each
REG.morning8 = { json: 'wreck.json', size: 742546, needs: ['0105'], build: () => import('./day8_dive.js').then(m => m.buildMorningDives) };
import { LEVEL as L5, TALK as T5, FOOD as F5 } from './day5_data.js';
addDay('0105', { json: 'day5.json', size: 2804162, build: () => import('./day5.js').then(m => m.buildDay5) }, { level: L5, talk: T5, food: F5 });
import { LEVEL as L0102, TALK as T0102, FOOD as F0102 } from './day3_data.js'; addDay('0102', { json: 'day3.json', size: 3348390, build: () => import('./day3.js').then(m => m.buildDay3) }, { level: L0102, talk: T0102, food: F0102 });
import { LEVEL as L4, TALK as T4, FOOD as F4 } from './day4_data.js'; addDay('0103', { json: 'day4.json', size: 4091658, build: () => import('./day4.js').then(m => m.buildDay4) }, { level: L4, talk: T4, food: F4 });
import { LEVEL as L5b, TALK as T5b, FOOD as F5b } from './day5b_data.js'; addDay('0104', { json: 'day5b.json', size: 1796178, build: () => import('./day5b.js').then(m => m.buildDay5b) }, { level: L5b, talk: T5b, food: F5b });
import { DAY8, DAY9, TALK6, FOOD6 } from './day6_data.js';
const beach = { json: 'day6.json', size: 2739438, build: () => import('./day6.js').then(m => (w, g) => { if (g) m.buildDay6(w, g); beach.json = null; }) }; // 1/8 and 1/9 share models and scenes
// 1/8 starts with two morning dives, so it also needs the reef builder and the wreck
addDay('0108', { get json() { return beach.json; }, get size() { return beach.size; }, needs: ['morning8'], build: beach.build }, { level: DAY8, talk: TALK6, food: FOOD6 });
addDay('0109', beach, { level: DAY9, food: FOOD6 });
import { DAY10, TALK7, FOOD7 } from './day7_data.js';
addDay('0110', { json: 'day7.json', size: 2093486, build: () => import('./day7.js').then(m => m.buildDay7) }, { level: DAY10, talk: TALK7, food: FOOD7 });
// a shorter, livelier trip: see plan.js
import { trim } from './plan.js'; for (const id in LEVELS) trim(id, LEVELS[id]);
