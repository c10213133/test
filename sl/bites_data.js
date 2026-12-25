// Which food opens which little game, per level, and how it looks. Foods that are not listed stay a simple bite.
// g: game, t: title. The other fields are the look, read by the game itself (see bites.js).
// Kinds of game that are ready: grill pour catch belt stack wok halve (bites.js), order domes tug latte shoo shake (bites_more.js).
// How each kind is filled in: thailand/bites_data.js. Use every kind only once on a trip.
export const BITES = {
};
// What the bears say when it is over: one star, two stars, three stars.
export const LINES = {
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
  halve: ['Big Bear: "I will take the big half. To be kind."', 'Middle Bear: "Yours is bigger. By one crumb. I counted."', 'Middle Bear: "Exactly fair. This is why we travel together."'],
};
