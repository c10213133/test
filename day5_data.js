const T = (h, m = 0) => h * 60 + m;
export const LEVEL = {
  stamps: 12, multi: true, day: 'Day 6 to 8', intro: '7:30 AM, on the dive deck', end: 'Three days underwater. Level complete', next: 'Next stop, Day 9: Tachai Island, the Boonsung Wreck and back to Phuket.', star3: ['Safe diving', 'No warnings', 'air warnings'],
  steps: [
    { id: 'gear', zone: 'deck', at: T(7, 30), task: 'Put on your dive gear', hint: 'Mask, tank and fins', target: 'taste', count: ['gmask', 'gtank', 'gfins'] },
    { id: 'guide', zone: 'deck', task: 'Listen to the briefing', hint: 'The guide is by the cabin', target: 'guide' },
    { id: 'stride', zone: 'deck', task: 'Giant stride into the sea', hint: 'From the platform at the stern', target: 'stride', prompt: 'Giant stride' },
    { id: 'turtle', zone: 'eden', at: T(11, 30), task: 'Photograph a hawksbill turtle', hint: 'It circles the reef. Swim close, stay calm', photo: 'turtle' },
    { id: 'clown', zone: 'eden', task: 'Photograph the clownfish', hint: 'Swim down to the big anemone on the sand', photo: 'clown' },
    { id: 'guard', zone: 'eden', task: 'Dodge the clownfish', hint: 'Leave the lane before it turns red', dodge: true, drive: true },
    { id: 'stop1', zone: 'eden', task: 'Make a safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true },
    { id: 'octopus', zone: 'numchai', at: T(18, 45), task: 'Find the octopus by torchlight', hint: 'It is resting on a round boulder', photo: 'octopus' },
    { id: 'signs', zone: 'numchai', task: 'Talk with your torch', hint: 'Watch the light', signs: true, drive: true },
    { id: 'glow', zone: 'numchai', task: 'Turn off the torch', hint: 'Then move, and watch the water', glow: true, drive: true },
    { id: 'manta', zone: 'bon', at: T(11), task: 'Photograph a manta ray', hint: 'They glide above the ridge', photo: 'manta' },
    { id: 'stop2', zone: 'bon', task: 'Make a safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true },
    { id: 'garden', zone: 'rich', at: T(14), task: 'Photograph the purple soft corals', hint: 'They cover the tall pinnacle', photo: 'garden' },
    { id: 'seahorse', zone: 'rich', task: 'Find the tiger tail seahorse', hint: 'It holds on to a pink sea fan', photo: 'seahorse' },
    { id: 'whale', zone: 'rich', task: 'Something big is coming...', hint: 'Look out into the blue', photo: 'whale' },
    { id: 'stop3', zone: 'rich', task: 'One last safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true, quiet: ['Back on deck', 'Hot tea, dry towels and one very full log book.'] },
  ],
  caps: { eden: ['West of Eden', 'Day 6, 11:30 AM'], numchai: ['Numchai Bay', 'Day 6, 6:45 PM, night dive'], bon: ['Koh Bon', 'Day 7, 11:00 AM'], rich: ['Richelieu Rock', 'Day 8, 2:00 PM'] },
  chapters: [[0, 'Dive deck', '07:30', 'Gear up and jump in'], [3, 'West of Eden', '11:30', 'Turtle and clownfish'], [5, 'Clownfish Guard', '11:30', 'Dodge five nips from a tiny, furious fish'], [7, 'Numchai Bay by night', '18:45', 'Octopus, light signs and glowing water'], [10, 'Koh Bon', '11:00', 'Manta rays'], [12, 'Richelieu Rock', '14:00', 'Soft corals, seahorse, whale shark']],
};
export const TALK = { guide: ['Dive guide', ['Good morning, bears! Stay close to your buddy and watch your air.', 'Look, but never touch. Come up slowly, and stop at 5 metres before the surface.']] };
export const FOOD = { gmask: ['masks', 'Masks and knitted caps on. Middle Bear: "Everything looks pinker!"'], gtank: ['tanks', 'Tanks on. Big Bear: "Heavy up here. Light down there."'], gfins: ['fins', 'Fins on. Middle Bear: "Flap, flap, flap."'] };
