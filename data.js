// Itinerary: one entry per day, taken from the trip spreadsheet.
export const DAYS = [
  { id: '1231', d: 'Day 1', title: "New Year's Eve cruise", place: "Taiwan → Bangkok", open: true, plan: ["06:05 High-speed rail", '08:00 Lounge', '10:05 Flight Taiwan to Bangkok', '16:00 Hotel check-in', '17:00 ICONSIAM & SOOKSIAM', '19:00 Cruise check-in', '20:45 White Orchid countdown cruise'] },
  { id: '0101', d: 'Day 2', open: true, title: "Grand Palace and longtail boat", place: "Bangkok", plan: ['09:00 Grand Palace, Emerald Buddha', '11:00 Wat Pho', '14:30 Longtail canal trip, Wat Arun', '17:30 Dinner at Horsamut', '20:00 Thai massage'] },
  { id: '0102', d: 'Day 3', title: "Safari and markets", place: "Bangkok", plan: ['08:20 Safari World', '14:00 Tor Kor food market', '15:00 Chatuchak Weekend Market', '16:00 Talat Noi old town', '18:00 Dinner in Chinatown', '20:00 Massage'] },
  { id: '0103', d: 'Day 4', title: "Floating market and Ayutthaya", place: "Bangkok and Ayutthaya", plan: ['06:30 Breakfast', '07:00 Floating market and Ayutthaya day tour', '18:00 Skybar', '20:00 Dinner'] },
  { id: '0104', d: 'Day 5', title: "Fly to Phuket", place: "Bangkok → Phuket", plan: ['09:00 Café', '10:00 Pool Bar', '14:30 Flight Bangkok to Phuket', '17:30 Airport pickup', '21:00 Liveaboard departs'] },
  { id: '0105', d: 'Day 6–8', title: 'Liveaboard diving', place: 'Similan and Surin areas', plan: ['Three days of dives in one level', 'West of Eden', 'Koh Bon', 'Numchai Bay night dive', 'Tachai Pinnacle', 'Richelieu Rock'] },
  { id: '0108', d: 'Day 9', title: "Boonsung Wreck", place: "Andaman Sea → Phuket", plan: ['07:00 Tachai Island', '10:30 Boonsung Wreck', '14:00 Back to the pier', '17:00 Pool Bar', '21:00 Massage'] },
  { id: '0109', d: 'Day 10', title: "Free day", place: "Phuket", plan: ['08:00 Breakfast', '10:30 Infinity pool', '17:00 Pool Bar', '19:00 Dinner', '21:00 Massage'] },
  { id: '0110', d: 'Day 11', title: "Home", place: "Phuket → Bangkok → Taiwan", plan: ['08:00 Breakfast', '11:50 Flight Phuket to Bangkok', '16:00 Lounge', '18:35 Flight Bangkok to Taiwan'] },
];

// Level 1 steps. zone: where it happens; at: clock when the zone starts; by: on-time limit (minutes).
const T = (h, m = 0) => h * 60 + m;
export const STEPS = [
  { id: 'ticket', zone: 'hsr', at: T(5, 45), task: 'Collect the tickets', hint: 'Walk up to the staff and interact', target: 'staff' },
  { id: 'train', zone: 'hsr', task: 'Board at Car 7', hint: 'Departs 06:05', target: 'door', by: T(6, 5) },
  { id: 'lounge', zone: 'lounge', at: T(8), task: 'Refuel in the lounge', hint: 'Cocktail, bubble tea and sushi', target: 'taste', count: ['cocktail', 'boba', 'sushi'] },
  { id: 'gate', zone: 'lounge', task: 'Go to the gate', hint: 'Departs 10:05', target: 'gate', by: T(10, 5) },
  { id: 'hotel', zone: 'hotel', at: T(16), task: 'Check in at the hotel', hint: 'Reception is inside the lobby', target: 'desk' },
  { id: 'bts', zone: 'hotel', task: 'Take the BTS from On Nut', hint: 'The gates are across the skywalk', target: 'bts' },
  { id: 'food', zone: 'icon', at: T(17), task: 'Eat at three SOOKSIAM stalls', hint: 'The stalls are inside the mall', target: 'taste', count: ['noodle', 'moo', 'coco'] },
  { id: 'ferry', zone: 'icon', task: 'Take the ferry to River City', hint: 'Check-in opens at 19:00', target: 'ferry' },
  { id: 'checkin', zone: 'pier', at: T(19), task: 'Check in at Pier 3', hint: 'White Orchid 3', target: 'counter', by: T(20) },
  { id: 'board', zone: 'pier', task: 'Show the crew your boarding pass', hint: 'Sails at 20:45', target: 'crew' },
  { id: 'buffet', zone: 'boat', at: T(20, 45), task: 'Enjoy the buffet', hint: 'The buffet is at the stern', target: 'buffet' },
  { id: 'photoArun', zone: 'boat', task: 'Photograph Wat Arun', hint: 'Raise the camera, line it up and shoot', photo: 'arun' },
  { id: 'photoBridge', zone: 'boat', task: 'Photograph Rama VIII Bridge', hint: 'The bridge is ahead of the bow', photo: 'bridge' },
  { id: 'firework', zone: 'boat', task: 'Photograph the fireworks', hint: 'Go to the front deck and aim at the sky', photo: 'fire' },
];

