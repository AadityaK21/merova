// Sixteen dominoes, each 12% bigger than the last. Shared by the bake and the renderer.
import { FLOOR, roomY } from './path.js';
export const DOMINOES = (() => { const out = []; let h = .62, x = 3.15; for (let k = 0; k < 16; k++) { const u = k / 15; out.push({ h, w: h * .5, d: h * .1 + .02, x, y: roomY(2) + FLOOR + h / 2, z: -.5 - (2.75 - .5) * Math.pow(u, .75) }); x -= h * .3; h *= 1.12; } return out; })();
export const FPS = 60;
