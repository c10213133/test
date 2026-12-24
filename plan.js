// The pace of the trip: play a thing properly the first time, then let a caption tell it.
// cut: steps left out. set: changes to a step. caps: new captions. ch: chapters by first step (null drops one).
const T = (h, m = 0) => h * 60 + m;
export const PLAN = {
  '0101': { set: { coins: { count: ['bowl0', 'bowl2', 'bowl4'] }, dinner: { task: 'Try two dishes', count: ['crab', 'tomyum'] } }, ch: { host: 'Two dishes and the sunset' } },
  '0102': { cut: ['home', 'rest'], caps: { torkor: ['Tor Kor market', 'One slow drive back, then lunch. 2:00 PM'] }, set: { lunch: { task: 'Taste two fruits at Tor Kor', hint: 'Durian first, if you dare', count: ['d3durian', 'd3mango'] }, dinner: { task: 'Taste two dishes on Yaowarat', count: ['d3roll', 'd3toast'] }, neon: { quiet: ['Good night, Bangkok', 'Another massage, warm oil, two sleepy bears.'] } },
    ch: { lunch: 'Durian and mango', dinner: 'Two dishes under the neon', rest: null } },
  '0103': { set: { breakfast3: { task: 'Order breakfast', hint: 'On the buffet', count: ['b_rice', 'b_coffee'] }, snacks3: { task: 'Buy three snacks from the boats', count: ['fl_noodle', 'fl_krok', 'fl_fruit'] }, dinner3: { task: 'Share two dishes', count: ['t_curry', 't_basil'] } },
    ch: { breakfast3: 'Rice soup, coffee and a very early van', rent3: 'Paddle a boat and buy three snacks', host3: 'Two dishes under the lights' } },
  '0104': { cut: ['break4', 'drinks4', 'check4', 'gate4', 'driver4', 'gear4'], intro: '9:00 AM, after a quick breakfast',
    set: { treats4: { task: 'Try two cafe treats', count: ['c_latte', 'c_cake'] }, float4: { at: T(10) }, board4: { at: T(20), gives: ['l_fins', 'l_suits', 'l_masks', 'l_snacks'], hint: 'The bags are on board. Dinner is at 20:30' } },
    caps: { air4: ['To Phuket', 'Bags in, gate 5, and up. 2:30 PM'], pier4: ['Phuket', 'Straight to the pier, 8:00 PM'], pool4: ['Rooftop pool', '10:00 AM, one last float in Bangkok'] },
    ch: { break4: null, treats4: 'Two treats and a hug on the sofa', drinks4: 'One slow float', check4: null, driver4: null, fly4: ['Flight to Phuket', '14:30', 'A window seat over the Andaman Sea'], gear4: 'The bags are on board. So are the bears' } },
  '0105': { cut: ['stop2', 'stop3'], set: { whale: { quiet: ['Back on deck', 'Hot tea, dry towels and one very full log book.'] } } },
  '0108': { cut: ['stopA', 'stopB', 'rinse8', 'crew8', 'check8', 'dinner8', 'spa8'],
    set: { moray: { quiet: ['Last dive done', 'Rinse the gear, hang it in the sun. What smells so good?'] }, lastsea: { at: T(13) }, pool8: { task: 'Order at the pool bar', count: ['p_sunset', 'p_satay'] }, golden8: { quiet: ['Good night, Phuket', 'Grilled fish on the roof, then straight to bed.'] } },
    caps: { deck8: ['Andaman Sea', '12:00 PM, still dripping, very hungry'], roof8: ['Hillside hotel', 'Checked in, showered, and up to the roof. 5:00 PM'] }, ch: { lunch8: ['Lunch on board', '12:00', 'A buffet at sea and one last island'], guide8: 'Log book stamp and the van', check8: null, pool8: 'Satay, sunset and one bold gull', dinner8: null, spa8: null } },
  '0109': { cut: ['bf9', 'lazy9', 'nap9', 'dinner9', 'spa9'], intro: '8:30 AM, after a slow breakfast',
    set: { bed9: { at: T(8, 30) }, pool9: { task: 'Float up to the swim-up bar', count: ['q_sunset', 'q_melon'] }, stars9: { quiet: ['Good night', 'Nothing hurts. Nothing hurries.'] } },
    caps: { eve9: ['Swim-up bar', 'Lunch, a nap, no plans. Then golden hour'], star9: ['The starry pool', 'After dinner, 8:20 PM'] }, ch: { bf9: 'A daybed and a cloud', lazy9: null, dinner9: null, dip9: 'Lights in the water' } },
  '0110': { cut: ['bf10', 'check10', 'gate10', 'lunch10', 'check840', 'lounge10', 'gate840', 'unpack'], intro: '8:30 AM, the last morning in Phuket',
    set: { pack10: { at: T(8, 30), task: 'Pack the suitcase', count: ['k_mask', 'k_log', 'k_hat', 'k_jar'] }, wall: { at: T(23, 40) } },
    caps: { cab1: ['To Bangkok', 'Bags checked, belts on. 11:50 AM'], cab2: ['Going home', 'Noodles, a quiet lounge, and one more flight. 6:35 PM'] }, ch: { bf10: 'A view and a suitcase', check10: null, lunch10: null, lounge10: null, unpack: 'Photos, the sofa and the lamp' } },
};
// a line when a step is done. Steps with food, a quiet fade or their own scene already have one.
const DONE = {
  1231: { ticket: 'Middle Bear: "Can I hold the tickets?"', hotel: 'Big Bear: "The bed is huge. We test it later."', ferry: 'Middle Bear: "A boat to another boat!"', checkin: 'Big Bear: "Party of two. That is us."', board: 'Middle Bear: "Top deck! Top deck!"', photoArun: 'Middle Bear: "It glows like a candle."', photoBridge: 'Big Bear: "Smile, bridge."' },
  '0101': { chedi: 'Middle Bear: "So shiny, I had to squint."', buddha: 'Big Bear: "Now that is a proper nap."', exit: 'Middle Bear: "Lunch! Lunch! Lunch!"', canal: 'Big Bear: "Parked it. Mostly."', prang: 'Middle Bear: "My neck is the tall one now."', ferry2: 'Big Bear: "Dinner is calling."', sunset: 'Both bears say nothing for a while.' },
  '0102': { giraffe: 'Middle Bear: "It has eyelashes like fans!"', rhino: 'Big Bear: "Mud bath. Very wise."', lion: 'Middle Bear: "Shhh. Big cat, big nap."', home: 'Ranger: "Not one scratch on the jeep. Bravo!"', cross: 'Big Bear: "One market down. A thousand stalls to go."', tuk: 'Middle Bear: "Wheeee, already!"', oldcar: 'Big Bear: "Old, round and covered in flowers. I like it."', mural: 'Middle Bear: "That fish is bigger than our boat."', cat: 'The cat has decided to keep them.' },
  '0103': { guide3: 'Middle Bear: "First in the van! I get the window."', rent3: 'Big Bear: "I paddle, you point at food."', flowers3: 'Middle Bear: "It smells like a whole garden."', dock3: 'Big Bear: "Dry paws. A small miracle."', sign3: 'Big Bear: "Four hundred years. Imagine the stories."', prang3: 'Middle Bear: "How many bricks is that?"', head3: 'Both bears bow a little lower.', chedis3: 'Big Bear: "Three in a row, all standing tall."', sunset3: 'Big Bear: "The sun is going to bed. Wait. What is that tree doing?"', glow3: 'Middle Bear: "I want one for the living room."', host3: 'Middle Bear: "Can the lights come home with us?"' },
  '0104': { hug4: 'Middle Bear: "Best treat of the morning."', float4: 'Big Bear: "I could be a boat."' },
  '0105': { wake6: 'Big Bear: "Shoes off, fins on. Let us go!"', stars6: 'Both bears sleep like two very happy stones.', guide: 'Middle Bear: "Buddy check! You are my buddy. Check."', turtle: 'Middle Bear: "It winked at me. I am sure."', clown: 'Big Bear: "Tiny fish. Enormous frown."', land6: 'Big Bear: "Steps, then ropes, then a nap."', rock6: 'Middle Bear: "I can see our boat! It is as small as me!"', octopus: 'Middle Bear: "Eight arms. Imagine the hugs."', glow: 'Middle Bear: "We are made of stars!"', manta: 'Big Bear: "Like a blanket that learned to fly."', garden: 'Middle Bear: "A purple mountain, under the sea!"', seahorse: 'Big Bear: "How did you even see that?"' },
  '0108': { batfish: 'Middle Bear: "They swim like flying plates."', wreck: 'Big Bear: "The fish got the best rooms."', lastsea: 'Middle Bear: "Bye, sea. Thank you, sea."', guide8: 'Middle Bear: "A stamp! For me!"', van8: 'Big Bear falls asleep before the first corner.' },
  '0109': { cloud9: 'Middle Bear: "That one is you. That small one is me."', sunset9: 'Big Bear: "Same sun. Better seat."', stars9: 'Middle Bear: "We are up there AND down here."' },
  '0110': { isles: 'Middle Bear: "I can almost see our boat."', lights: 'Big Bear: "One of those lights is ours."', wall: 'Middle Bear: "Can we go again tomorrow?"' },
};
const STAMPS = { '0102': 13, '0104': 8, '0108': 14, '0109': 10, '0110': 6 }; // what is left to find in the places that remain
export function trim(id, L) {
  for (const s of L.steps) if (DONE[id]?.[s.id]) s.done = DONE[id][s.id]; const P = PLAN[id]; if (!P) return L; const old = L.steps, cut = P.cut || [], steps = old.filter(s => !cut.includes(s.id)).map(s => P.set?.[s.id] ? { ...s, ...P.set[s.id] } : s);
  const ch = []; for (const [i, name, clock, note] of L.chapters) { const c = P.ch?.[old[i].id]; if (c === null) continue; let k = i; while (k < old.length && cut.includes(old[k].id)) k++; if (!old[k]) continue; const at = steps.findIndex(s => s.id === old[k].id); if (ch.some(q => q[0] === at)) continue; ch.push(Array.isArray(c) ? [at, ...c] : [at, name, clock, c || note]); }
  if (P.ch?.fly4) { const at = steps.findIndex(s => s.id === 'fly4'); ch.push([at, ...P.ch.fly4]); ch.sort((a, b) => a[0] - b[0]); }
  if (steps[0].at) { const h = steps[0].at; ch[0] = [0, ch[0][1], `${String(h / 60 | 0).padStart(2, '0')}:${String(h % 60).padStart(2, '0')}`, ch[0][3]]; }
  return Object.assign(L, { steps, chapters: ch, caps: { ...L.caps, ...P.caps }, intro: P.intro || L.intro, stamps: STAMPS[id] || L.stamps });
}
