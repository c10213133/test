// Which food opens which little game, per level, and how it looks. Foods that are not listed stay a simple bite.
// g: game, t: title. The other fields are the look, read by the game itself (see bites.js).
const P = (t, col, x = {}) => ({ g: 'pour', t, col, ...x });
// Fifteen games, and every one of them turns up exactly once on the whole trip.
export const BITES = {
  1231: {
    sushi: { g: 'belt', t: 'Sushi goes round', set: ['nigiri', 'maki', 'prawn', 'tamago', 'bun', 'salad'] },
    moo: { g: 'grill', t: 'Grill the pork skewers', item: 'meat' },
    coco: { g: 'stack', t: 'Stack the coconut ice cream', item: 'scoop', base: 'cone', cols: ['#fff6e6', '#a9d18a', '#fff6e6', '#f7b6c0', '#fff6e6'] },
  },
  '0101': {
    padthai: { g: 'wok', t: 'Toss the pad thai', item: 'noodle', cols: ['#e8a24a', '#dd8a35', '#f0b964', '#f0875c', '#6ea03c', '#f6e2a0'] },
    tomyum: { g: 'catch', t: 'Fill the tom yum bowl', broth: '#d9561f' },
  },
  '0102': {
    d3durian: { g: 'halve', t: 'Open the durians', item: 'durian' },
    d3roll: { g: 'tug', t: 'One noodle, two bears' },
  },
  '0103': {
    b_rice: { g: 'order', t: 'Middle Bear orders breakfast', set: ['egg', 'papaya', 'croissant', 'soup'] },
    d_red: P('Pour the strawberry mint fizz', ['#b3182e', '#ff7a80'], { top: 'berry', fizz: true }),
    t_curry: { g: 'pound', t: 'Pound the curry paste', main: '#8fb04a', bits: ['#7fae42', '#5f9a3a', '#d8352a', '#c9dd8e'] },
  },
  '0104': {
    c_latte: { g: 'latte', t: 'Pour a heart' },
    p_prawns: { g: 'domes', t: 'Where are the prawns?', item: 'prawn' },
  },
  '0108': { l_plate: { g: 'plates', t: 'Two plates, please', file: 'buffet.json', has: 'bp_rice' }, p_satay: { g: 'shoo', t: 'Guard the satay' } },
  '0109': { q_sunset: { g: 'shake', t: 'Shake the sunset cooler', col: ['#ff7a3c', '#ffb13c'] } },
};
// What the bears say when it is over: one star, two stars, three stars.
export const LINES = {
  plates: ['Middle Bear: "Lunch is wherever it lands."', 'Big Bear: "A bit of this. A lot of that."', 'Middle Bear: "It holds! Nobody move. Nobody sneeze."'],
  order: ['Middle Bear: "I ordered something. This is also something."', 'Big Bear: "Nearly a waiter. Nearly."', 'Middle Bear: "You remembered every bite!"'],
  domes: ['Big Bear: "The prawns were faster than us."', 'Middle Bear: "I blinked. Once."', 'Big Bear: "These eyes miss nothing. Except my hat."'],
  tug: ['Middle Bear: "It got away. On both ends."', 'Big Bear: "Half for me, half for you, bit on my chin."', 'Both bears: "Boop!"'],
  latte: ['Middle Bear: "Is it a cloud? I love clouds."', 'Big Bear: "A heart, after a long day."', 'Middle Bear: "I cannot drink this. It is art."'],
  shoo: ['Middle Bear: "The gull says thank you."', 'Big Bear: "One stick for the sea. That is the tax."', 'Big Bear: "Not one bite. Go home, gull."'],
  shake: ['Middle Bear: "It is on the ceiling."', 'Big Bear: "Shaken. And slightly confused."', 'Middle Bear: "Left, right, wrong way, perfect!"'],
  grill: ['Middle Bear: "Smoky. Very, very smoky."', 'Big Bear: "A little toasty. Just like me."', 'Big Bear: "Grilled to perfection. I may cry."'],
  pour: ['Middle Bear: "Some of it is even in the glass."', 'Big Bear: "Close to the line. Close to my heart."', 'Middle Bear: "Not one drop on my fur!"'],
  catch: ['Big Bear: "Light soup today. Very light."', 'Middle Bear: "The counter is only a bit slippery."', 'Middle Bear: "Everything landed. Take a bow, bowl."'],
  belt: ['Middle Bear: "Not what I dreamed of, but I will eat it."', 'Big Bear: "Good paws. Slightly late paws."', 'Middle Bear: "You can read my tummy!"'],
  stack: ['Big Bear: "Modern art. Tasty modern art."', 'Middle Bear: "It leans, like Big Bear after lunch."', 'Middle Bear: "It is taller than me! Almost."'],
  wok: ['Big Bear: "Half cooked, fully loved."', 'Middle Bear: "One noodle is on my ear. Saving it."', 'Big Bear: "Did you see that toss? Tell everyone."'],
  pound: ['Middle Bear: "Crunchy. Is that the bowl?"', 'Big Bear: "Nice rhythm. My foot is still tapping."', 'Middle Bear: "Boom, tak, boom! We should start a band."'],
  halve: ['Big Bear: "I will take the big half. To be kind."', 'Middle Bear: "Yours is bigger. By one crumb. I counted."', 'Middle Bear: "Exactly fair. This is why we travel together."'],
};