export const TALK = {
  staff: ['Station staff', ['Good morning! Here are your two tickets, Car 7.', 'The train leaves at 06:05 sharp, right from this platform.']],
  gate: ['Gate agent', ['The flight to Bangkok is now boarding.', 'Bangkok is one hour behind Taiwan, so remember to change your watch!']],
  desk: ['Receptionist', ['Sawasdee ka, and welcome! Your room is ready.', 'The skywalk outside goes straight to BTS On Nut.']],
  bts: ['BTS staff', ['For ICONSIAM, ride to Saphan Taksin.', 'From there, a boat takes you across to the mall.']],
  ferry: ['Ferry crew', ['River City is just across the water. It only takes a few minutes.']],
  counter: ['Check-in desk', ['White Orchid 3, party of two. You are all set.', 'Here is your boarding pass. Please see the crew by the boat.']],
  crew: ['Deck crew', ['Welcome aboard! The top deck has the best view.', 'Whatever you do, do not miss the fireworks at midnight.']],
  buffet: ['Chef', ['The grilled prawns are fresh off the fire, with tropical fruit beside them.', 'Take plenty. It is going to be a long night!']],
};
export const TALK2 = {
  officer: ['Palace officer', ['Good morning! Shoulders and knees must be covered here.', 'These sarongs will do nicely. Two tickets, and enjoy the palace.']],
  pier: ['Boat driver', ['A ride through the Thonburi canals? You take the tiller today!', 'Keep off the banks, and pick up the lotus flowers on the way.']],
  ferry2: ['Ferry crew', ['Back across to Tha Tien. Your dinner table is right on the water.']],
  host: ['Host', ['Welcome to Horsamut. Your river tables are ready.', 'Pomelo salad, crab with yellow chilli, and tom yum. Enjoy!']],
  therapist: ['Therapist', ['You have walked a long way today. Please lie down.', 'Breathe out each time the ring closes.']],
};
Object.assign(TALK, TALK2);
export const FOOD = {
  padthai: ['pad thai', 'Big Bear: "Lunch is the best temple stop."', 'f_padthai'], pomelo: ['pomelo salad', 'Middle Bear: "It pops when you chew!"', 'f_pomelo'], crab: ['crab with yellow chilli', 'Big Bear: "Spicy. Very spicy. More, please."', 'f_crab'], tomyum: ['tom yum', 'Middle Bear: "My nose is running and I love it."', 'f_tomyum'],
  ...Object.fromEntries([0, 1, 2, 3, 4, 5].map(i => ['bowl' + i, ['bowl', ['Clink. One for luck.', 'Clink. One for safe travels.', 'Clink. One for calm seas.', 'Clink. One for good friends.', 'Clink. One for more mango.', 'Clink. One for the way home.'][i]]])),
  cocktail: ['cocktail', 'Big Bear: "Tastes like a sunrise."', 'f_cocktail'], boba: ['bubble tea', 'Middle Bear: "One last cup before we fly!"', 'f_boba'], sushi: ['sushi', 'Middle Bear: "The salmon is mine."', 'f_sushi'],
  mango: ['mango sticky rice', 'Middle Bear: "So sweet! One more, please!"', 'f_mango'], noodle: ['boat noodles', 'Big Bear: "Tiny bowl, big flavour."', 'f_noodle'],
  moo: ['pork skewers and Thai tea', 'Big Bear: "Not a scrap left on the stick."', 'f_moo'], coco: ['coconut ice cream', 'Middle Bear: "Can I eat the bowl too?"', 'f_coco'],
};

