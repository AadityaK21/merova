import * as THREE from 'three';
/* An off-axis "window" camera. The z=0 plane is locked to the screen, so page text and the 3D world share
   one coordinate system; moving the eye only changes the depth behind the glass. */
export class WindowCamera extends THREE.PerspectiveCamera {
  constructor() { super(30, 1, 1.5, 120); this.win = { x: 0, y: 0, h: 10, w: 16 }; this.eye = new THREE.Vector3(0, 1.7, 25); }
  updateProjectionMatrix() {
    if (!this.win) return;
    const { w, h } = this.win, e = this.eye, k = this.near / e.z;
    this.projectionMatrix.makePerspective((-w / 2 - e.x) * k, (w / 2 - e.x) * k, (h / 2 - e.y) * k, (-h / 2 - e.y) * k, this.near, this.far, this.coordinateSystem);
    this.projectionMatrixInverse.copy(this.projectionMatrix).invert();
  }
  apply() { this.position.set(this.win.x + this.eye.x, this.win.y + this.eye.y, this.eye.z); this.quaternion.identity(); this.updateProjectionMatrix(); this.updateMatrixWorld(true); }
  // world point -> screen px, written into v
  px(v, vw, vh) { const k = this.position.z / (this.position.z - v.z), x = this.position.x + (v.x - this.position.x) * k, y = this.position.y + (v.y - this.position.y) * k; v.x = (x - this.win.x) / this.win.w * vw + vw / 2; v.y = (this.win.y - y) / this.win.h * vh + vh / 2; return v; }
  // screen px -> world point on the plane z
  at(px, py, vw, vh, z = 0, out = new THREE.Vector3()) {
    const wx = this.win.x + (px / vw - .5) * this.win.w, wy = this.win.y - (py / vh - .5) * this.win.h, k = (this.position.z - z) / this.position.z;
    return out.set(this.position.x + (wx - this.position.x) * k, this.position.y + (wy - this.position.y) * k, z);
  }
}
