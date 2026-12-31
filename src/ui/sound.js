// Plays what voices.js works out. Off until someone asks for it.
import { VOICES, ROOMS, FLOORS_HEARD, voice, impulse } from './voices.js';
import rollUrl from './roll.worklet.js?url&no-inline';
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const AIR = [[420, .5, .05, 0], [190, .7, .016, .0], [300, .6, .022, 0], [120, 1.2, .05, .012], [520, .5, .014, 0], [240, .8, .018, 0], [260, .6, .03, .01], [140, .9, .045, 0]];   // [wind Hz, Q, level, mains hum]
export class Sound {
  constructor() { this.on = false; this.c = null; this.bank = new Map(); this.busy = 0; this.lastAt = {}; this.f = -1; }
  start() {
    const A = window.AudioContext || window.webkitAudioContext; if (!A) return false; const c = this.c = new A({ latencyHint: 'interactive' });
    // everything meets here: a gentle glue, then a ceiling so nothing can ever clip
    this.out = c.createGain(); this.out.gain.value = 0; const glue = c.createDynamicsCompressor(); Object.assign(glue.threshold, { value: -16 }); glue.ratio.value = 2.4; glue.attack.value = .006; glue.release.value = .22; glue.knee.value = 14; const lid = this.lid = c.createDynamicsCompressor(); lid.threshold.value = -3; lid.ratio.value = 20; lid.attack.value = .001; lid.release.value = .08; lid.knee.value = 0; this.out.connect(glue).connect(lid).connect(c.destination);
    this.dry = c.createGain(); this.dry.connect(this.out);
    // two rooms at once, so walking from one floor to the next is a crossfade
    this.send = c.createGain(); this.verb = [0, 1].map(() => { const v = c.createConvolver(), g = c.createGain(); v.normalize = false; g.gain.value = 0; this.send.connect(v).connect(g).connect(this.out); return { v, g, k: -1 }; }); this.turn = 0;
    // the air in the room
    const n = c.sampleRate * 6, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y = y * .985 + (Math.random() * 2 - 1) * .12; d[i] = y; } for (let i = 0; i < 4800; i++) { const u = i / 4800; d[i] = d[i] * u + d[n - 4800 + i] * (1 - u); }
    const src = c.createBufferSource(); src.buffer = b; src.loop = true; src.loopEnd = 6 - .1; this.wind = c.createBiquadFilter(); this.wind.type = 'bandpass'; this.windG = c.createGain(); this.windG.gain.value = 0; src.connect(this.wind).connect(this.windG).connect(this.dry); src.start(); const lfo = c.createOscillator(), depth = c.createGain(); lfo.frequency.value = .11; depth.gain.value = 90; lfo.connect(depth).connect(this.wind.frequency); lfo.start();
    this.humG = c.createGain(); this.humG.gain.value = 0; this.humG.connect(this.dry); for (const [f, g] of [[50, 1], [100, .6], [150, .22], [250, .07]]) { const o = c.createOscillator(), q = c.createGain(); o.frequency.value = f; q.gain.value = g; o.connect(q).connect(this.humG); o.start(); }
    // the ball
    c.audioWorklet?.addModule(rollUrl).then(() => { this.ball = new AudioWorkletNode(c, 'merova-roll', { numberOfInputs: 0, outputChannelCount: [1] }); this.ballPan = c.createStereoPanner(); const g = c.createGain(); g.gain.value = .085; this.ball.connect(this.ballPan).connect(g); g.connect(this.dry); const s = c.createGain(); s.gain.value = .22; g.connect(s).connect(this.send); this.floorIs = -1; }).catch(() => {});
    // work out the common ones before they're needed, a few at a time
    const list = [['press', 0], ['release', 0], ['felt', 0], ['latch', 0], ['stone', 0], ['block', 0], ...[0, 1, 2, 3].map(i => ['skin', i]), ...[0, 1, 2, 3, 4, 5].map(i => ['hum', i]), ...Array.from({ length: 16 }, (_, i) => ['wood', i]), ['boom', 0], ['ramp', 0], ['gulp', 0], ['pop', 0], ['marble', 0], ...[0, 1, 2, 3].map(i => ['steel', i])]; const next = () => { const e = list.shift(); if (!e || !this.c) return; this.get(e[0], e[1], 0); setTimeout(next, 24); }; setTimeout(next, 200);
    return true;
  }
  toggle() { this.on = !this.on; if (this.on && !this.c && !this.start()) { this.on = false; return; } const c = this.c; if (!c) return; if (this.on) c.resume(); this.out.gain.cancelScheduledValues(c.currentTime); this.out.gain.setTargetAtTime(this.on ? .92 : 0, c.currentTime, this.on ? .05 : .07); clearTimeout(this.nap); if (this.on) { this.room = -1; this.at(this.floor ?? 0); this.play('verdict', 1, .55); } else this.nap = setTimeout(() => c.suspend(), 600); }
  rest(hidden) { if (!this.c) return; if (hidden) this.c.suspend(); else if (this.on) this.c.resume(); }
  // three takes of everything, so the same thing is never heard twice running
  get(kind, n, take) { const V = VOICES[kind], id = `${kind}|${n}|${take}`; let b = this.bank.get(id); if (!b) { const sr = this.c.sampleRate, a = voice(sr, kind, n, take + 1); b = this.c.createBuffer(1, a.length, sr); b.copyToChannel(a, 0); this.bank.set(id, b); if (this.bank.size > 190) this.bank.delete(this.bank.keys().next().value); } return b; }
  play(kind, n = 0, power = 1, pan = 0) {
    const V = VOICES[kind]; if (!V || !this.on || !this.c || document.hidden) return; const c = this.c, t = c.currentTime, v = clamp(power, .02, 1); n = Math.max(0, n | 0); const gate = kind === 'clay' || kind === 'marble' ? .05 : .03; if (t - (this.lastAt[kind + n] ?? -1) < gate || this.busy > 26) return; this.lastAt[kind + n] = t;
    const s = c.createBufferSource(), g = c.createGain(), lp = c.createBiquadFilter(), p = c.createStereoPanner(), w = c.createGain(); s.buffer = this.get(kind, n % 16, (Math.random() * 3) | 0); s.playbackRate.value = 1 + (Math.random() - .5) * .03; g.gain.value = V[1] * Math.pow(v, 1.35);
    // hit something softly and its top end never wakes up
    lp.frequency.value = Math.min(18000, 700 + 17000 * Math.pow(v, 1.1)); lp.Q.value = .4; p.pan.value = clamp(pan, -1, 1) * .7; w.gain.value = V[2]; s.connect(lp).connect(g).connect(p); p.connect(this.dry); p.connect(w).connect(this.send); this.busy++; s.onended = () => { this.busy--; g.disconnect(); p.disconnect(); w.disconnect(); lp.disconnect(); }; s.start();
  }
  roll(speed, pan, floor) { this.floor = floor; if (!this.ball || !this.on) return; if (floor !== this.floorIs) { this.floorIs = floor; this.ball.port.postMessage(FLOORS_HEARD[floor]); } const v = clamp(speed, 0, 14); if (Math.abs(v - (this.sent ?? -1)) > .04 || (v === 0 && this.sent)) { this.sent = v; this.ball.port.postMessage({ v }); } this.ballPan.pan.setTargetAtTime(clamp(pan, -1, 1) * .7, this.c.currentTime, .04); }
  // which room we're standing in
  at(f) {
    if (!this.on || !this.c) return; const c = this.c, k = clamp(Math.round(f), 0, 7), t = c.currentTime; if (k !== this.room) { this.room = k; this.turn ^= 1; const V = this.verb[this.turn], old = this.verb[this.turn ^ 1]; if (V.k !== k) { this.irs ||= {}; const ir = this.irs[k] ||= (() => { const [L, R] = impulse(c.sampleRate, k), b = c.createBuffer(2, L.length, c.sampleRate); b.copyToChannel(L, 0); b.copyToChannel(R, 1); return b; })(); V.v.buffer = ir; V.k = k; } V.g.gain.setTargetAtTime(ROOMS[k].wet, t, .12); old.g.gain.setTargetAtTime(0, t, .25); const [hz, q, lv, hum] = AIR[k]; this.wind.frequency.setTargetAtTime(hz, t, .4); this.wind.Q.setTargetAtTime(q, t, .4); this.windG.gain.setTargetAtTime(lv, t, .5); this.humG.gain.setTargetAtTime(hum, t, .5); }
    if (k === 7 && f < 7.7 && t > (this.drip || 0)) { if (this.drip) this.play('drip', 0, .3 + Math.random() * .5, Math.random() * 2 - 1); this.drip = t + 2 + Math.random() * 6; }
  }
}
