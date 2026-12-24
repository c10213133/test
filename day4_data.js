// Day 4: breakfast, floating market, Ayutthaya, sky bar, dinner.
const T = (h, m = 0) => h * 60 + m;
export const TALK = {
  guide3: ['Tour guide', ['Good morning! It is just the two of you today.', 'First the floating market, then the old city of Ayutthaya. The van is outside!']],
  boatlady: ['Boat keeper', ['A little wooden boat for two bears? Take this one.', 'Push forward to paddle, and steer left and right. Glide up to a seller to buy a snack.']],
  sign3: ['History sign', ['Ayutthaya, a capital of Siam. Founded around 1350 on an island ringed by three rivers.', 'Ships and traders came here from all over the world, until the city fell in 1767.', 'The city was never rebuilt there. The ruins became a UNESCO World Heritage Site in 1991.']],
  host3: ['Host', ['Welcome to Two Spoons! Your table is under the lights.', 'Holy basil and green curry tonight. Eat slowly, it has been a long day.']],
};
export const FOOD = {
  b_rice: ['rice soup', 'Big Bear: "Warm and gentle. Good morning, tummy."'], b_fruit: ['papaya and watermelon', 'Middle Bear: "Breakfast in two colours!"'], b_coffee: ['coffee', 'Big Bear: "Now I can open both eyes."'],
  fl_noodle: ['boat noodles', 'Big Bear: "Noodles, cooked on a boat, eaten on a boat."'], fl_krok: ['coconut pancakes', 'Middle Bear: "Crispy outside, cloud inside!"'], fl_fruit: ['mango', 'Middle Bear: "It tastes like sunshine."'], fl_prawn: ['grilled prawns', 'Big Bear: "Sticky paws. No regrets."'],
  d_pine: ['pineapple cocktail', 'Middle Bear: "My drink has leaves. And a flower!"'], d_red: ['strawberry mint fizz', 'Big Bear: "Red drink, red sky. We match."'],
  t_basil: ['holy basil with egg', 'Big Bear: "One plate for me. And one more."'], t_curry: ['green curry', 'Middle Bear: "Hot, creamy, hot again!"'], t_corn: ['crispy corn cakes', 'Middle Bear: "They crunch like autumn leaves."'],
};
export const LEVEL = {
  stamps: 15, day: 'Day 4', intro: '6:30 AM, breakfast at the hotel', end: 'Level 4 complete', next: 'Next stop, Day 5: a slow cafe morning, the pool, and a flight to Phuket.',
  steps: [
    { id: 'breakfast3', zone: 'hotel3', at: T(6, 30), task: 'Have breakfast', hint: 'Three things on the buffet', target: 'taste', count: ['b_rice', 'b_fruit', 'b_coffee'] },
    { id: 'guide3', zone: 'hotel3', task: 'Meet the tour guide', hint: 'By the lobby door. The van leaves at 07:00', target: 'guide3', by: T(7, 5) },
    { id: 'rent3', zone: 'float', at: T(8, 45), task: 'Borrow a paddle boat', hint: 'Ask the boat keeper on the pier', target: 'boatlady' },
    { id: 'snacks3', zone: 'float', task: 'Buy four snacks from the boats', hint: 'Paddle close to a seller', target: 'taste', count: ['fl_noodle', 'fl_krok', 'fl_fruit', 'fl_prawn'] },
    { id: 'flowers3', zone: 'float', task: 'Photograph the flower boat', hint: 'Past the red bridge, at the far end', photo: 'flowers' },
    { id: 'dock3', zone: 'float', task: 'Paddle back to the pier', hint: 'The guide is waiting with the van', target: 'dock' },
    { id: 'sign3', zone: 'ayut', at: T(16, 10), task: 'Read the history sign', hint: 'On the left side of the path', target: 'sign3' },
    { id: 'prang3', zone: 'ayut', task: 'Photograph the great brick prang', hint: 'At the end of the columns', photo: 'prang3' },
    { id: 'crouch3', zone: 'ayut', task: 'Visit the head in the tree roots', hint: 'Be respectful: stay lower than the head', target: 'tree3', prompt: 'Crouch down low' },
    { id: 'head3', zone: 'ayut', task: 'Take a photo from down low', hint: 'Stay crouched in front of the tree', photo: 'head3' },
    { id: 'chedis3', zone: 'ayut', task: 'Photograph the three chedis', hint: 'In the warm light on the other side', photo: 'chedis3' },
    { id: 'drinks3', zone: 'skybar3', at: T(18), task: 'Try two sunset drinks', hint: 'They are on the bar, below the big tree', target: 'taste', count: ['d_pine', 'd_red'] },
    { id: 'sunset3', zone: 'skybar3', task: 'Photograph the sunset', hint: 'Over the city, from the glass rail on the left', photo: 'sunset3' },
    { id: 'glow3', zone: 'skybar3', task: 'Photograph the glowing tree', hint: 'From the deck, or from up the stairs', photo: 'glow3' },
    { id: 'host3', zone: 'dinner3', at: T(20), task: 'Meet the host at Two Spoons', hint: 'By the garden gate', target: 'host3' },
    { id: 'dinner3', zone: 'dinner3', task: 'Share three dishes', hint: 'They are on the garden tables', target: 'taste', count: ['t_basil', 't_curry', 't_corn'] },
  ],
  caps: { float: ['Floating market', '8:45 AM, a morning on the water'], ayut: ['Ayutthaya', '4:10 PM, the old capital in warm light'], skybar3: ['Tichuca Rooftop Bar', '6:00 PM, forty-six floors up'], dinner3: ['Two Spoons', '8:00 PM, dinner in the garden'] },
  chapters: [[0, 'Hotel breakfast', '06:30', 'Rice soup, fruit and a very early van'], [2, 'Floating market', '08:45', 'Paddle a boat and buy four snacks'], [6, 'Ayutthaya', '16:10', 'Brick towers and the head in the roots'], [11, 'Tichuca Rooftop Bar', '18:00', 'Two drinks, a sunset and a glowing tree'], [14, 'Two Spoons dinner', '20:00', 'Three dishes under the lights']],
};
