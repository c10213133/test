const T = (h, m = 0) => h * 60 + m;
export const LEVEL = {
  stamps: 15, multi: true, day: 'Day 6 to 8', intro: '6:50 AM, in the cabin', end: 'Three days underwater. Level complete', next: 'Next stop, Day 9: Tachai Island, the Boonsung Wreck and back to Phuket.', star3: ['Safe diving', 'No warnings', 'air warnings'],
  steps: [
    { id: 'wake6', zone: 'cabin6', at: T(6, 50), task: 'Wake up Middle Bear', hint: 'The first dive is at half past seven', drive: true },
    { id: 'gear', zone: 'deck', at: T(7, 30), task: 'Put on your dive gear', hint: 'Mask, tank and fins', target: 'taste', count: ['gmask', 'gtank', 'gfins'] },
    { id: 'guide', zone: 'deck', task: 'Listen to the briefing', hint: 'The guide is by the cabin', target: 'guide' },
    { id: 'stride', zone: 'deck', task: 'Giant stride into the sea', hint: 'From the platform at the stern', target: 'stride', prompt: 'Giant stride' },
    { id: 'turtle', zone: 'eden', at: T(11, 30), task: 'Photograph a hawksbill turtle', hint: 'It circles the reef. Swim close, stay calm', photo: 'turtle' },
    { id: 'clown', zone: 'eden', task: 'Photograph the clownfish', hint: 'Swim down to the big anemone on the sand', photo: 'clown' },
    { id: 'guard', zone: 'eden', task: 'Dodge the clownfish', hint: 'Leave the lane before it turns red', dodge: true, drive: true },
    { id: 'stop1', zone: 'eden', task: 'Make a safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true },
    { id: 'hop6', zone: 'tender6', at: T(13, 30), task: 'Jump into the tender', hint: 'Jump when the boat rises to the platform', drive: true },
    { id: 'land6', zone: 'simi6', at: T(14), task: 'Wade ashore', hint: 'The park ranger waits by the wooden sign', target: 'ranger6' },
    { id: 'rock6', zone: 'simi6', task: 'Climb to Sail Rock and photograph the bay', hint: 'Up the wooden steps and along the ropes', photo: 'bay6' },
    { id: 'octopus', zone: 'numchai', at: T(18, 45), task: 'Find the octopus by torchlight', hint: 'It is resting on a round boulder', photo: 'octopus' },
    { id: 'signs', zone: 'numchai', task: 'Talk with your torch', hint: 'Watch the light', signs: true, drive: true },
    { id: 'glow', zone: 'numchai', task: 'Turn off the torch', hint: 'Then move, and watch the water', glow: true, drive: true },
    { id: 'stars6', zone: 'sun6', at: T(21, 30), task: 'Find three star pictures', hint: 'Follow the bright stars', drive: true },
    { id: 'manta', zone: 'bon', at: T(11), task: 'Photograph a manta ray', hint: 'They glide above the ridge', photo: 'manta' },
    { id: 'stop2', zone: 'bon', task: 'Make a safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true },
    { id: 'garden', zone: 'rich', at: T(14), task: 'Photograph the purple soft corals', hint: 'They cover the tall pinnacle', photo: 'garden' },
    { id: 'seahorse', zone: 'rich', task: 'Find the tiger tail seahorse', hint: 'It holds on to a pink sea fan', photo: 'seahorse' },
    { id: 'whale', zone: 'rich', task: 'Something big is coming...', hint: 'Look out into the blue', photo: 'whale' },
    { id: 'stop3', zone: 'rich', task: 'One last safety stop', hint: 'Go up to 5 metres and hold', stop: true, drive: true, quiet: ['Back on deck', 'Hot tea, dry towels and one very full log book.'] },
    { id: 'stroll', zone: 'deck', at: T(8, 30), task: '', hint: '', free: true }, // the extra chapter: no task, no clock
  ],
  caps: { cabin6: ['Cabin on Raga', 'Day 6, 6:50 AM'], deck: ['Dive deck', 'Day 6, 7:30 AM'], sun6: ['The sun deck', 'Day 6, 9:30 PM, after the night dive'], eden: ['West of Eden', 'Day 6, 11:30 AM'], tender6: ['Tender to the island', 'Day 6, 1:30 PM'], simi6: ['Similan Island 8', 'Day 6, 2:00 PM'], numchai: ['Numchai Bay', 'Day 6, 6:45 PM, night dive'], bon: ['Koh Bon', 'Day 7, 11:00 AM'], rich: ['Richelieu Rock', 'Day 8, 2:00 PM'] },
  chapters: [[0, 'Good morning, cabin', '06:50', 'Wake somebody small'], [1, 'Dive deck', '07:30', 'Gear up and jump in'], [4, 'West of Eden', '11:30', 'Turtle and clownfish'], [6, 'Clownfish Guard', '11:30', 'Dodge five nips from a tiny, furious fish'], [8, 'Tender to the island', '13:30', 'One jump, one bumpy, splashy ride'], [9, 'Sail Rock', '14:00', 'White sand, granite and the view from the top'], [11, 'Numchai Bay by night', '18:45', 'Octopus, light signs and glowing water'], [14, 'Stars over the sun deck', '21:30', 'Three pictures in the sky'], [15, 'Koh Bon', '11:00', 'Manta rays'], [17, 'Richelieu Rock', '14:00', 'Soft corals, seahorse, whale shark'], [21, 'Walk around Raga', '08:30', 'No tasks, no clock. Cabin, saloon, bow and sun deck']],
};
export const TALK = { ranger6: ['Park ranger', ['Welcome to island number eight! Sail Rock is up there. Steps first, then ropes.', 'Take only pictures. The hermit crabs have counted the shells.']], guide: ['Dive guide', ['Good morning, bears! Stay close to your buddy and watch your air.', 'Look, but never touch. Come up slowly, and stop at 5 metres before the surface.']] };
export const FOOD = { gmask: ['masks', 'Masks and knitted caps on. Middle Bear: "Everything looks pinker!"'], gtank: ['tanks', 'Tanks on. Big Bear: "Heavy up here. Light down there."'], gfins: ['fins', 'Fins on. Middle Bear: "Flap, flap, flap."'] };
