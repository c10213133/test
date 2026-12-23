// The two morning dives of Day 9; levels.js puts them in front of the day's other steps.
const T = (h, m = 0) => h * 60 + m;
export const MORNING = {
  steps: [
    { id: 'batfish', zone: 'tachai', at: T(7), task: 'Photograph the batfish', hint: 'They hang together above the reef', photo: 'batfish' },
    { id: 'stopA', zone: 'tachai', task: 'Make a safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true },
    { id: 'wreck', zone: 'wreck', at: T(10, 30), task: 'Photograph the Boonsung Wreck', hint: 'Swim along the broken hull', photo: 'wreck' },
    { id: 'moray', zone: 'wreck', task: 'Find the honeycomb moray', hint: 'It lives in a hole in the hull', photo: 'moray' },
    { id: 'stopB', zone: 'wreck', task: 'The last safety stop of the trip', hint: 'Go up to 5 metres and hold', stop: true, drive: true, quiet: ['Last dive done', 'Rinse the gear and hang it in the sun.'] },
  ],
  caps: { tachai: ['Tachai Island', 'Day 9, 7:00 AM'], wreck: ['Boonsung Wreck', '10:30 AM, the last dive'] },
  chapters: [[0, 'Tachai Island', '07:00', 'Batfish over the reef'], [2, 'Boonsung Wreck', '10:30', 'The broken hull and a moray']], stamps: 4,
};