// Levels that can be played. chapters: [first step, name, clock, note] - each one is a place the player can start from.
export const LEVELS = {
  1231: {
    steps: STEPS, stamps: 14, day: 'Day 1', intro: '5:45 AM, high-speed rail platform', end: 'Happy New Year! Level 1 complete', next: 'Next stop, Day 2: the Grand Palace, Wat Pho, a longtail boat and Wat Arun.',
    caps: { lounge: ['Airport in Taiwan', '8:00 AM, the lounge'], hotel: ['Bangkok', '4:00 PM, our hotel'], icon: ['ICONSIAM', 'BTS to Saphan Taksin, then a boat across the river'], pier: ['River City', '7:00 PM, Pier 3'], boat: ['White Orchid 3', '8:45 PM, setting sail'] },
    chapters: [[0, 'High-speed rail', '05:45', 'Tickets and the 06:05 train'], [2, 'Airport lounge', '08:00', 'Cocktail, bubble tea, sushi, gate'], [4, 'Bangkok hotel', '16:00', 'Check in and ride the BTS'], [6, 'ICONSIAM', '17:00', 'Three stalls at SOOKSIAM'], [8, 'River City Pier 3', '19:00', 'Cruise check-in'], [10, 'White Orchid cruise', '20:45', 'Buffet, Wat Arun, Rama VIII Bridge'], [13, 'Midnight fireworks', '23:59', 'Countdown on the river']],
  },
  '0101': {
    stamps: 14, day: 'Day 2', intro: '9:00 AM, the Grand Palace', end: 'Level 2 complete', next: 'Next stop, Day 3: Safari World, Chatuchak and Chinatown.',
    steps: [
      { id: 'dress', zone: 'palace', at: T(9), task: 'Get tickets and cover up', hint: 'The officer lends sarongs', target: 'officer' },
      { id: 'chedi', zone: 'palace', task: 'Photograph the Golden Chedi', hint: 'Raise the camera, line it up and shoot', photo: 'chedi' },
      { id: 'hall', zone: 'palace', task: 'Visit the Emerald Buddha', hint: 'The blue-roofed hall. No photos inside', target: 'hall', prompt: 'Go in quietly', quiet: ['Emerald Buddha', 'Hats off, cameras away. A quiet moment.'] },
      { id: 'buddha', zone: 'watpho', at: T(11), task: 'Photograph the Reclining Buddha', hint: '46 metres long', photo: 'buddha' },
      { id: 'coins', zone: 'watpho', task: 'Drop coins in the bronze bowls', hint: 'The row is behind the Buddha', target: 'taste', count: ['bowl0', 'bowl1', 'bowl2', 'bowl3', 'bowl4', 'bowl5'] },
      { id: 'exit', zone: 'watpho', task: 'Walk out to Tha Tien', hint: 'The exit is by the feet', target: 'exit', prompt: 'Go to lunch' },
      { id: 'lunch', zone: 'tien', at: T(12), task: 'Have lunch at Tha Tien', hint: 'Two stalls on the street', target: 'taste', count: ['padthai', 'mango'] },
      { id: 'pier', zone: 'tien', task: 'Board a longtail boat', hint: 'The pier is by the water', target: 'pier', by: T(14, 30) },
      { id: 'canal', zone: 'canal', at: T(14, 30), task: 'Steer through the canals', hint: 'Collect lotus flowers', drive: true },
      { id: 'prang', zone: 'arun', at: T(16), task: 'Photograph the great prang', hint: 'It is taller than it looks. Aim high', photo: 'prang' },
      { id: 'ferry2', zone: 'arun', task: 'Take the ferry back', hint: 'Dinner is at 17:30', target: 'ferry2', by: T(17, 30) },
      { id: 'host', zone: 'dinner', at: T(17, 30), task: 'Meet the host at Horsamut', hint: 'By the terrace entrance', target: 'host' },
      { id: 'dinner', zone: 'dinner', task: 'Try three dishes', hint: 'They are on the river tables', target: 'taste', count: ['pomelo', 'crab', 'tomyum'] },
      { id: 'sunset', zone: 'dinner', task: 'Photograph Wat Arun at dusk', hint: 'Straight across the river', photo: 'sunset' },
      { id: 'spa', zone: 'massage', at: T(20), task: 'Enjoy a Thai massage', hint: 'Talk to the therapist', target: 'therapist', spa: true },
    ],
    caps: { watpho: ['Wat Pho', '11:00 AM, the Reclining Buddha'], tien: ['Tha Tien', '12:00 PM, lunch by the river'], canal: ['Thonburi canals', '2:30 PM, you have the tiller'], arun: ['Wat Arun', '4:00 PM, the Temple of Dawn'], dinner: ['Horsamut', '5:30 PM, a table on the water'], massage: ['Thai massage', '8:00 PM, at last'] },
    chapters: [[0, 'Grand Palace', '09:00', 'Sarongs, Golden Chedi, Emerald Buddha'], [3, 'Wat Pho', '11:00', 'Reclining Buddha and the 108 bowls'], [6, 'Tha Tien lunch', '12:00', 'Pad thai and mango sticky rice'], [8, 'Canal ride', '14:30', 'Steer the longtail boat'], [9, 'Wat Arun', '16:00', 'The great prang up close'], [11, 'Horsamut dinner', '17:30', 'Three dishes and the sunset'], [14, 'Thai massage', '20:00', 'Breathe with the ring']],
  },
};
