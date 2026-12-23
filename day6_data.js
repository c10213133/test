// Day 9 (from lunch on board) and Day 10 (the free day in Phuket).
import { MORNING } from './day8_dive_data.js';
const T = (h, m = 0) => h * 60 + m;
const ch = (steps, list) => list.map(([id, ...r]) => [steps.findIndex(s => s.id === id), ...r]);
const S8 = [
  ...MORNING.steps,
  { id: 'lunch8', zone: 'deck8', at: T(11, 30), task: 'Have lunch on board', hint: 'The table is under the canopy', target: 'taste', count: ['l_curry', 'l_rice', 'l_melon'] },
  { id: 'rinse8', zone: 'deck8', task: 'Rinse the dive gear', hint: 'Fresh water is in the tub at the stern', target: 'taste', count: ['r_masks', 'r_fins', 'r_tanks'] },
  { id: 'lastsea', zone: 'deck8', task: 'Photograph the last island', hint: 'Look over the rail, line it up and shoot', photo: 'island8' },
  { id: 'guide8', zone: 'pier8', at: T(14), task: 'Get the log book stamped', hint: 'The dive guide is at the table', target: 'guide8' },
  { id: 'crew8', zone: 'pier8', task: 'Say goodbye to the crew', hint: 'Captain, cook and deckhand', target: 'taste', count: ['c_captain', 'c_cook', 'c_mate'] },
  { id: 'van8', zone: 'pier8', task: 'Get in the van to Phuket', hint: 'It waits at the end of the pier', target: 'van8', prompt: 'Ride to Phuket', by: T(14, 50) },
  { id: 'check8', zone: 'hotel8', at: T(16), task: 'Check in at the hotel', hint: 'The desk is across the atrium', target: 'desk8', quiet: ['Room 8', 'Bags down. Shower. Dry towels at last.'] },
  { id: 'pool8', zone: 'roof8', at: T(17), task: 'Order at the pool bar', hint: 'Up on the roof, on the right', target: 'taste', count: ['p_sunset', 'p_coconut', 'p_satay'] },
  { id: 'golden8', zone: 'roof8', task: 'Photograph the sunset', hint: 'The whole roof looks at the sea', photo: 'sunset' },
  { id: 'dinner8', zone: 'din8', at: T(19), task: 'Have dinner on the roof', hint: 'Three dishes on the poolside tables', target: 'taste', count: ['d_fish', 'd_prawns', 'd_salad'] },
  { id: 'spa8', zone: 'spa8', at: T(21), task: 'Have a massage', hint: 'The door under the sign in the atrium', target: 'spa', prompt: 'Go in and lie down', quiet: ['Massage', 'Four sleepy paws. Good night.'] },
];
const S9 = [
  { id: 'bf9', zone: 'day9', at: T(8), task: 'Have a slow breakfast', hint: 'The buffet is under the arches', target: 'taste', count: ['b_fruit', 'b_egg', 'b_coffee'] },
  { id: 'bed9', zone: 'day9', task: 'Lie down by the pool', hint: 'The round daybed at the far end', target: 'bed', prompt: 'Lie down', quiet: ['Nothing to do', 'So they did it very slowly.'] },
  { id: 'cloud9', zone: 'day9', task: 'Photograph the funny cloud', hint: 'Over the sea. Does it look like someone?', photo: 'cloud' },
  { id: 'float9', zone: 'pool9', at: T(10, 30), task: 'Float and gather flowers', hint: 'Let the ring drift. Touch a flower to pick it up', target: 'taste', count: ['fl0', 'fl1', 'fl2', 'fl3', 'fl4', 'fl5', 'fl6'] },
  { id: 'lazy9', zone: 'noon9', at: T(13), task: 'Do three lazy things', hint: 'Shade, breeze and a good book', target: 'taste', count: ['z_shade', 'z_breeze', 'z_book'] },
  { id: 'nap9', zone: 'noon9', task: 'Take a nap', hint: 'Under the umbrella by the pool', target: 'nap', prompt: 'Close your eyes', quiet: ['Zzz', 'One umbrella, one breeze, no plans.'] },
  { id: 'pool9', zone: 'eve9', at: T(17), task: 'Float up to the swim-up bar', hint: 'No need to get out of the water', target: 'taste', count: ['q_coconut', 'q_melon', 'q_sunset'] },
  { id: 'sunset9', zone: 'eve9', task: 'Photograph the sunset', hint: 'Straight over the edge of the pool', photo: 'sunset' },
  { id: 'dinner9', zone: 'din9', at: T(19), task: 'Have dinner on the roof', hint: 'Three dishes on the poolside tables', target: 'taste', count: ['e_curry', 'e_rice', 'e_fish'] },
  { id: 'dip9', zone: 'star9', at: T(20, 20), task: 'Visit the starry pool', hint: 'It only shows its lights after dark', target: 'dip', prompt: 'Dip your paws in', quiet: ['The starry pool', 'Eight hundred little lights, and four warm paws.'] },
  { id: 'stars9', zone: 'star9', task: 'Photograph the bears in the stars', hint: 'Look down into the water', photo: 'stars' },
  { id: 'spa9', zone: 'star9', at: T(21), task: 'Have one more massage', hint: 'The little hut beside the pool', target: 'spa', prompt: 'Go in and lie down', quiet: ['Massage', 'Nothing hurts. Nothing hurries.'] },
];
export const DAY8 = {
  steps: S8, stamps: 14 + MORNING.stamps, day: 'Day 9', intro: '7:00 AM, two last dives', end: 'The dive trip is complete', next: 'Next stop, Day 10: a free day in Phuket, with nothing on the list but the pool.',
  caps: { ...MORNING.caps, deck8: ['Andaman Sea', '11:30 AM, lunch on board'], pier8: ['Khao Lak pier', '2:00 PM, back on dry land'], hotel8: ['Hillside hotel', '4:00 PM, high above Kata Beach'], roof8: ['The rooftop', '5:00 PM, pool bar first'], din8: ['Dinner on the roof', '7:00 PM, lights over the bay'], spa8: ['Downstairs', '9:00 PM, one more nice thing'] },
  chapters: [...MORNING.chapters, ...ch(S8, [['lunch8', 'Lunch on board', '11:30', 'Curry, pineapple rice and clean gear'], ['guide8', 'Khao Lak pier', '14:00', 'Log book stamp and goodbyes'], ['check8', 'Phuket hotel', '16:00', 'Check in above Kata Beach'], ['pool8', 'Pool bar', '17:00', 'Drinks and the sunset'], ['dinner8', 'Dinner', '19:00', 'Seafood on the roof'], ['spa8', 'Massage', '21:00', 'Under the sign in the atrium']])],
};
export const DAY9 = {
  steps: S9, stamps: 14, day: 'Day 10', intro: '8:00 AM, a day with no plan', end: 'Free day complete', next: 'Next stop, Day 11: two flights, one lounge, and home.',
  caps: { day9: ['Phuket', '8:00 AM, breakfast on the roof'], pool9: ['Infinity pool', '10:30 AM, two bears, two rings'], noon9: ['After lunch', '1:00 PM, still no plans'], eve9: ['Swim-up bar', '5:00 PM, golden hour'], din9: ['Last dinner by the sea', '7:00 PM, lights over the bay'], star9: ['The starry pool', '8:20 PM, the quiet one'] },
  chapters: ch(S9, [['bf9', 'Slow morning', '08:00', 'Breakfast, a daybed and a cloud'], ['float9', 'Floating', '10:30', 'Seven flowers in the infinity pool'], ['lazy9', 'Doing nothing', '13:00', 'Three lazy things and a nap'], ['pool9', 'Swim-up bar', '17:00', 'Drinks and the sunset'], ['dinner9', 'Dinner', '19:00', 'Under the string lights'], ['dip9', 'The starry pool', '20:20', 'Lights in the water, then a massage']]),
};
export const TALK6 = {
  guide8: ['Dive guide', ['Last page! Let me stamp it: Tachai Island and the Boonsung Wreck.', 'You two are good buddies under water. Never lose each other, and come back soon.']],
  desk8: ['Receptionist', ['Sawasdee ka! Welcome to the hotel.', 'Your room looks at the sea. The pool is up on the roof, and sunset is a little after six.']],
};
export const FOOD6 = {
  l_curry: ['yellow curry', 'Big Bear: "Diving makes everything taste better."'], l_rice: ['pineapple rice', 'Middle Bear: "It comes in its own boat!"'], l_melon: ['watermelon', 'Middle Bear: "Cold, sweet, gone."'],
  r_masks: ['masks', 'Two masks, no more salt.'], r_fins: ['fins', 'Four fins, shiny again.'], r_tanks: ['tank valves', 'Big Bear: "Thank you, tanks."'],
  c_captain: ['captain', 'Captain: "Smooth seas, my friends."'], c_cook: ['cook', 'Cook: "You ate everything. I am proud."'], c_mate: ['deckhand', 'Deckhand: "I will miss your splashes!"'],
  p_sunset: ['sunset cooler', 'Big Bear: "It matches the sky."'], p_coconut: ['coconut', 'Middle Bear: "It has a flower on it. Fancy."'], p_satay: ['satay', 'Big Bear: "One stick each. Or two. Or four."'],
  d_fish: ['grilled fish', 'Middle Bear: "Crispy tail! Mine!"'], d_prawns: ['grilled prawns', 'Big Bear: "Worth getting sticky for."'], d_salad: ['papaya salad', 'Middle Bear: "Hot! Hot! Again!"'],
  b_fruit: ['fruit plate', 'Middle Bear: "Breakfast in four colours."'], b_egg: ['eggs and toast', 'Big Bear: "No boat to catch. Another egg?"'], b_coffee: ['iced milk coffee', 'Big Bear: "Now I am awake. Almost."'],
  fl0: ['white flower', 'One flower, no hurry.'], fl1: ['pink flower', 'The water does the work.'], fl2: ['white flower', 'Middle Bear puts it behind an ear.'], fl3: ['pink flower', 'Big Bear is almost asleep.'], fl4: ['white flower', 'The sea is a very long way down.'], fl5: ['pink flower', 'A whole garden, afloat.'], fl6: ['white flower', 'It smells like summer.'],
  z_shade: ['shade', 'Big Bear: "This is my favourite kind of dark."'], z_breeze: ['breeze', 'Middle Bear: "It came all the way from the sea."'], z_book: ['book', 'Big Bear reads one page. Twice.'],
  q_coconut: ['coconut', 'Middle Bear: "I floated here. Look, no legs!"'], q_melon: ['watermelon', 'Big Bear: "Red hands. No regrets."'], q_sunset: ['sunset cooler', 'Big Bear: "To doing nothing."'],
  e_curry: ['yellow curry', 'Big Bear: "I will dream about this one."'], e_rice: ['pineapple rice', 'Middle Bear: "I saved you one cashew."'], e_fish: ['grilled fish', 'Big Bear: "Last fish. Best fish."'],
};
