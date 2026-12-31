// Everything that can be changed without touching the code. The starting values are here; what has been changed is kept in settings.json.
// To change words or values: use the editor in the original (after-you/serve.mjs), then copy its settings.json here.
import own from './settings.json';
export const BEATS = [0, .125, .245, .372, .48, .612, .69, .787, .907, 1];
export const PLACES = ['Start', 'Walking', 'The flower', 'After you', 'The scarf', 'It turns', 'Your last steps', 'The swing', 'Alone', 'The end'];
const slide = (k, label, v, min, max, step = .01, more = {}) => ({ k, label, v, kind: 'slide', min, max, step, ...more }), word = (k, label, v, more = {}) => ({ k, label, v, kind: 'words', ...more }), tick = (k, label, v = true) => ({ k, label, v, kind: 'tick' }), colour = (k, label, v) => ({ k, label, v, kind: 'colour' });
const Q = t => t.replace(/<</g, '\u201c').replace(/>>/g, '\u201d').replace(/'/g, '\u2019');
//             the words, then where on the walk they start to come, have come, start to go, have gone
const said = [
  [Q('That summer we walked here\nevery evening.'), .078, .106, .148, .170],
  [Q('You paid me in flowers.\nOne flower, one push.'), .196, .226, .268, .288],
  [Q('<<After you,>> I always said.'), .334, .358, .394, .412],
  [Q('You tied your scarf to the rope,\nto save your place.'), .434, .464, .502, .520],
  [Q('Then one evening\nyou forgot the flower.'), .560, .592, .638, .656],
  [Q('Your scarf is still\nsaving your place.'), .742, .770, .812, .830],
  [Q('I still keep to\nmy side of the path.'), .868, .894, .924, .942],
  [Q('I still bring the flower.'), .970, .992, 9, 10],
];
export const GROUPS = [
  ['Words of the story', [word('title', 'Title', 'after *you*'), ...said.map(([t], i) => word('line.' + (i + 1), 'Line ' + (i + 1), t, { rows: 2 })), slide('text.size', 'Size of the words', 1, .6, 1.6), slide('text.shade', 'Shade behind the words', 1, 0, 1.5), colour('text.colour', 'Colour of the words', '#fbf4e6')]],
  ['Words that come back while you hold', [word('mem.push', 'Pushing, in the summer', Q('<<Higher,>> you said.'), { rows: 2 }), word('mem.swing.1', 'The swing, first time', Q('<<One more,>> you said.\nIt was never one more.'), { rows: 2 }), word('mem.swing.2', 'The swing, second time', Q('You always closed your eyes\non the way up.'), { rows: 2 }), word('mem.swing.3', 'The swing, third time', Q('I can still feel your back\nagainst my hands.'), { rows: 2 }), word('mem.scarf', 'The scarf', Q('You put it round me once.\nIt was still warm from you.'), { rows: 2 }), word('mem.prints', 'Your last steps', Q('You stood here a little longer\nthan you usually did.'), { rows: 2 }), word('mem.heart', 'The heart in the oak', Q('I carved it crooked.\nYou said that made it ours.'), { rows: 2 }), word('mem.path', 'The empty side of the path', Q('You used to hum\nalong this part.'), { rows: 2 }), word('mem.end', 'At the end', Q('One more evening.'), { rows: 2 })]],
  ['Words when something is touched', [tick('notes', 'Show these words'), word('note.summerTree', 'A tree, in summer', Q('You gave this one a name.')), word('note.winterTree', 'A tree, in winter', Q('It still has the name you gave it.')), word('note.grass', 'The grass', Q('<<Not that one. The blue one.>>')), word('note.snow', 'The snow', Q('The snow keeps it for a while.')), word('note.grow', 'The flower in the snow', Q('There. The blue one.')), word('note.mine', 'My footprints', Q('These are mine.')), word('note.yours', 'Your footprints', Q('These were yours.'))]],
  ['Small words', [word('small.hint', 'At the start', 'Scroll to walk'), word('small.walk', 'Under it', 'or just watch'), word('small.push', 'By the swing, in summer', 'hold to push'), word('small.hold', 'By a memory', 'hold on'), word('small.again', 'At the end', 'Walk it again'), word('small.next', 'With motion off: on', 'Next'), word('small.back', 'With motion off: back', 'Back')]],
  ['When each line comes and goes', said.flatMap(([, a, b, c, d], i) => [slide(`line.${i + 1}.from`, `Line ${i + 1} comes`, a, 0, 1, .002), ...(c < 2 ? [slide(`line.${i + 1}.to`, `Line ${i + 1} goes`, c, 0, 1, .002)] : [])])],
  ['Holding on', [slide('hold.wide', 'How far the summer spreads', 1, .4, 1.6), slide('hold.quick', 'How quickly it comes', 1, .4, 2.5), slide('hold.stay', 'Seconds a tap keeps it', 4.4, 2, 12, .2), slide('hold.light', 'Light that shows the place', 1, 0, 1.6)]],
  ['Snowfall', [slide('snow.amount', 'How much', 1, 0, 2.5), slide('snow.size', 'Flake size', 1, .4, 2.5), slide('snow.speed', 'Falling speed', 1, .1, 3), slide('snow.wind', 'Blown sideways', 1, 0, 4), slide('snow.crystals', 'Crystal shapes up close', 1, 0, 1)]],
  ['Walking and footprints', [slide('steps.depth', 'Depth', 1, .3, 2), slide('steps.fill', 'Snow filling theirs', .42, 0, .85), slide('steps.shadow', 'Shadows of the two', .9, 0, 1), slide('steps.light', 'Sunlight that follows them', .85, 0, 1), slide('steps.sway', 'Steps felt in the view', 0, 0, 3), slide('steps.seconds', 'Just watch, in seconds', 110, 40, 240, 1), tick('steps.puffs', 'Dust and snow at each step'), tick('steps.animals', 'Fox and bird tracks')]],
  ['Light and picture', [slide('look.bright', 'Brightness', 1, .5, 1.8), slide('look.warm', 'Cold to warm', 0, -1, 1), slide('look.colour', 'Strength of colour', 1, 0, 1.8), slide('look.contrast', 'Contrast', 1, .7, 1.4), slide('look.sharp', 'Sharpness', .8, 0, 2), slide('look.mist', 'Mist', .85, 0, 3), slide('look.blur', 'Soft background', .5, 0, 1.5), slide('look.glow', 'Glow', 1, 0, 3), slide('look.edge', 'Dark corners', .38, 0, .9), slide('look.grain', 'Film grain', .7, 0, 3)]],
  ['Forest and seasons', [colour('forest.green', 'Tint of the summer green', '#ffffff'), colour('forest.autumn', 'Tint of the autumn leaves', '#ffffff'), slide('forest.wind', 'Wind in the trees', 1, 0, 3), slide('season.start', 'Winter begins at', .520, .20, .62, .002), slide('season.length', 'Time it takes', .165, .08, .30, .002)]],
  ['Things in the forest', [tick('thing.scarf', 'The scarf on the swing'), colour('thing.wool', 'Colour of the scarf', '#a3201f'), tick('thing.heart', 'The heart in the oak'), tick('thing.birds', 'Birds'), tick('thing.flowers', 'Flowers'), tick('thing.sitter', 'The two of you by the swing, as shadows'), tick('thing.flower', 'The one flower')]],
  ['Touch', [slide('touch.shake', 'How far trees shake', 1, 0, 2.5), slide('touch.width', 'Width of a drawn line', 1, .4, 2.5), slide('touch.keep', 'Seconds the snow keeps it', 110, 10, 600, 5), tick('touch.hands', 'A click leaves a hand'), slide('swing.push', 'Strength of a push', 1, .3, 1.35)]],
  ['Sound', [slide('sound.all', 'Volume', 1, 0, 1.6), slide('sound.music', 'Music', 1, 0, 2), slide('sound.wind', 'Wind', 1, 0, 3), slide('sound.steps', 'Steps and touches', 1, 0, 2), slide('sound.tempo', 'Pace of the music', 1, .6, 1.6)]],
];
// the picture at each moment of the walk can be moved too
export const VIEWS = BEATS.map((_, i) => [slide(`view.${i + 1}.near`, 'Closer or further', 0, -.45, .8), slide(`view.${i + 1}.up`, 'Lower or higher', 0, -12, 20, .5), slide(`view.${i + 1}.turn`, 'Turn round', 0, -35, 35, .5), slide(`view.${i + 1}.lens`, 'Narrow or wide', 0, -12, 18, .5)]);
export const ITEMS = [...GROUPS.flatMap(g => g[1]), ...VIEWS.flat()], START = Object.fromEntries(ITEMS.map(i => [i.k, i.v]));
const by = new Map(ITEMS.map(i => [i.k, i]));
// Anything unknown, or of the wrong kind, is left out: a broken file can never break the page.
export function clean(o) {
  const out = {}; if (!o || typeof o !== 'object') return out;
  for (const [k, v] of Object.entries(o)) { const i = by.get(k); if (!i) continue; if (i.kind === 'slide') { if (Number.isFinite(v)) out[k] = Math.min(i.max, Math.max(i.min, v)); } else if (i.kind === 'tick') { if (typeof v === 'boolean') out[k] = v; } else if (i.kind === 'colour') { if (/^#[0-9a-f]{6}$/i.test(v)) out[k] = v; } else if (typeof v === 'string') out[k] = v.slice(0, 160); }
  return out;
}
export const changed = o => Object.fromEntries(Object.entries(clean(o)).filter(([k, v]) => v !== START[k]));
export const rgb = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
export const load = () => clean(own);
