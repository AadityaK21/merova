// What a room does when the ball touches something in it. Sounds are named after what is struck, not what they mean.
export function react(W, e, p, pan, sound) {
  const R = W.rooms, S = (k, n, v = p) => sound.play(k, n, Math.min(1, .14 + v * 1.2), pan);
  switch (e.kind) {
    case 'drum': R[1].hit(e.i, p); S('skin', e.i); break;
    case 'domino': S(e.i === 15 ? 'boom' : 'wood', e.i); break;
    case 'pad': R[5].pad(e.i, p); S('plate', e.i); break;
    case 'machine': R[3].shake(1.2 * p); S('gulp', 0); break;
    case 'clank': R[3].shake(.8 * p); S('steel', e.n ?? 0, Math.min(1, p * 1.8)); break;
    case 'pop': R[3].shake(1.5 * p); R[3].spin(6); R[3].word.hop(-1.6, 1.5); S('pop', 0); break;
    case 'pipe': S('ramp', 0, e.power * p); break;
    default: S('stone', 0, e.power * p);
  }
}
