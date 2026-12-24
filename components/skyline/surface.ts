/** A canvas to draw on with WebGL2, or null in a browser that has none. */
export function surface(): HTMLCanvasElement | null {
  const canvas = document.createElement("canvas");
  return canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false }) && canvas;
}
