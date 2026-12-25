// The steam train from Kushiro to Shibecha: what there is to do, what is said. The places are in day1.js, the shop and the stove in events.js.
const T = (h, m = 0) => h * 60 + m;
export const LEVEL = {
  stamps: 4, day: 'The steam train', intro: '10:50 AM, Kushiro station, platform 3', end: 'You made it to Shibecha', next: 'Forty-eight kilometres of snow, steam and squid.', multi: true,
  steps: [
    { id: 'hello', zone: 'kushiro', at: T(10, 50), task: 'Show your tickets to the conductor', hint: 'He stands beside the train', target: 'cond', done: 'Middle Bear: "It is breathing! The train is breathing!"' },
    { id: 'engine', zone: 'kushiro', task: 'Photograph the steam engine', hint: '{photo}, line it up and shoot', photo: 'engine', done: 'Big Bear: "Black, hot and very old. I like it."' },
    { id: 'board', zone: 'kushiro', task: 'Get on the train', hint: 'The door of car 1 is open', target: 'door', prompt: 'All aboard' },
    { id: 'seat', zone: 'ride', at: T(11, 5), task: 'Find your seat in car 3', hint: 'Walk through the red car and the green car to the blue one', target: 'seat', prompt: 'Sit by the window' },
    { id: 'shop', zone: 'ride', at: T(11, 30), task: 'Shop at the counter in car 2', hint: 'Things that are only sold on this train', target: 'shop', prompt: 'Look at the goods' },
    { id: 'grill', zone: 'ride', at: T(11, 45), task: 'Grill the squid on the stove', hint: 'The round iron stove in car 3', target: 'stove', prompt: 'Grill the squid' },
    { id: 'deer', zone: 'ride', at: T(12), task: 'Photograph the deer beside the train', hint: 'Left side, they run along with us. {photo}', photo: 'deer', done: 'Middle Bear: "He is racing us. He is winning!"' },
    { id: 'crane', zone: 'ride', at: T(12, 8), task: 'See the cranes at Kayanuma', hint: 'Go to the big window at the very front of car 1', photo: 'crane', done: 'Big Bear: "Shh. They are dancing."' },
    { id: 'off', zone: 'shibecha', at: T(12, 35), task: 'Meet the station master', hint: 'He waits in front of the station house', target: 'master' },
    { id: 'pose', zone: 'shibecha', task: 'Say goodbye to the engine', hint: 'Right at the front of the train', target: 'front', prompt: 'One last picture' },
  ],
  caps: { ride: ['Through the snow', '11:05 AM, next stop Higashi-Kushiro'], shibecha: ['Shibecha', '12:35 PM, end of the line'] },
  chapters: [[0, 'Kushiro station', '10:50', 'Tickets, steam and a big black engine'], [3, 'On board', '11:05', 'Three cars to walk through'], [4, 'The shop', '11:30', 'Souvenirs in the green car'], [5, 'The stove', '11:45', 'Squid on the grill'], [6, 'The wetland', '12:00', 'Deer, then cranes'], [8, 'Shibecha', '12:35', 'The end of the line']],
};
export const TALK = {
  cond: ['Conductor', ['Good morning! Two bears for Shibecha? Your seats are in car 3, the blue one.', 'Walk through the whole train if you like. There is a shop in car 2, and the stoves are already hot.', 'We leave at 11:05. Please have a look at the engine first. Everybody does.']],
  master: ['Station master', ['Welcome to Shibecha! Did you see the cranes?', 'Here is your boarding certificate. Two paw prints, please.', 'The engine rests for an hour and a half, then it goes home to Kushiro. Say goodbye to it before you go.']],
};
export const FOOD = {};
