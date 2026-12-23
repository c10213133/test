// Which food opens which little game, per level, and how it looks. Foods that are not listed stay a simple bite.
// g: game, t: title. The other fields are the look, read by the game itself (see bites.js).
const P = (t, col, x = {}) => ({ g: 'pour', t, col, ...x });
export const BITES = {
  1231: {
    cocktail: P('Mix three sunrise cocktails', ['#ff5a2e', '#ffc04a'], { top: 'lime' }),
    sushi: { g: 'belt', t: 'Sushi goes round', set: ['nigiri', 'maki', 'prawn', 'tamago', 'bun', 'salad'] },
    moo: { g: 'grill', t: 'Grill the pork skewers', item: 'meat' },
    coco: { g: 'stack', t: 'Stack the coconut ice cream', item: 'scoop', base: 'cone', cols: ['#fff6e6', '#a9d18a', '#fff6e6', '#f7b6c0', '#fff6e6'] },
  },
  '0101': {
    padthai: { g: 'wok', t: 'Toss the pad thai', item: 'noodle', cols: ['#e8a24a', '#dd8a35', '#f0b964', '#f0875c', '#6ea03c', '#f6e2a0'] },
    mango: { g: 'halve', t: 'Share the mangoes', item: 'mango' },
    pomelo: { g: 'pound', t: 'Pound the pomelo salad', main: '#ffd0c0', bits: ['#ffc4b4', '#ffe3d2', '#7fae42', '#d8352a'], dish: true },
    tomyum: { g: 'catch', t: 'Fill the tom yum bowl', broth: '#d9561f' },
  },
  '0102': {
    d3durian: { g: 'halve', t: 'Open the durians', item: 'durian' },
    d3prawn: { g: 'grill', t: 'Grill the river prawns', item: 'prawn' },
    d3oyster: { g: 'wok', t: 'Crisp the oyster omelette', item: 'bits', cols: ['#f2c14e', '#e9ab38', '#f6d983', '#cfc5b0', '#7aa843', '#fff2cf'] },
    d3toast: { g: 'stack', t: 'Stack the charcoal toast', item: 'toast', base: 'plate', cols: ['#3a3230', '#8fbf5a', '#3a3230', '#8fbf5a', '#3a3230'] },
  },
  '0103': {
    b_rice: { g: 'catch', t: 'Top the rice soup', broth: '#f1e3c4' },
    b_fruit: { g: 'belt', t: 'The breakfast belt', set: ['papaya', 'cup', 'egg', 'pancake', 'melon', 'croissant'] },
    d_blue: P('Pour the butterfly pea soda', ['#2f4fd0', '#c273d8'], { top: 'flower', fizz: true }),
    t_basil: { g: 'wok', t: 'Toss the holy basil', item: 'bits', cols: ['#8a4a2a', '#a35a30', '#6f3a22', '#3f8a34', '#4e9c3a', '#d83a26'] },
    t_corn: { g: 'stack', t: 'Pile up the corn cakes', item: 'corn', base: 'plate', cols: ['#eab13c', '#e2a02e', '#eab13c', '#dc9a30', '#eab13c'] },
  },
  '0104': {
    m_noodle: { g: 'catch', t: 'Catch the noodle soup', broth: '#c98a3e' },
    m_mango: { g: 'halve', t: 'Share the mangoes', item: 'mango' },
    c_latte: P('Pour three bear lattes', ['#7a4526', '#d8a878'], { top: 'bear', foam: '#fff3e0', mug: true }),
    c_cake: { g: 'stack', t: 'Build the raspberry cake', item: 'slice', base: 'plate', cols: ['#f6dcb4', '#d8486a', '#f6dcb4', '#d8486a', '#f6dcb4'] },
    d_melon: { g: 'halve', t: 'Halve the watermelons', item: 'melon' },
    p_prawns: { g: 'grill', t: 'Grill the prawns', item: 'prawn' },
    p_fish: { g: 'wok', t: 'Fry the fish with chilli', item: 'bits', cols: ['#e0a04c', '#d18a36', '#efc07a', '#d83a26', '#5c9a3c', '#f4e3b8'] },
  },
  '0108': {
    l_curry: { g: 'pound', t: 'Pound the curry paste', main: '#f0b428', bits: ['#f0b428', '#e2932a', '#d8352a', '#8fae42'] },
    l_melon: { g: 'halve', t: 'Halve the watermelons', item: 'melon' },
    p_sunset: P('Pour the sunset coolers', ['#ff4f4a', '#ffb13c'], { top: 'lime' }),
    p_satay: { g: 'grill', t: 'Grill the satay', item: 'meat' },
    d_fish: { g: 'belt', t: 'Dinner goes round', set: ['fish', 'curry', 'salad', 'prawn', 'soup', 'maki'] },
    d_salad: { g: 'pound', t: 'Pound the papaya salad', main: '#b8d47a', bits: ['#c9dd8e', '#f2a13c', '#d8352a', '#7fae42'], dish: true },
  },
  '0109': {
    b_egg: { g: 'stack', t: 'Stack the egg toasts', item: 'egg', base: 'plate', cols: ['#d99a4e', '#fffaf0', '#d99a4e', '#fffaf0', '#d99a4e'] },
    b_coffee: P('Pour the iced milk coffee', ['#5a3018', '#c99463'], { foam: '#f6e3c8', top: 'ice' }),
    q_coconut: { g: 'catch', t: 'Fill the coconut cup', broth: '#fbf6ea', cup: 'coconut', fall: 'jelly' },
    q_melon: { g: 'halve', t: 'Halve the watermelons', item: 'melon' },
    e_rice: { g: 'wok', t: 'Toss the pineapple rice', item: 'rice', cols: ['#f7e3a4', '#f3d47c', '#fbf0cf', '#f2b52e', '#6ea03c', '#e8733c'] },
    e_fish: { g: 'grill', t: 'Grill the little fish', item: 'fish' },
  },
  '0110': {
    m_toast: { g: 'belt', t: 'The last breakfast belt', set: ['toast', 'egg', 'melon', 'croissant', 'pancake', 'papaya'] },
    m_coffee: P('Pour the morning coffee', ['#3b2013', '#7a4a2a'], { foam: '#d8b58a', mug: true }),
    n_soup: { g: 'catch', t: 'Catch the noodle soup', broth: '#c98a3e' },
    n_mango: { g: 'halve', t: 'Share the mangoes', item: 'mango' },
    cocktail: P('One more round of cocktails', ['#ff5a2e', '#ffc04a'], { top: 'lime' }),
    sushi: { g: 'belt', t: 'Sushi goes round', set: ['nigiri', 'maki', 'prawn', 'tamago', 'bun', 'salad'] },
  },
};
// What the bears say when it is over: one star, two stars, three stars.
export const LINES = {
  grill: ['Middle Bear: "Smoky. Very, very smoky."', 'Big Bear: "A little toasty. Just like me."', 'Big Bear: "Grilled to perfection. I may cry."'],
  pour: ['Middle Bear: "Some of it is even in the glass."', 'Big Bear: "Close to the line. Close to my heart."', 'Middle Bear: "Not one drop on my fur!"'],
  catch: ['Big Bear: "Light soup today. Very light."', 'Middle Bear: "The counter is only a bit slippery."', 'Middle Bear: "Everything landed. Take a bow, bowl."'],
  belt: ['Middle Bear: "Not what I dreamed of, but I will eat it."', 'Big Bear: "Good paws. Slightly late paws."', 'Middle Bear: "You can read my tummy!"'],
  stack: ['Big Bear: "Modern art. Tasty modern art."', 'Middle Bear: "It leans, like Big Bear after lunch."', 'Middle Bear: "It is taller than me! Almost."'],
  wok: ['Big Bear: "Half cooked, fully loved."', 'Middle Bear: "One noodle is on my ear. Saving it."', 'Big Bear: "Did you see that toss? Tell everyone."'],
  pound: ['Middle Bear: "Crunchy. Is that the bowl?"', 'Big Bear: "Nice rhythm. My foot is still tapping."', 'Middle Bear: "Boom, tak, boom! We should start a band."'],
  halve: ['Big Bear: "I will take the big half. To be kind."', 'Middle Bear: "Yours is bigger. By one crumb. I counted."', 'Middle Bear: "Exactly fair. This is why we travel together."'],
};
