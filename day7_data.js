// Day 11: Phuket, Bangkok, Taiwan, home.
const T = (h, m = 0) => h * 60 + m;
const S = [
  { id: 'bf10', zone: 'morn10', at: T(8), task: 'Have one last breakfast', hint: 'The table is out on the balcony', target: 'taste', count: ['m_mango', 'm_toast', 'm_coffee'] },
  { id: 'pack10', zone: 'morn10', task: 'Pack the suitcase', hint: 'Four things are still around the room. Taxi at 09:15', target: 'taste', count: ['k_mask', 'k_log', 'k_hat', 'k_jar'], by: T(9, 15) },
  { id: 'check10', zone: 'hkt10', at: T(10), task: 'Check in for Bangkok', hint: 'Desk 3. Bags close at 10:50', target: 'check10', by: T(10, 50) },
  { id: 'gate10', zone: 'hkt10', task: 'Go through security to Gate 6', hint: 'Walk through the arch. Departs 11:50', target: 'gate10', by: T(11, 30) },
  { id: 'isles', zone: 'cab1', at: T(12, 10), task: 'Photograph the islands', hint: 'Walk to the open window, half way down the cabin', photo: 'isles' },
  { id: 'lunch10', zone: 'bkk10', at: T(14), task: 'Have lunch at the airport', hint: 'Two stalls near the arrivals door', target: 'taste', count: ['n_soup', 'n_mango'] },
  { id: 'checkHome', zone: 'bkk10', at: T(15), task: 'Check in for Taiwan', hint: 'At the far end of the hall', target: 'checkHome', by: T(15, 50) },
  { id: 'lounge10', zone: 'lounge10', at: T(16), task: 'Try the whole lounge bar', hint: 'Cocktail, bubble tea and sushi', target: 'taste', count: ['cocktail', 'boba', 'sushi'] },
  { id: 'gateHome', zone: 'lounge10', at: T(17, 30), task: 'Go to the gate', hint: 'Departs 18:35', target: 'gateHome', by: T(18, 20) },
  { id: 'lights', zone: 'cab2', at: T(18, 40), task: 'Photograph the lights of home', hint: 'Wait by the window. Taiwan is a few hours away', photo: 'lights' },
  { id: 'unpack', zone: 'home10', at: T(23, 40), task: 'Unpack the suitcase', hint: 'It can all go on the shelf', target: 'taste', count: ['u_jar', 'u_log', 'u_hat'] },
  { id: 'wall', zone: 'home10', task: 'Look at the photos', hint: 'The wall has four new frames', target: 'taste', count: ['w_temple', 'w_canal', 'w_reef', 'w_beach'] },
  { id: 'sofa10', zone: 'home10', task: 'Sit down together', hint: 'The sofa missed you', target: 'sofa', prompt: 'Sit down' },
  { id: 'lamp10', zone: 'home10', task: 'Say good night', hint: 'Whenever you are ready. There is no hurry now', target: 'lamp', prompt: 'Turn off the lamp', quiet: ['Home', 'Eleven days. Two bears. One very full album.'] },
];
const ch = list => list.map(([id, ...r]) => [S.findIndex(s => s.id === id), ...r]);
export const DAY10 = {
  steps: S, stamps: 14, day: 'Day 11', intro: '8:00 AM, the last morning in Phuket', end: 'Home again. The journey is complete', next: 'From a midnight on the river to the bottom of the sea and back. Thank you for travelling with Big Bear and Middle Bear. The suitcase is empty, the album is full, and every day is still here whenever you want to go again.',
  caps: { hkt10: ['Phuket airport', '10:00 AM, domestic terminal'], cab1: ['To Bangkok', 'Phuket to Bangkok, 11:50 AM'], bkk10: ['Bangkok airport', '2:00 PM, time for lunch'], lounge10: ['The lounge', '4:00 PM, two hours of snacks'], cab2: ['Going home', 'Bangkok to Taiwan, 6:35 PM'], home10: ['Home', 'Almost midnight, Taiwan'] },
  chapters: ch([['bf10', 'Last morning', '08:00', 'Breakfast with a view, and the suitcase'], ['check10', 'Phuket airport', '10:00', 'Check-in, security, Gate 6'], ['isles', 'Flight to Bangkok', '11:50', 'Islands from the window'], ['lunch10', 'Bangkok airport', '14:00', 'Lunch and the next check-in'], ['lounge10', 'The lounge', '16:00', 'Cocktail, bubble tea and sushi'], ['lights', 'Flight home', '18:35', 'The lights of Taiwan'], ['unpack', 'Home', '23:40', 'Shells, photos and the sofa']]),
};
export const TALK7 = {
  check10: ['Check-in agent', ['Good morning! Two bears to Bangkok. The bags go on the belt, please.', 'Security is through the arch, then Gate 6. Boarding closes at 11:30.']],
  gate10: ['Gate agent', ['Right on time. Seats 12 A and B, by the window.', 'Look down after take-off. The bay is full of islands.']],
  checkHome: ['Check-in agent', ['Two bears to Taiwan. Your bags will meet you at home.', 'You have time for the lounge. Please be at the gate by 18:20.']],
  gateHome: ['Gate agent', ['The flight home is ready to board.', 'Taiwan is one hour ahead of Bangkok, so remember to change your watch back!']],
};
export const FOOD7 = {
  m_mango: ['mango sticky rice', 'Middle Bear: "Mango for breakfast. The best rule of holidays."'], m_toast: ['toast', 'Big Bear: "Eat up. We have two planes today."'], m_coffee: ['coffee', 'Big Bear: "I will miss this balcony."'],
  k_mask: ['diving mask', 'Packed: one mask, a little sandy.'], k_log: ['log book', 'Packed: the log book, every page stamped.'], k_hat: ['straw hat', 'Packed: the straw hat. It almost fits.'], k_jar: ['jar of shells', 'Packed: the shells, wrapped in a sock.'],
  n_soup: ['noodle soup', 'Big Bear: "Airport noodles count as sightseeing."'], n_mango: ['mango sticky rice', 'Middle Bear: "Again? Yes. Again."'],
  u_jar: ['jar of shells', 'The shells go where the lamp can find them.'], u_log: ['log book', 'The log book goes next to the other stories.'], u_hat: ['straw hat', 'Middle Bear: "It still smells like the sea."'],
  w_temple: ['golden temple', 'Big Bear: "Remember the sarongs? Very smart."'], w_canal: ['canal boat', 'Middle Bear: "You hit the bank twice." Big Bear: "Once."'], w_reef: ['reef', 'Middle Bear: "It was so quiet, and so full of fish."'], w_beach: ['sandcastle', 'Big Bear: "Best castle we ever built."'],
};
