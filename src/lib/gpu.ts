/**
 * Detects a software WebGL renderer (SwiftShader, llvmpipe, Microsoft Basic Render Driver), as found
 * on machines without a usable GPU, headless browsers and some virtual desktops. The 3D views switch
 * to a lighter mode there: device pixel ratio 1, no shadows, no antialiasing, a simpler warehouse.
 */
let cached: boolean | undefined;

export function isSoftwareRenderer(): boolean {
  if (cached !== undefined) return cached;
  cached = false;
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') ?? canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return cached;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    cached = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    cached = false;
  }
  return cached;
}
