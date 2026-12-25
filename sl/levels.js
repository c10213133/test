// Registry of days. Each day lives in its own files: dayN_data.js (steps, talk, food), dayN.js (scenes), and its models (build_*.py -> *.json).
import { TRIP, DAYS, LEVELS, TALK, FOOD } from './data.js';
export { TRIP, DAYS, LEVELS, TALK, FOOD };
// id -> { json: model file, size: its bytes (progress bar; pack.py fills it in), needs: other entries that must stand first, build: () => Promise<(world, models) => void> }
// days.js builds the entries a day needs when it starts and frees them when another day does, so build() may run many times.
export const REG = {};
const BASE = {}; // several days may use the same food names, so each day puts its own lines back when it starts
export const useFood = id => Object.assign(FOOD, BASE, LEVELS[id].food);
export function addDay(id, reg, { level, talk = {}, food = {} }) {
  REG[id] = reg; LEVELS[id] = level; level.food = food; Object.assign(TALK, talk); Object.assign(FOOD, food); const d = DAYS.find(q => q.id === id); if (d) d.open = true;
}
// models that several days share: REG.name = { json, size, build }, then needs: ['name'] in the day
REG.inside = { json: 'inside.json', size: 268725, build: () => import('./day1.js').then(m => m.kitMore) };
REG.snow = { json: 'snow.json', size: 128142, build: () => import('./day1.js').then(m => m.kitMore) };
REG.beasts = { json: 'beasts.json', size: 63123, build: () => import('./day1.js').then(m => m.kitMore) };
// one line for every day. The id is the name of its files: day2 -> day2_data.js, day2.js (zones.py and the tests rely on it)
import { LEVEL as L1, TALK as T1, FOOD as F1 } from './day1_data.js';
addDay('day1', { needs: ['inside', 'snow', 'beasts'], build: () => import('./day1.js').then(m => m.buildDay1) }, { level: L1, talk: T1, food: F1 });

// hints name the right button: phones have a Photo button, keyboards have F
const shot = matchMedia('(pointer:coarse)').matches ? 'Tap Photo' : 'Press F'; for (const id in LEVELS) for (const s of LEVELS[id].steps) s.hint = s.hint.replace('{photo}', shot);
