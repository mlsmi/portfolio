import { type CalendarCell, calendarHalves, weekCount } from "@/lib/github/calendar";
import { type Panel, type Pose, type Tower, WORLD_PITCH, cellToWorld, viewProjection } from "@/lib/skyline/camera";

import {
  COMPOSITE_FS,
  DOWN_FS,
  DROP_FS,
  DROP_VS,
  GROUND_FS,
  GROUND_VS,
  MAX_LIGHTS,
  PANEL_FS,
  PANEL_VS,
  SCREEN_VS,
  TOWER_FS,
  TOWER_VS,
  UP_FS,
} from "./shaders";

/** World units per contribution: 396 in a day stands about 13 cells tall. */
const HEIGHT = 0.032;
/** Contributions per floor of windows. */
const FLOOR = 4;
const DROPS = 34;
const BLOOM_LEVELS = 4;
/** Width of the frame round a product's screen, in world units. */
const BEZEL = 0.09;
/** How far you see before the haze is about two thirds of the picture. */
const REACH = 110;
/** The city's own light in the air over the horizon. */
const AIR = [0.1, 0.27, 0.36] as const;

export type Frame = {
  pose: Pose;
  /** Seconds, for ambient motion. */
  time: number;
  /** 0..1: the city going up. */
  build: number;
  /** 0 city, 1 flat calendar. */
  land: number;
  /** Index of the tower under the pointer, or -1. */
  hover: number;
  /** Where the second half of the year moves to as it lands (calendarShot). */
  fold: [number, number];
  /** Distance to whatever the camera looks at; the haze starts past it. */
  focus: number;
  /** 0..1 per product screen: off to fully on. Left out, there are none. */
  power?: number[];
  /** 0..1 per product screen: under the floor to standing on it. */
  risen?: number[];
  /** 0..1: how far the air takes the colour of the screens that are on. */
  tint?: number;
  /** 0..1: how much light is in the air at all. */
  air?: number;
};

type Hue = [number, number, number];

/** A part of a picture, as fractions of it from its top left: x, y, width, height. */
export type Region = [number, number, number, number];

/** A product's screen and the picture on it. */
type Slab = { at: Panel; tex: WebGLTexture; region: Region; crop: Region; aspect: number; hue: Hue; painted: boolean };

type Program = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
type Target = { tex: WebGLTexture; fbo: WebGLFramebuffer; w: number; h: number };

const RAD = Math.PI / 180;

/**
 * object-fit: cover for a part of a picture, held at its top edge, as a
 * scale and an offset into the texture (whose y points up).
 */
function cover(picture: number, frame: number, [x, y, w, h]: Region): Region {
  const part = (picture * w) / h;
  const sx = Math.min(1, frame / part);
  const sy = Math.min(1, part / frame);
  return [sx * w, sy * h, x + ((1 - sx) / 2) * w, 1 - y - sy * h];
}

