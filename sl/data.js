// The trip as a whole. key: a name of its own for every game (saved trips and the offline copy use it; several games may live on one site)
export const TRIP = { key: 'winter-steam', title: 'Big Bear & Middle Bear on the Winter Steam Train' };
// The page "Choose a day": one entry per day. A day without a level (addDay in levels.js) shows as "Coming soon".
export const DAYS = [
  { id: 'day1', d: 'SL', title: 'Kushiro to Shibecha', place: 'The winter steam train, Hokkaido', plan: ['10:50 Kushiro station', '11:05 On board', '12:12 The cranes of Kayanuma', '12:35 Shibecha'] },
];
// filled by addDay() in levels.js
export const LEVELS = {}, TALK = {}, FOOD = {};
