import { clamp } from './gl.js';
// Two quiet voices take turns. When winter comes one of them stops answering, and the other keeps leaving room for it.
const hz = m => 440 * Math.pow(2, (m - 69) / 12), BEAT0 = 1.02; let BEAT = BEAT0;
//            the one who stays: [beat, note]            the one who answers               underneath
const SONG = [
  [[[0, 66], [1.5, 69], [2, 74]],            [[4, 78], [5.5, 76], [6, 74]],            [38, 57]],
  [[[0, 71], [1.5, 69], [2, 66]],            [[4, 74], [5, 73], [6, 71]],              [35, 54]],
  [[[0, 67], [1.5, 71], [2, 74]],            [[4, 79], [5.5, 78], [6, 74]],            [31, 55]],
  [[[0, 73], [1.5, 71], [2, 69]],            [[4, 76], [5, 74], [6, 73]],              [33, 52]],
  [[[0, 66], [1.5, 69], [2, 78]],            [[4, 81], [5.5, 78], [6, 76]],            [38, 57]],
  [[[0, 74], [2, 71]],                       [[4, 78], [6, 74]],                       [31, 50]],
  [[[0, 73], [1, 74], [2, 76]],              [[4, 73], [5.5, 69]],                     [33, 57]],
  [[[0, 74]],                                [[4, 66], [5, 69], [6, 74]],              [38, 54]],
];
export function instrument(ctx, out) {
  const wood = ctx.createBiquadFilter(); wood.type = 'lowpass'; wood.frequency.value = 1900; wood.Q.value = .3;
  const len = Math.floor(ctx.sampleRate * 3.4), room = ctx.createBuffer(2, len, ctx.sampleRate); // a soft, dark room: no hiss in its tail
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let a = 0, b = 0; for (let i = 0; i < len; i++) { const t = i / len, k = .22 * (1 - t) + .02; a += (Math.random() * 2 - 1 - a) * k; b += (a - b) * k; d[i] = b * Math.pow(1 - t, 3.2) * Math.min(1, i / 900) * (1 + t * 3); } }
  const verb = ctx.createConvolver(); verb.buffer = room; const wet = ctx.createGain(); wet.gain.value = .85; wood.connect(out); wood.connect(verb).connect(wet).connect(out);
  const note = (m, when, loud, side, hold = 3.4) => {
    const pan = ctx.createStereoPanner(), f = hz(m), g = ctx.createGain(); pan.pan.value = side; g.connect(pan).connect(wood);
    g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + .022); g.gain.exponentialRampToValueAtTime(loud * .34, when + .55); g.gain.exponentialRampToValueAtTime(.0002, when + hold);
    for (const [k, a, fall] of [[1, 1, 1], [2.001, .22, .55], [3.004, .055, .30]]) { const o = ctx.createOscillator(), h = ctx.createGain(); o.frequency.value = f * k; o.detune.value = side * 3; h.gain.setValueAtTime(a, when); h.gain.exponentialRampToValueAtTime(a * .02, when + hold * fall); o.connect(h).connect(g); o.start(when); o.stop(when + hold + .05); }
  };
  // a footfall: a soft wooden knock, no hiss
  const knock = (f, when, loud, side) => { const o = ctx.createOscillator(), g = ctx.createGain(), pan = ctx.createStereoPanner(); pan.pan.value = side; o.frequency.setValueAtTime(f * 1.5, when); o.frequency.exponentialRampToValueAtTime(f, when + .05); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + .008); g.gain.exponentialRampToValueAtTime(.0002, when + .24); o.connect(g).connect(pan).connect(wood); o.start(when); o.stop(when + .28); };
  // somebody humming in the next room: one soft tone that leans into the note
  const hum = (m, when, long, loud, side = .34) => { const f = hz(m), g = ctx.createGain(), pan = ctx.createStereoPanner(), shake = ctx.createOscillator(), by = ctx.createGain(); pan.pan.value = side; shake.frequency.value = 4.6; by.gain.setValueAtTime(0, when); by.gain.linearRampToValueAtTime(f * .0045, when + long * .7); shake.connect(by); g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(loud, when + .16); g.gain.setTargetAtTime(loud * .8, when + .2, .3); g.gain.setTargetAtTime(0, when + long * .82, .14); for (const [k, a] of [[1, 1], [2, .16], [3, .035]]) { const o = ctx.createOscillator(), h = ctx.createGain(); o.frequency.setValueAtTime(f * k * .985, when); o.frequency.exponentialRampToValueAtTime(f * k, when + .12); by.connect(o.frequency); h.gain.value = a; o.connect(h).connect(g); o.start(when); o.stop(when + long + .9); } g.connect(pan).connect(wood); shake.start(when); shake.stop(when + long + .9); };
  return { note, knock, hum };
}
export function score(play, bar, when, voices) { // voices: how loud each of the two is, 0 to 1
  const [stay, reply, low] = SONG[bar % SONG.length], hum = (bar * 7 % 5) * .006;
  stay.forEach(([b, m], i) => play.note(m, when + b * BEAT + hum, .105 * voices[0] * (i ? .86 : 1), -.30));
  if (voices[1] > .03) reply.forEach(([b, m], i) => play.note(m, when + b * BEAT + hum, .090 * voices[1] * (i ? .86 : 1), .34));
  low.forEach((m, i) => play.note(m, when + i * .05, (i ? .050 : .085) * (.55 + .45 * voices[1]), i ? .1 : -.1, 6.5));
}
export function createSound() {
  const vol = { all: 1, music: 1, wind: 1, steps: 1 };
  let humming = 0, ctx, out, play, air, breath, on = false, bar = 0, next = 0, timer = 0, now = { mood: 0, together: 1, thaw: 0, p: 0, paint: 1 };
  const start = () => {
    ctx = new (window.AudioContext || window.webkitAudioContext)(); out = ctx.createGain(); out.gain.value = 0; const soft = ctx.createDynamicsCompressor(); soft.threshold.value = -16; soft.ratio.value = 3; out.connect(soft).connect(ctx.destination); play = instrument(ctx, out);
    const n = ctx.sampleRate * 6, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0); let a = 0, c = 0; for (let i = 0; i < n; i++) { a += (Math.random() * 2 - 1 - a) * .018; c += (a - c) * .018; d[i] = c * 9; } for (let i = 0; i < 9000; i++) { const t = i / 9000; d[i] = d[i] * t + d[n - 9000 + i] * (1 - t); } // low air moving through trees
    const s = ctx.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = (n - 9000) / ctx.sampleRate; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; air = ctx.createGain(); air.gain.value = 0; breath = ctx.createOscillator(); breath.frequency.value = .07; const by = ctx.createGain(); by.gain.value = 70; breath.connect(by).connect(lp.frequency); s.connect(lp).connect(air).connect(out); s.start(); breath.start();
  };
  const run = () => {
    if (!on || ctx.state !== 'running') return; const t = ctx.currentTime; if (next < t) next = t + .15;
    if (next < t + 1.2) { const near = 1.55 - .55 * now.mood * (1 - clamp(now.thaw)), /* the summer is closer; the winter is further away, with only air round it */ both = now.p < .56 ? 1 : now.p < .64 ? .4 : 0; score(play, bar++, next, [vol.music * near, vol.music * near * Math.max(both, clamp(now.thaw * 1.2) * .9)]); next += 8 * BEAT; }
    air.gain.setTargetAtTime((.02 + .036 * now.mood * (1 - .6 * clamp(now.thaw || 0))) * vol.wind, t, 1.2);
  };
  return {
    toggle() { on = !on; if (on) { if (!ctx) start(); ctx.resume(); next = ctx.currentTime + .25; out.gain.cancelScheduledValues(0); out.gain.setTargetAtTime(1.5 * vol.all, ctx.currentTime, .5); clearInterval(timer); timer = setInterval(run, 250); setTimeout(run, 60); } else if (ctx) { out.gain.setTargetAtTime(0, ctx.currentTime, .25); clearInterval(timer); setTimeout(() => { if (!on) ctx.suspend(); }, 1400); } return on; },
    // while somebody holds on, the other voice is back. When they let go it stops in the middle of its line
    hold(id, begun) {
      if (!on || !ctx) return; const k = vol.steps, line = { push: [[74, 0, .3], [78, .34, .4], [81, .80, .8]], swing: [[78, .1, .9], [76, 1.1, .5], [74, 1.7, 1.3], [81, 3.3, .8], [78, 4.2, 1.6]], scarf: [[73, .1, .7], [74, .9, .5], [76, 1.5, 1.2], [73, 3.0, 1.0], [69, 4.1, 1.6]], prints: [[74, .1, 1.1], [73, 1.3, .8], [71, 2.2, 1.9]], heart: [[69, .1, .6], [74, .8, .6], [78, 1.5, 1.6]], path: [[78, .1, .8], [76, 1.0, .45], [74, 1.5, 1.0], [71, 2.7, .7], [73, 3.5, .45], [74, 4.0, 1.7]], end: [[66, .1, 1.0], [69, 1.2, 1.0], [74, 2.3, 1.6], [78, 4.1, 1.0], [76, 5.2, .7], [74, 6.0, 2.2]], here: [[74, .05, .8]] }[id] || [];
      clearTimeout(humming); if (!begun) return; const bit = i => { if (i >= line.length || !on) return; const [m, at, long] = line[i]; play.hum(m, ctx.currentTime + .05, long, .050 * k); humming = setTimeout(bit, ((line[i + 1]?.[1] ?? at) - at) * 1000, i + 1); }; humming = setTimeout(bit, line[0] ? line[0][1] * 1000 : 0, 0);
    },
    follow(s) { now = s; },
    tune(C) { vol.all = C['sound.all']; vol.music = C['sound.music']; vol.wind = C['sound.wind']; vol.steps = C['sound.steps']; BEAT = BEAT0 / C['sound.tempo']; if (on && ctx) out.gain.setTargetAtTime(1.5 * vol.all, ctx.currentTime, .1); },
    // every thing in the forest has its own few notes, taken from the song
    touch(kind) { if (!on || !ctx) return; const set = { tree: [[50, 0], [57, .10], [66, .24]], brush: [[62, 0]], snow: [[74, 0], [81, .13]], path: [[62, 0], [69, .12]], grass: [[78, 0], [81, .11], [86, .22], [90, .36]], air: [[57, 0], [64, .22], [69, .48]], scarf: [[73, 0], [71, .30], [66, .72]], heart: [[62, 0], [66, .28], [69, .56], [74, .9]], mine: [[66, 0], [69, .2], [74, .4]], yours: [[78, 0], [76, .24], [74, .5]] }[kind] || []; set.forEach(([m, d], i) => play.note(m, ctx.currentTime + .02 + d, (.075 - i * .010) * vol.steps, (i % 2 ? .2 : -.2), 3)); },
    step(who, snow, k = 1) { if (on && ctx && ctx.state === 'running') play.knock((who ? 112 : 88) * (snow ? .86 : 1), ctx.currentTime + .01 + (who ? .03 : 0), .16 * k * vol.steps, who ? .32 : -.32); },
    rest(hidden) { if (ctx && on) hidden ? ctx.suspend() : ctx.resume(); },
    get state() { return { on, bar, context: ctx?.state, ...now }; },
  };
}