/** Unit box, y from 0 to 1, no underside. Position and normal interleaved. */
function boxMesh(): { vertices: Float32Array; indices: Uint16Array } {
  const faces: Array<[number[], number[][]]> = [
    [[0, 1, 0], [[-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5], [-0.5, 1, -0.5]]],
    [[0, 0, 1], [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [-0.5, 1, 0.5]]],
    [[0, 0, -1], [[0.5, 0, -0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [0.5, 1, -0.5]]],
    [[1, 0, 0], [[0.5, 0, 0.5], [0.5, 0, -0.5], [0.5, 1, -0.5], [0.5, 1, 0.5]]],
    [[-1, 0, 0], [[-0.5, 0, -0.5], [-0.5, 0, 0.5], [-0.5, 1, 0.5], [-0.5, 1, -0.5]]],
  ];
  const vertices: number[] = [];
  const indices: number[] = [];
  faces.forEach(([n, corners], f) => {
    corners.forEach((c) => vertices.push(...c, ...n));
    indices.push(...[0, 1, 2, 0, 2, 3].map((i) => f * 4 + i));
  });
  return { vertices: new Float32Array(vertices), indices: new Uint16Array(indices) };
}

/** Same number for the same day, always: the city never reshuffles. */
function seeded(i: number): number {
  const s = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * The heatmap's own CSS colours, flattened over the panel they sit on, so
 * the landed city matches the SVG calendar exactly.
 */
function heatColors(): Float32Array {
  const css = getComputedStyle(document.documentElement);
  const swatch = document.createElement("canvas");
  swatch.width = swatch.height = 1;
  const ctx = swatch.getContext("2d", { willReadFrequently: true });
  const out = new Float32Array(15);
  if (!ctx) return out;
  for (let level = 0; level < 5; level++) {
    for (const token of ["--bg", `--heat-${level}`]) {
      ctx.fillStyle = css.getPropertyValue(token).trim();
      ctx.fillRect(0, 0, 1, 1);
    }
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    out.set([r / 255, g / 255, b / 255], level * 3);
  }
  return out;
}

/**
 * The contribution skyline in plain WebGL2, no library: one instanced box
 * per day, its reflection in a wet floor, commits falling onto the days
 * they belong to, multisampled, with a dual-filter bloom. Throws if the
 * browser cannot run it; components/skyline/skyline.tsx then leaves the
 * SVG silhouette in place.
 */
export class SkylineRenderer {
  readonly towers: Tower[];
  readonly weeks: number;
  private foldAt: number;
  private gl: WebGL2RenderingContext;
  private heat = heatColors();
  private vaos: Record<"tower" | "ground" | "drop" | "screen", WebGLVertexArrayObject>;
  private programs: Record<"tower" | "ground" | "drop" | "panel" | "down" | "up" | "composite", Program>;
  private slabs: Slab[] = [];
  private eye = document.createElement("canvas");
  private lightAt = new Float32Array(MAX_LIGHTS * 4);
  private lightHue = new Float32Array(MAX_LIGHTS * 4);
  private spill: WebGLTexture;
  private indexCount: number;
  private drops: number;
  private msaa: { fbo: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  private scene: Target | null = null;
  private chain: Target[] = [];
  private upChain: Target[] = [];
  private width = 0;
  private height = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    cells: CalendarCell[],
  ) {
    const gl = canvas.getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 unavailable");
    this.gl = gl;
    this.weeks = weekCount(cells);
    this.foldAt = cellToWorld(calendarHalves(this.weeks)[1].first, 0, this.weeks).x - 0.5;
    this.towers = cells.map((cell) => ({
      ...cellToWorld(cell.week, cell.row, this.weeks),
      height: Math.max(0.1, cell.count * HEIGHT),
    }));

    this.programs = {
      tower: this.program(TOWER_VS, TOWER_FS),
      ground: this.program(GROUND_VS, GROUND_FS),
      drop: this.program(DROP_VS, DROP_FS),
      panel: this.program(PANEL_VS, PANEL_FS),
      down: this.program(SCREEN_VS, DOWN_FS),
      up: this.program(SCREEN_VS, UP_FS),
      composite: this.program(SCREEN_VS, COMPOSITE_FS),
    };

    // Which days get falling commits: drawn with odds in proportion to how
    // much was shipped that day, at most one stream per tower.
    const total = cells.reduce((n, c) => n + c.count, 0);
    const dropOf = new Map<number, { phase: number; speed: number }>();
    for (let k = 0; k < DROPS * 3 && dropOf.size < DROPS && total > 0; k++) {
      let at = seeded(k + 900) * total;
      const i = cells.findIndex((c) => (at -= c.count) <= 0);
      if (i >= 0 && !dropOf.has(i)) dropOf.set(i, { phase: seeded(k + 40), speed: 0.1 + seeded(k + 70) * 0.09 });
    }
    this.drops = dropOf.size;

    const box = boxMesh();
    this.indexCount = box.indices.length;
    const instances = new Float32Array(
      cells.flatMap((cell, i) => {
        const t = this.towers[i];
        const drop = dropOf.get(i);
        const order = cell.week / Math.max(1, this.weeks - 1);
        return [t.x, t.z, t.height, cell.level, seeded(i), order * 0.92 + seeded(i + 5000) * 0.08, drop?.phase ?? 0, drop?.speed ?? 0];
      }),
    );

    const tower = this.vao();
    this.buffer(box.vertices);
    this.attribute(0, 3, 24, 0);
    this.attribute(1, 3, 24, 12);
    this.buffer(instances);
    this.attribute(2, 4, 32, 0, 1);
    this.attribute(3, 4, 32, 16, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, box.indices, gl.STATIC_DRAW);

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const ground = this.vao();
    this.buffer(quad);
    this.attribute(0, 2, 8, 0);

    const drop = this.vao();
    this.buffer(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]));
    this.attribute(0, 2, 8, 0);
    this.buffer(
      new Float32Array(
        [...dropOf].flatMap(([i, d]) => [this.towers[i].x, this.towers[i].z, this.towers[i].height, d.phase, d.speed]),
      ),
    );
    this.attribute(1, 4, 20, 0, 1);
    this.attribute(2, 1, 20, 16, 1);

    const screen = this.vao();
    this.buffer(quad);
    this.attribute(0, 2, 8, 0);
    gl.bindVertexArray(null);
    this.vaos = { tower, ground, drop, screen };
    this.spill = this.spillTexture(cells);
  }

  /** Stands the product screens in the city, dark until painted and lit. */
  setPanels(panels: Panel[], regions: Region[]) {
    const { gl } = this;
    this.slabs = panels.map((at, i) => {
      const old = this.slabs[i];
      const region = regions[i];
      if (old) return { ...old, at, region, crop: cover(old.aspect, at.w / at.h, region) };
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([6, 9, 16, 255]));
      this.sampling();
      return { at, tex, region, crop: [1, 1, 0, 0], aspect: at.w / at.h, hue: [0.2, 0.5, 0.6], painted: false };
    });
  }

  /** Puts a picture, or the current frame of a video, on a screen. */
  paint(i: number, source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap, meter = true) {
    const slab = this.slabs[i];
    if (!slab) return;
    const { gl } = this;
    const [w, h] =
      source instanceof HTMLVideoElement
        ? [source.videoWidth, source.videoHeight]
        : source instanceof HTMLImageElement
          ? [source.naturalWidth, source.naturalHeight]
          : [source.width, source.height];
    if (!w || !h) return;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, slab.tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    if (!slab.painted) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      const sharp = gl.getExtension("EXT_texture_filter_anisotropic");
      if (sharp) {
        const most = gl.getParameter(sharp.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number;
        gl.texParameterf(gl.TEXTURE_2D, sharp.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, most));
      }
    }
    slab.aspect = w / h;
    slab.crop = cover(slab.aspect, slab.at.w / slab.at.h, slab.region);
    if (meter || !slab.painted) this.meter(slab, source, w, h);
    slab.painted = true;
  }

  /** The light a picture gives off: its average, led by its bright parts. */
  private meter(slab: Slab, source: CanvasImageSource, width: number, height: number) {
    const { eye } = this;
    eye.width = 12;
    eye.height = 8;
    const ctx = eye.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    const [x, y, w, h] = slab.region;
    ctx.drawImage(source, x * width, y * height, w * width, h * height, 0, 0, 12, 8);
    const { data } = ctx.getImageData(0, 0, 12, 8);
    const sum = [0, 0, 0];
    let weight = 0;
    for (let k = 0; k < data.length; k += 4) {
      const peak = Math.max(data[k], data[k + 1], data[k + 2]) / 255;
      const w = 0.04 + peak * peak;
      for (let c = 0; c < 3; c++) sum[c] += (data[k + c] / 255) * w;
      weight += w;
    }
    const mean = sum.map((v) => v / weight);
    const top = Math.max(0.04, ...mean);
    const grey = (mean[0] + mean[1] + mean[2]) / 3;
    // Light reads as more saturated than the picture it comes from.
    const level = Math.min(1, 0.45 + top * 0.75) / top;
    slab.hue = mean.map((v) => Math.max(0, grey + (v - grey) * 1.35) * level) as Hue;
  }

  /** Light the city throws on the floor: the calendar itself, blurred. */
  private spillTexture(cells: CalendarCell[]): WebGLTexture {
    const { gl } = this;
    const w = this.weeks + 16;
    const h = 23;
    const field = new Float32Array(w * h);
    for (const cell of cells) {
      const power = Math.min(1, cell.count / 220);
      for (let dy = -7; dy <= 7; dy++) {
        for (let dx = -7; dx <= 7; dx++) {
          const x = cell.week + 8 + dx;
          const y = cell.row + 8 + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          field[y * w + x] += power * Math.exp(-(dx * dx + dy * dy) / 9);
        }
      }
    }
    const peak = Math.max(1e-6, ...field);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, w, h, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(field.map((v) => (v / peak) * 255)));
    this.sampling();
    return tex;
  }

  private sampling() {
    const { gl } = this;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  private program(vs: string, fs: string): Program {
    const { gl } = this;
    const id = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vs],
      [gl.FRAGMENT_SHADER, fs],
    ] as const) {
      const shader = gl.createShader(type);
      if (!shader) throw new Error("shader allocation failed");
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(id, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        throw new Error(`shader: ${gl.getShaderInfoLog(shader)}`);
      }
    }
    gl.linkProgram(id);
    if (!gl.getProgramParameter(id, gl.LINK_STATUS)) throw new Error(`program: ${gl.getProgramInfoLog(id)}`);
    const cache = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(id, name));
      return cache.get(name) ?? null;
    };
    return { id, at };
  }

  private vao(): WebGLVertexArrayObject {
    const vao = this.gl.createVertexArray();
    this.gl.bindVertexArray(vao);
    return vao;
  }

  private buffer(data: Float32Array) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  }

  private attribute(index: number, size: number, stride: number, offset: number, divisor = 0) {
    const { gl } = this;
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, size, gl.FLOAT, false, stride, offset);
    gl.vertexAttribDivisor(index, divisor);
  }

  private target(w: number, h: number): Target {
    const { gl } = this;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    this.sampling();
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fbo, w, h };
  }

  private freeTargets() {
    const { gl } = this;
    for (const t of [this.scene, ...this.chain, ...this.upChain]) {
      if (!t) continue;
      gl.deleteTexture(t.tex);
      gl.deleteFramebuffer(t.fbo);
    }
    if (this.msaa) {
      gl.deleteRenderbuffer(this.msaa.color);
      gl.deleteRenderbuffer(this.msaa.depth);
      gl.deleteFramebuffer(this.msaa.fbo);
    }
    this.scene = this.msaa = null;
    this.chain = [];
    this.upChain = [];
  }

  /** `width` and `height` in CSS px, `ratio` device pixels per CSS px. */
  resize(width: number, height: number, ratio: number) {
    const w = Math.max(1, Math.round(width * ratio));
    const h = Math.max(1, Math.round(height * ratio));
    if (w === this.width && h === this.height) return;
    const { gl } = this;
    this.canvas.width = this.width = w;
    this.canvas.height = this.height = h;
    this.freeTargets();

    const samples = Math.min(4, gl.getParameter(gl.MAX_SAMPLES) as number);
    const color = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA8, w, h);
    const depth = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.DEPTH_COMPONENT24, w, h);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
    this.msaa = { fbo, color, depth };

    this.scene = this.target(w, h);
    for (let i = 1; i <= BLOOM_LEVELS; i++) {
      const bw = Math.max(2, w >> i);
      const bh = Math.max(2, h >> i);
      this.chain.push(this.target(bw, bh));
      if (i < BLOOM_LEVELS) this.upChain.push(this.target(bw, bh));
    }
  }

  render(frame: Frame) {
    const { gl, msaa, scene, programs, vaos } = this;
    if (!msaa || !scene || gl.isContextLost()) return;
    const { pose, time, build, land, focus } = frame;
    const vp = viewProjection(pose, this.width / this.height);
    const tall = 1 - land;
    const night = land < 0.999;

    // The screens that are on, as lights, and the haze they colour.
    let lights = 0;
    const lit: Hue = [0, 0, 0];
    let most = 0;
    this.slabs.forEach((slab, i) => {
      const on = (frame.power?.[i] ?? 0) * tall;
      if (on < 0.004 || lights >= MAX_LIGHTS) return;
      const { at, hue } = slab;
      this.lightAt.set([at.x, at.z, at.turn * RAD, at.w / 2], lights * 4);
      this.lightHue.set([hue[0] * on, hue[1] * on, hue[2] * on, at.h], lights * 4);
      for (let c = 0; c < 3; c++) lit[c] += hue[c] * on;
      most += on;
      lights++;
    });
    const tint = (frame.tint ?? 0) * Math.min(1, most);
    const haze = AIR.map((v, c) => (v + ((lit[c] / Math.max(1, most)) * 0.42 - v) * tint) * (frame.air ?? 1)) as Hue;
    const lamps = (p: Program) => {
      gl.uniform1i(p.at("uLights"), lights);
      if (lights > 0) {
        gl.uniform4fv(p.at("uLightAt"), this.lightAt);
        gl.uniform4fv(p.at("uLightHue"), this.lightHue);
      }
    };

    gl.bindFramebuffer(gl.FRAMEBUFFER, msaa.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    const t = programs.tower;
    gl.useProgram(t.id);
    gl.bindVertexArray(vaos.tower);
    gl.uniformMatrix4fv(t.at("uVP"), false, vp);
    gl.uniform3fv(t.at("uHeat"), this.heat);
    gl.uniform3f(t.at("uCam"), pose.x, pose.y, pose.z);
    gl.uniform1f(t.at("uTall"), tall);
    gl.uniform1f(t.at("uBuild"), build);
    gl.uniform1f(t.at("uTime"), time);
    gl.uniform1f(t.at("uLand"), land);
    gl.uniform1f(t.at("uHover"), frame.hover);
    gl.uniform1f(t.at("uFloor"), FLOOR * HEIGHT);
    gl.uniform2f(t.at("uFog"), focus * 0.85, focus * 1.5 + 14);
    gl.uniform3f(t.at("uHaze"), haze[0], haze[1], haze[2]);
    lamps(t);
    gl.uniform4f(t.at("uFold"), frame.fold[0], frame.fold[1], this.foldAt, land);

    if (night) {
      gl.uniform1f(t.at("uMirror"), -1);
      gl.drawElementsInstanced(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0, this.towers.length);
      this.drawPanels(frame, vp, haze, -1);

      const g = programs.ground;
      gl.useProgram(g.id);
      gl.bindVertexArray(vaos.ground);
      gl.depthMask(false);
      gl.uniformMatrix4fv(g.at("uVP"), false, vp);
      // Runs back to the name, which stands behind the city.
      gl.uniform4f(g.at("uGround"), 0, 72, 220, 86);
      gl.uniform4f(g.at("uCity"), (this.weeks * WORLD_PITCH) / 2, 3.5 * WORLD_PITCH, WORLD_PITCH, this.weeks);
      gl.uniform1f(g.at("uLand"), land);
      gl.uniform1f(g.at("uBuild"), build);
      gl.uniform1f(g.at("uTime"), time);
      gl.uniform2f(g.at("uGlass"), 0.6, 0.5);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.spill);
      gl.uniform1i(g.at("uSpill"), 0);
      lamps(g);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
    }

    gl.useProgram(t.id);
    gl.bindVertexArray(vaos.tower);
    gl.uniform1f(t.at("uMirror"), 1);
    gl.drawElementsInstanced(gl.TRIANGLES, this.indexCount, gl.UNSIGNED_SHORT, 0, this.towers.length);

    if (night) this.drawPanels(frame, vp, haze, 1);

    const rain = Math.min(1, Math.max(0, build * 3 - 2)) * Math.max(0, 1 - land * 3);
    if (rain > 0 && this.drops > 0) {
      const d = programs.drop;
      gl.useProgram(d.id);
      gl.bindVertexArray(vaos.drop);
      gl.depthMask(false);
      gl.uniformMatrix4fv(d.at("uVP"), false, vp);
      gl.uniform3f(d.at("uRight"), Math.cos(pose.yaw), 0, Math.sin(pose.yaw));
      gl.uniform1f(d.at("uTime"), time);
      gl.uniform1f(d.at("uTall"), tall);
      gl.uniform1f(d.at("uFall"), 34);
      // Never thinner than about two pixels, however far away.
      gl.uniform2f(d.at("uStreak"), Math.max(0.07, focus * 0.0011), Math.max(2.6, focus * 0.034));
      gl.uniform1f(d.at("uAlpha"), rain);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.drops);
      gl.depthMask(true);
    }

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, msaa.fbo);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, scene.fbo);
    gl.blitFramebuffer(0, 0, this.width, this.height, 0, 0, this.width, this.height, gl.COLOR_BUFFER_BIT, gl.NEAREST);

    gl.bindVertexArray(vaos.screen);
    if (night) this.bloom(scene);

    const c = programs.composite;
    gl.useProgram(c.id);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.width, this.height);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.sample(0, scene.tex, c.at("uScene"));
    this.sample(1, this.upChain[0].tex, c.at("uBloom"));
    gl.uniform1f(c.at("uGlow"), night ? 0.85 * tall : 0);
    gl.uniform1f(c.at("uTime"), time);
    // The horizon sits where a level line of sight leaves the screen.
    const lens = Math.tan(pose.fov / 2);
    gl.uniform4f(c.at("uSky"), Math.tan(pose.pitch) / lens + pose.sy, lens, night ? tall * build : 0, pose.y / REACH);
    gl.uniform3f(c.at("uHaze"), haze[0], haze[1], haze[2]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private drawPanels({ power, risen, pose, time, land }: Frame, vp: Float32Array, haze: Hue, mirror: 1 | -1) {
    if (!power || this.slabs.length === 0) return;
    const { gl } = this;
    const p = this.programs.panel;
    gl.useProgram(p.id);
    gl.bindVertexArray(this.vaos.screen);
    gl.uniformMatrix4fv(p.at("uVP"), false, vp);
    gl.uniform3f(p.at("uCam"), pose.x, pose.y, pose.z);
    gl.uniform3f(p.at("uHaze"), haze[0], haze[1], haze[2]);
    gl.uniform1f(p.at("uMirror"), mirror);
    gl.uniform1f(p.at("uTime"), time);
    const alpha = Math.max(0, 1 - land * 2.5);
    gl.uniform1f(p.at("uAlpha"), alpha);
    // Opaque: the picture's alpha is a mark for the bloom (shaders.ts).
    if (mirror > 0 && alpha > 0.99) gl.disable(gl.BLEND);
    this.slabs.forEach((slab, i) => {
      const { at, hue, crop } = slab;
      const up = risen?.[i] ?? 1;
      if (up <= 0) return;
      gl.uniform4f(p.at("uAt"), at.x, at.y - (1 - up) * (at.h + at.y + 1), at.z, at.turn * RAD);
      gl.uniform3f(p.at("uSize"), at.w, at.h, BEZEL);
      gl.uniform4f(p.at("uCrop"), crop[0], crop[1], crop[2], crop[3]);
      gl.uniform1f(p.at("uPower"), slab.painted ? power[i] : 0);
      gl.uniform3f(p.at("uHue"), hue[0] * power[i], hue[1] * power[i], hue[2] * power[i]);
      this.sample(0, slab.tex, p.at("uTex"));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    });
    gl.enable(gl.BLEND);
  }

  private sample(unit: number, tex: WebGLTexture, at: WebGLUniformLocation | null) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(at, unit);
  }

  private bloom(scene: Target) {
    const { gl, programs, chain, upChain } = this;
    const { down, up } = programs;
    gl.useProgram(down.id);
    let from = scene;
    chain.forEach((to, i) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      gl.viewport(0, 0, to.w, to.h);
      this.sample(0, from.tex, down.at("uTex"));
      gl.uniform2f(down.at("uTexel"), 1 / from.w, 1 / from.h);
      gl.uniform1f(down.at("uThreshold"), i === 0 ? 0.42 : 0);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      from = to;
    });
    gl.useProgram(up.id);
    for (let i = upChain.length - 1; i >= 0; i--) {
      const to = upChain[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, to.fbo);
      gl.viewport(0, 0, to.w, to.h);
      this.sample(0, from.tex, up.at("uTex"));
      this.sample(1, chain[i].tex, up.at("uBase"));
      gl.uniform2f(up.at("uTexel"), 0.5 / from.w, 0.5 / from.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      from = to;
    }
  }

  dispose() {
    this.freeTargets();
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }
}
