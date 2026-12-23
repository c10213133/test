// Day 3: Safari drive, Tor Kor market, Chatuchak, Talat Noi, Yaowarat, a short massage.
const T = (h, m = 0) => h * 60 + m;
export const LEVEL = {
  stamps: 14, day: 'Day 3', intro: '8:20 AM, a safari morning', end: 'Level 3 complete', next: 'Next stop, Day 4: a floating market and the old city of Ayutthaya.',
  star3: ['Gentle driving', 'Every animal happy', 'gentle reminders'],
  steps: [
    { id: 'jeep', zone: 'safari', at: T(8, 20), task: 'Meet the safari ranger', hint: 'At the thatched hut by the track', target: 'ranger' },
    { id: 'giraffe', zone: 'safari', task: 'Photograph the giraffes', hint: 'Follow the track. Press the camera when you are close', photo: 'giraffe' },
    { id: 'rhino', zone: 'safari', task: 'Photograph the rhinos', hint: 'They like the mud pool', photo: 'rhino' },
    { id: 'lion', zone: 'safari', task: 'Photograph the lions', hint: 'Asleep on the big warm rock', photo: 'lion' },
    { id: 'home', zone: 'safari', task: 'Drive back to the ranger', hint: 'Slow down for anyone crossing', drive: true },
    { id: 'lunch', zone: 'torkor', at: T(14), task: 'Taste three things at Tor Kor', hint: 'Durian, mango and river prawns', target: 'taste', count: ['d3durian', 'd3mango', 'd3prawn'] },
    { id: 'cross', zone: 'torkor', task: 'Cross over to Chatuchak', hint: 'The side door on the right', target: 'cross', prompt: 'Go to Chatuchak' },
    { id: 'souvenir', zone: 'chatu', at: T(15), task: 'Find three souvenirs', hint: 'The clock tower is in the middle', target: 'taste', count: ['d3pants', 'd3bag', 'd3bowl'] },
    { id: 'tuk', zone: 'chatu', task: 'Find the tuk-tuk driver', hint: 'Back where you came in', target: 'tukdriver' },
    { id: 'oldcar', zone: 'talat', at: T(16), task: 'Photograph the little old car', hint: 'In the yard, wearing flowers', photo: 'oldcar' },
    { id: 'mural', zone: 'talat', task: 'Photograph the carp mural', hint: 'At the far end of the alley', photo: 'mural' },
    { id: 'cat', zone: 'talat', task: 'Say hello to the alley cat', hint: 'On an engine crate, of course', target: 'alleycat' },
    { id: 'dinner', zone: 'yao', at: T(18), task: 'Taste three dishes on Yaowarat', hint: 'Look for the glowing carts', target: 'taste', count: ['d3roll', 'd3oyster', 'd3toast'] },
    { id: 'neon', zone: 'yao', task: 'Photograph the neon street', hint: 'Look up', photo: 'neon' },
    { id: 'rest', zone: 'rest', at: T(20), task: 'Lie down for a massage', hint: 'Talk to the therapist', target: 'masseuse', quiet: ['Zzz', 'Warm oil, soft music, two sleepy bears.'] },
  ],
  caps: { torkor: ['Tor Kor market', '2:00 PM, a very tidy lunch'], chatu: ['Chatuchak', '3:00 PM, the weekend market'], talat: ['Talat Noi', '4:00 PM, old alleys by the river'], yao: ['Yaowarat', '6:00 PM, dinner under the neon'], rest: ['Massage', '8:00 PM, tired paws'] },
  chapters: [[0, 'Safari drive', '08:20', 'Giraffes, rhinos, lions and a slow jeep'], [5, 'Tor Kor market', '14:00', 'Durian, mango, river prawns'], [7, 'Chatuchak', '15:00', 'Three souvenirs in a maze of stalls'], [9, 'Talat Noi', '16:00', 'Old car, mural and a cat'], [12, 'Yaowarat', '18:00', 'Three dishes under the neon'], [14, 'Massage', '20:00', 'A quiet end to the day']],
};
export const TALK = {
  ranger: ['Safari ranger', ['Good morning! The green jeep is yours. One slow lap around the park.', 'Animals always cross first, and paws stay inside the jeep.', 'Three photos, please: giraffes, rhinos and lions!']],
  tukdriver: ['Tuk-tuk driver', ['Talat Noi? Hop in! Bags on your lap, hats held tight.']],
  alleycat: ['Alley cat', ['Mrrrp.', 'Middle Bear is quite sure that means "Go and eat in Yaowarat."']],
  masseuse: ['Therapist', ['Safari, two markets, an old town and Chinatown? Your poor paws!', 'Lie down. You do not have to do anything at all.']],
};
export const FOOD = {
  d3durian: ['durian', 'Big Bear: "Smells brave. Tastes like custard."'], d3mango: ['ripe mango', 'Middle Bear: "This one is pure sunshine!"'], d3prawn: ['grilled river prawns', 'Big Bear: "As long as my paw!"'],
  d3pants: ['elephant trousers', 'Middle Bear: "They fit both of my legs in one!"'], d3bag: ['woven bag', 'Big Bear: "Room for snacks. Perfect."'], d3bowl: ['green glazed bowls', 'Middle Bear: "One for you, one for me."'],
  d3roll: ['peppery rolled noodles', 'Big Bear: "So much pepper! My ears are warm."'], d3oyster: ['crispy oyster omelette', 'Middle Bear: "Crunchy outside, wobbly inside."'], d3toast: ['charcoal toast with pandan custard', 'Middle Bear: "Why is green so tasty?"'],
};
