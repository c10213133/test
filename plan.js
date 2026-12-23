// The pace of the trip: play a thing properly the first time, then let a caption tell it.
// cut: steps left out. set: changes to a step. caps: new captions. ch: chapters by first step (null drops one).
const T = (h, m = 0) => h * 60 + m;
export const PLAN = {
  '0101': { set: { coins: { count: ['bowl0', 'bowl2', 'bowl4'] }, dinner: { task: 'Try two dishes', count: ['crab', 'tomyum'] } }, ch: { host: 'Two dishes and the sunset' } },
  '0102': { cut: ['rest'], set: { lunch: { task: 'Taste two fruits at Tor Kor', hint: 'Durian first, if you dare', count: ['d3durian', 'd3mango'] }, dinner: { task: 'Taste two dishes on Yaowarat', count: ['d3roll', 'd3toast'] }, neon: { quiet: ['Good night, Bangkok', 'Another massage, warm oil, two sleepy bears.'] } },
    ch: { lunch: 'Durian and mango', dinner: 'Two dishes under the neon', rest: null } },
  '0103': { set: { breakfast3: { task: 'Order breakfast', hint: 'On the buffet', count: ['b_rice', 'b_coffee'] }, snacks3: { task: 'Buy three snacks from the boats', count: ['fl_noodle', 'fl_krok', 'fl_fruit'] }, drinks3: { task: 'Try a sunset drink', hint: 'The blue one, on the bar', count: ['d_blue'] }, dinner3: { task: 'Share two dishes', count: ['t_curry', 't_basil'] } },
    ch: { breakfast3: 'Rice soup, coffee and a very early van', rent3: 'Paddle a boat and buy three snacks', drinks3: 'One drink and one sunset', host3: 'Two dishes under the lights' } },
  '0104': { cut: ['break4', 'drinks4', 'check4', 'gate4', 'driver4', 'gear4'], intro: '9:00 AM, after a quick breakfast',
    set: { treats4: { task: 'Try two cafe treats', count: ['c_latte', 'c_cake'] }, float4: { at: T(10) }, dinner4: { hint: 'On the deck tables', task: 'Share a seaside dinner', count: ['p_prawns', 'p_fish'] }, board4: { at: T(20, 30), gives: ['l_fins', 'l_suits', 'l_masks', 'l_snacks'], hint: 'The bags are on board. The boat leaves at 21:00' } },
    caps: { air4: ['To Phuket', 'Bags in, gate 5, and up. 2:30 PM'], sea4: ['Phuket', 'Straight to dinner by the harbour, 7:30 PM'], pool4: ['Rooftop pool', '10:00 AM, one last float in Bangkok'] },
    ch: { break4: null, treats4: 'Two treats and a hug on the sofa', drinks4: 'One slow float', check4: null, driver4: null, fly4: ['Flight to Phuket', '14:30', 'A window seat over the Andaman Sea'], gear4: 'Cross the gangway and sail at 21:00' } },
  '0105': { cut: ['stop2', 'stop3'], set: { whale: { quiet: ['Back on deck', 'Hot tea, dry towels and one very full log book.'] } } },
  '0108': { cut: ['stopA', 'stopB', 'lunch8', 'rinse8', 'crew8', 'check8', 'dinner8', 'spa8'],
    set: { moray: { quiet: ['Last dive done', 'Rinse the gear, hang it in the sun, have some curry.'] }, lastsea: { at: T(13) }, pool8: { task: 'Order at the pool bar', count: ['p_sunset', 'p_satay'] }, golden8: { quiet: ['Good night, Phuket', 'Grilled fish on the roof, then straight to bed.'] } },
    caps: { deck8: ['Andaman Sea', '1:00 PM, dry, warm and full of curry'], roof8: ['Hillside hotel', 'Checked in, showered, and up to the roof. 5:00 PM'] }, ch: { lunch8: ['The last island', '13:00', 'One more look at the sea'], guide8: 'Log book stamp and the van', check8: null, pool8: 'Satay, sunset and one bold gull', dinner8: null, spa8: null } },
  '0109': { cut: ['bf9', 'lazy9', 'nap9', 'dinner9', 'spa9'], intro: '8:30 AM, after a slow breakfast',
    set: { bed9: { at: T(8, 30) }, pool9: { task: 'Float up to the swim-up bar', count: ['q_sunset', 'q_melon'] }, stars9: { quiet: ['Good night', 'Nothing hurts. Nothing hurries.'] } },
    caps: { eve9: ['Swim-up bar', 'Lunch, a nap, no plans. Then golden hour'], star9: ['The starry pool', 'After dinner, 8:20 PM'] }, ch: { bf9: 'A daybed and a cloud', lazy9: null, dinner9: null, dip9: 'Lights in the water' } },
  '0110': { cut: ['bf10', 'check10', 'gate10', 'lunch10', 'check840', 'lounge10', 'gate840', 'unpack'], intro: '8:30 AM, the last morning in Phuket',
    set: { pack10: { at: T(8, 30), task: 'Pack the suitcase', count: ['k_mask', 'k_log', 'k_hat', 'k_jar'] }, wall: { at: T(23, 40) } },
    caps: { cab1: ['To Bangkok', 'Bags checked, belts on. 11:50 AM'], cab2: ['Going home', 'Noodles, a quiet lounge, and one more flight. 6:35 PM'] }, ch: { bf10: 'A view and a suitcase', check10: null, lunch10: null, lounge10: null, unpack: 'Photos, the sofa and the lamp' } },
};
const STAMPS = { '0102': 13, '0104': 8, '0108': 14, '0109': 10, '0110': 6 }; // what is left to find in the places that remain
export function trim(id, L) {
  const P = PLAN[id]; if (!P) return L; const old = L.steps, cut = P.cut || [], steps = old.filter(s => !cut.includes(s.id)).map(s => P.set?.[s.id] ? { ...s, ...P.set[s.id] } : s);
  const ch = []; for (const [i, name, clock, note] of L.chapters) { const c = P.ch?.[old[i].id]; if (c === null) continue; let k = i; while (k < old.length && cut.includes(old[k].id)) k++; if (!old[k]) continue; const at = steps.findIndex(s => s.id === old[k].id); if (ch.some(q => q[0] === at)) continue; ch.push(Array.isArray(c) ? [at, ...c] : [at, name, clock, c || note]); }
  if (P.ch?.fly4) { const at = steps.findIndex(s => s.id === 'fly4'); ch.push([at, ...P.ch.fly4]); ch.sort((a, b) => a[0] - b[0]); }
  if (steps[0].at) { const h = steps[0].at; ch[0] = [0, ch[0][1], `${String(h / 60 | 0).padStart(2, '0')}:${String(h % 60).padStart(2, '0')}`, ch[0][3]]; }
  return Object.assign(L, { steps, chapters: ch, caps: { ...L.caps, ...P.caps }, intro: P.intro || L.intro, stamps: STAMPS[id] || L.stamps });
}
