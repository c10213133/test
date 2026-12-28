// The fur of both bears: every coat there is to choose, the colours of "Mix your own", and what drawn pictures of the bears need to know about them.
// A coat: { p: pattern, a: main colour, b: light colour }, see coats.js. null: the coat he always has. say: what the other bear thinks of it.
export const PATTERNS = [['cape', 'Dark cape'], ['chest', 'Light chest'], ['all', 'One colour']];
export const FURS = [
  [ // Big Bear
    ['cocoa', 'Cocoa and cream', null, 'There you are.'], ['midnight', 'Midnight', { p: 'old' }, 'I will lose you in the dark.'], ['honey', 'Honey', { p: 'chest', a: '#9f7443', b: '#efdcb8' }, 'You look delicious.'], ['cinnamon', 'Cinnamon', { p: 'chest', a: '#74482f', b: '#dcbd98' }, 'Like a bun, but bigger.'],
    ['chestnut', 'Chestnut', { p: 'all', a: '#43281f' }, 'Shiny. Very shiny.'], ['silver', 'Silver cape', { p: 'cape', a: '#6b6b6c', b: '#ebeae6' }, 'Old and wise. Mostly old.'], ['polar', 'Snow', { p: 'all', a: '#e6dfd3' }, 'Please do not melt here.'], ['inksnow', 'Ink and snow', { p: 'cape', a: '#18171b', b: '#f1ede5' }, 'Did you fall into the ink?'],
    ['oat', 'Oat milk', { p: 'chest', a: '#bfa583', b: '#f1e7d4' }, 'So soft. May I lean on you?'], ['dusk', 'Dusk', { p: 'chest', a: '#565f6b', b: '#d5dade' }, 'The colour of the sea at six.'],
  ], [ // Middle Bear
    ['hazel', 'Hazelnut', { p: 'old' }, 'That is my Middle Bear.'], ['little', 'Cocoa and cream', { p: 'cape', a: '#463021', b: '#e7e1da' }, 'Hey, that is my coat!'], ['caramel', 'Caramel', { p: 'chest', a: '#8f6440', b: '#ecd2a8' }, 'Do not stand in the sun.'], ['ginger', 'Ginger', { p: 'cape', a: '#7d4730', b: '#f1e5d3' }, 'Half bear, half fox.'],
    ['mocha', 'Mocha', { p: 'all', a: '#45322a' }, 'One small coffee, please.'], ['vanilla', 'Vanilla', { p: 'chest', a: '#c8b592', b: '#f5eee0' }, 'You smell like ice cream.'], ['snowball', 'Snowball', { p: 'all', a: '#e8e2d8' }, 'I could throw you.'], ['domino', 'Domino', { p: 'cape', a: '#18171b', b: '#f1ede5' }, 'Black, white and round.'],
    ['mouse', 'Mouse grey', { p: 'chest', a: '#77736f', b: '#e4ddd4' }, 'Squeak?'], ['blossom', 'Blossom', { p: 'chest', a: '#a88a80', b: '#efdfd6' }, 'Straight out of a flower shop.'],
  ]];
FURS[1][0][2] = null; // his natural coat is the usual one
export const MAIN = [['#18171b', 'ink'], ['#463021', 'cocoa'], ['#43281f', 'chestnut'], ['#74482f', 'cinnamon'], ['#7d4730', 'ginger'], ['#9f7443', 'honey'], ['#bfa583', 'oat'], ['#a88a80', 'blossom'], ['#77736f', 'mouse grey'], ['#6b6b6c', 'silver'], ['#565f6b', 'dusk blue'], ['#e6dfd3', 'snow']];
export const LIGHT = [['#f1ede5', 'snow'], ['#e7e1da', 'cream'], ['#f1e7d4', 'oat milk'], ['#efdcb8', 'butter'], ['#ecd2a8', 'light honey'], ['#dcbd98', 'apricot'], ['#efdfd6', 'blossom'], ['#d9c3a8', 'sand'], ['#cfc6bb', 'pebble'], ['#d5dade', 'mist'], ['#b98a5c', 'toffee'], ['#8f7a68', 'cocoa milk']];
export const furOf = (i, id) => FURS[i].find(f => f[0] === id), USUAL = FURS.map(l => l[0][0]);
// what is saved: { id } of a coat above, or { p, a, b } of an own mix. Whatever cannot be read becomes the usual coat
export function clean(i, s) { if (!s || typeof s !== 'object') return null; if (s.id) { const f = furOf(i, s.id); return f && f[2] ? { id: s.id, ...f[2] } : null; } const hex = c => /^#[0-9a-f]{6}$/.test(c); return PATTERNS.some(q => q[0] === s.p) && hex(s.a) ? { p: s.p, a: s.a, b: hex(s.b) ? s.b : LIGHT[0][0] } : null; }
// ---- for pictures drawn by hand: head (and cape), belly, muzzle, paws ----
const NOW = [null, null], mixed = (a, b, k) => '#' + [1, 3, 5].map(q => Math.round(parseInt(a.slice(q, q + 2), 16) * (1 - k) + parseInt(b.slice(q, q + 2), 16) * k).toString(16).padStart(2, '0')).join('');
export const wears = (i, s) => { NOW[i] = s; };
export function tint(i, s = NOW[i]) { if (!s) s = i ? { p: 'old' } : { p: 'cape', a: '#463021', b: '#e7e1da' }; if (s.p === 'old') return i ? { a: '#7a5233', belly: '#8a5f3c', muzzle: '#cfae86', paw: '#7a5233' } : { a: '#1b1a1d', belly: '#1b1a1d', muzzle: '#b98d63', paw: '#1b1a1d' };
  const a = s.p === 'cape' ? mixed(s.a, '#ffffff', .06) : s.a; return { a, belly: s.p === 'all' ? a : s.b, muzzle: s.p === 'all' ? mixed(a, '#fff6e6', .28) : s.b, paw: s.p === 'cape' ? s.b : a }; }
// the two bears as they are painted on the walls of the hotels and at home. O(colour, x, y, a, b): an ellipse. y: where he stands, s: his size
export function sit(O, i, x, y, s) { const c = tint(i); for (const q of [-1, 1]) O(c.a, x + 9 * q * s, y - 47 * s, 4.2 * s, 4.2 * s); O(c.a, x, y - 14 * s, 13 * s, 17 * s); O(c.belly, x, y - 13 * s, 9.5 * s, 12 * s); O(c.a, x, y - 38 * s, 11 * s, 11 * s); O(c.muzzle, x, y - 34.5 * s, 5.6 * s, 4.4 * s); O('#0b1012', x, y - 36.6 * s, 1.9 * s, 1.4 * s); for (const q of [-1, 1]) O('#0b1012', x + 4.6 * q * s, y - 41 * s, 1.2 * s, 1.4 * s); }
// what coats.js is given. One colour all over still has a muzzle a little lighter than the rest, or nose and mouth would float in it
export const spec = s => s && (s.p === 'old' ? { p: 'old' } : { p: s.p, a: s.a, b: s.p === 'all' ? mixed(s.a, '#fff2dc', .30) : s.b });
