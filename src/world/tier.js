// Pick a starting quality from the graphics chip. The frame loop still adapts from there.
// 2: soft contact shadows and multisampling. 1: half-size contact shadows. 0: no contact shadows.
export function tier() {
  const q = new URLSearchParams(location.search).get('q'); if (q !== null) return +q;
  const gl = document.createElement('canvas').getContext('webgl2'); if (!gl) return -1;
  const x = gl.getExtension('WEBGL_debug_renderer_info'), name = x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|basic render|intel.*(hd|uhd) graphics|mali-[gt]\d{1,2}\b|adreno.*\b[3-6]\d\d\b|powervr/i.test(name) || (navigator.deviceMemory || 8) <= 3) return 0;
  return matchMedia('(pointer: coarse)').matches || /intel/i.test(name) ? 1 : 2;
}
// pixels per CSS pixel to start from; phones get a little more because their screens are small and dense
export const sharp = q => Math.min(devicePixelRatio, [matchMedia('(pointer: coarse)').matches ? 1.3 : 1, 1.5, 1.75][q]);
