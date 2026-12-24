// Day 5: breakfast, a hug in a cafe, the pool bar, the flight, Phuket, on board, dinner on the upper deck, and she sails.
const T = (h, m = 0) => h * 60 + m;
export const TALK = {
  sofa4: ['Teal sofa', ['...']],
  agent4: ['Check-in agent', ['Good afternoon! Two seats to Phuket.', 'Your bags go on the belt here. Fins, masks and one very soft pillow. Perfect.', 'Boarding is at gate 5. Have a lovely flight, bears!']],
  driver4: ['Driver', ['Sawasdee khrap! Big Bear and Middle Bear? That is my sign, and that is my van.', 'Your boat is waiting at the pier. Dinner is on board, so bring that appetite.']],
};
export const FOOD = {
  m_noodle: ['noodle soup', 'Big Bear: "Last breakfast in Bangkok. I will take it slowly."'], m_mango: ['mango sticky rice', 'Middle Bear: "It is fruit, so it counts as breakfast."'], m_tea: ['milk tea', 'Middle Bear: "Orange, sweet and very awake!"'],
  c_croissant: ['croissant', 'Big Bear: "I am wearing most of it."'], c_latte: ['bear latte', 'Middle Bear: "Look, there is a bear in my cup!"'], c_cake: ['raspberry cake', 'Big Bear: "Two forks, please. Well, two paws."'],
  d_melon: ['watermelon shake', 'Middle Bear: "Summer in a glass!"'], d_coconut: ['coconut', 'Big Bear: "It comes with its own cup."'],
  p_prawns: ['grilled prawns', 'Middle Bear: "Lime on everything!"'], p_curry: ['yellow curry', 'Big Bear: "I could sail on this."'],
  l_fins: ['fins', 'Fins on board. Four big ones, four small paws.'], l_suits: ['wetsuits', 'Wetsuits on board. They are snug over fur.'], l_masks: ['masks', 'Masks on board. Middle Bear checked them twice.'], l_snacks: ['snack bag', 'Snacks on board. The most important bag.'],
};
export const LEVEL = {
  stamps: 12, day: 'Day 5', intro: '8:00 AM, breakfast on the terrace', end: 'Level 5 complete', next: 'Good night from the sea. Next stop, Day 6: three days of diving.',
  steps: [
    { id: 'break4', zone: 'morn4', at: T(8), task: 'Have breakfast', hint: 'Three things on the garden terrace', target: 'taste', count: ['m_noodle', 'm_mango', 'm_tea'] },
    { id: 'treats4', zone: 'cafe4', at: T(9), task: 'Try three cafe treats', hint: 'On the counter and the tables', target: 'taste', count: ['c_latte', 'c_croissant', 'c_cake'] },
    { id: 'sofa4', zone: 'cafe4', task: 'Find the teal sofa', hint: 'By the big window', target: 'sofa4', prompt: 'Sit down together' },
    { id: 'hug4', zone: 'cafe4', task: 'Share a big hug', hint: 'No hurry this morning', target: 'sofa4' },
    { id: 'drinks4', zone: 'pool4', at: T(10), task: 'Order two pool drinks', hint: 'At the bar under the parasols', target: 'taste', count: ['d_melon', 'd_coconut'] },
    { id: 'float4', zone: 'pool4', task: 'Hop in and float', hint: 'Go to the pool steps', target: 'steps4' },
    { id: 'check4', zone: 'dmk4', at: T(13), task: 'Check in for Phuket', hint: 'Follow the rope line to the desk', target: 'agent4' },
    { id: 'gate4', zone: 'dmk4', task: 'Go to gate 5', hint: 'Boarding starts soon. Be there by 14:10', target: 'gate4', prompt: 'Show the boarding passes', by: T(14, 10) },
    { id: 'fly4', zone: 'air4', at: T(14, 30), task: 'Fly to Phuket', hint: 'About an hour and a half', target: 'seat4' },
    { id: 'driver4', zone: 'hkt4', at: T(17, 30), task: 'Find your driver', hint: 'Look for a sign with your names', target: 'driver4' },
    { id: 'gear4', zone: 'pier4', at: T(20), task: 'Load the gear bags', hint: 'Four bags are waiting on the pier', target: 'taste', count: ['l_fins', 'l_suits', 'l_masks', 'l_snacks'] },
    { id: 'board4', zone: 'pier4', task: 'Go on board', hint: 'Cross the gangway. Dinner is at 20:30', target: 'gang4' },
    { id: 'dinner4', zone: 'din4', at: T(20, 30), task: 'Have dinner on board', hint: 'Lift the steel lids at the buffet', target: 'taste', count: ['p_prawns', 'p_curry'], verb: 'Try the' },
    { id: 'sail4', zone: 'din4', at: T(20, 57), task: 'Wave goodbye to Phuket', hint: 'At the rail, next to the buffet', target: 'rail4', prompt: 'Wave goodbye' },
  ],
  caps: { cafe4: ['Slow Paws Cafe', '9:00 AM, coffee and one long hug'], pool4: ['Rooftop pool', '10:00 AM, the bar is open'], dmk4: ['Don Mueang Airport', '1:00 PM, check-in for Phuket'], air4: ['To Phuket', 'Bangkok to Phuket, 14:30 to 16:00'], hkt4: ['Phuket', '5:30 PM, warm sea air'], pier4: ['The pier', '8:00 PM, the boat is waiting'], din4: ['Dinner on board', '8:30 PM, and at nine we sail'] },
  chapters: [[0, 'Terrace breakfast', '08:00', 'Noodles, mango and milk tea'], [1, 'Slow Paws Cafe', '09:00', 'Three treats and a hug on the sofa'], [4, 'Rooftop pool', '10:00', 'Two drinks and a float'], [6, 'Airport', '13:00', 'Check in and fly to Phuket'], [9, 'Phuket', '17:30', 'Meet the driver'], [10, 'Welcome aboard Raga', '20:00', 'Load the bags and cross the gangway'], [12, 'Dinner on board', '20:30', 'Hot dishes on the upper deck, and off we sail']],
};
