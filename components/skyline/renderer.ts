import { type CalendarCell, calendarHalves, weekCount } from "@/lib/github/calendar";
import { type Box, HEIGHT, type Panel, type Pose, type Tower, WORLD_PITCH, cellToWorld, clamp01, viewProjection } from "@/lib/skyline/camera";
import type { Gate } from "@/lib/skyline/gate";
import { type Piece, STRIDE } from "@/lib/skyline/pieces";
import { glow } from "@/lib/skyline/route";

import {
  COMPOSITE_FS,
  DOTS_FS,
  DOWN_FS,
  DROP_FS,
  DROP_VS,
  FLOCK_FS,
  FLOCK_VS,
  GATE_FS,
  GATE_VS,
  GROUND_FS,
  GROUND_VS,
  MAX_BLOCKS,
  MAX_LIGHTS,
  PANEL_FS,
  PANEL_VS,
  PING_FS,
  PING_VS,
  SCREEN_VS,
  SOLID_FS,
  SOLID_VS,
  TOWER_FS,
  TOWER_VS,
  UP_FS,
} from "./shaders";

/** Contributions per floor of windows. */
const FLOOR = 4;
/** The ground, from behind the camera to the line where the name stands in the hero (z). */
const FLOOR_FRONT = 158;
const NAME_LINE = -14;
const DROPS = 34;
/** How far they fall, in world units. */
const FALL = 34;
/** As many more fall through the gate while it is there. */
const SHOWER = 52;
/** And how many fall on tomorrow's plot, once the camera has arrived there. */
const GATHER = 12;
/** The most commits the gate stops (lib/cases CATCHES). */
const STOPS = 4;
/** What a commit is coloured by: passed, not looked at yet, stopped. */
const PASSED = [0.404, 0.878, 0.957] as const;
const UNSEEN = [0.5, 0.62, 0.72] as const;
const STOPPED = [0.949, 0.533, 0.608] as const;
/** How far round a commit the gate's squares light up. */
const PING_REACH = 7;
const BLOOM_LEVELS = 4;
/** Width of the frame round a product's screen, of the screen's own. */
const BEZEL = 0.0094;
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
  /** How much of each one's colour is in the air, where that is not as much: one that has gone down for a set piece leaves it. */
  tinge?: number[];
  /** 0..1 per product screen: under the floor to standing on it. */
  risen?: number[];
  /** Per product screen: how bright its picture is, 1 as it is. */
  shine?: number[];
  /** Where the screens stand right now, if not where setPanels had them. */
  panels?: Panel[];
  /** The set pieces that show. */
  pieces?: PieceState[];
  /** The board of dots: where, how far it is up, and how far its dots have turned (showDots), all 0..1. */
  board?: { at: Panel; up: number; flip: number; shine: number };
  /** 0..1: how far the air takes the colour of the screens that are on. */
  tint?: number;
  /** 0..1: how much light is in the air at all. */
  air?: number;
  gate?: GateState;
  /** The board of dots that the gate's squares come from, while they do, and how many it has either way. */
  flock?: { at: Panel; columns: number; rows: number };
  /** Commits still to be written: they gather over this plot, 0..1 how far. */
  gather?: { x: number; z: number; much: number };
  /** How much further back than the name's line the floor goes, and the distance from the camera it ends at, level. */
  floor?: { more: number; rim: number };
  /** Where small print stands on the picture, four places at most, and 0..1 how far the rain and the floor's lights keep off it. */
  dry?: Array<{ box: Box; much: number }>;
  /** The picture is solid but for this much of the window, in pixels from its top: there the page's words are read. */
  hole?: { top: number; bottom: number; soft: number; solid: number };
  /** 0..1: whether the caption lies along its lower edge. It is dark, and so is the page right under it. */
  lid?: number;
};

/** The gate over the city (lib/skyline/gate.ts), all from 0 to 1. */
export type GateState = {
  /** There at all. */
  on: number;
  /** How bright its squares are. */
  level: number;
  /** How far the city under it steps back into the dark: at 1 only its streets are left. */
  hush: number;
  /** How far it has assembled. Less than nothing while its first squares are still on their way. */
  built: number;
  /** The light of each product's squares. */
  lights: number[];
  /** How much of what it stops still shows. */
  shown: number;
  /** The commits it stops: where, how far each has fallen, and for how many seconds it has been stopped. */
  stops: Array<{ x: number; z: number; fallen: number; since: number }>;
};

/** What the shader reads off a set piece (SOLID_VS): nothing, a run so far, lights going round, one kind picked out, a reply being written, a heap being sorted, a globe turning, a review going round, jobs on their lanes, floors of light in racks. */
export const READS = { nothing: 0, run: 1, rounds: 2, kind: 3, reply: 4, sorting: 5, globe: 6, review: 7, lanes: 8, racks: 9 } as const;

/** One set piece (lib/skyline/pieces.ts) as it stands right now. */
export type PieceState = {
  /** Which of those given to setPieces. */
  piece: number;
  mode: (typeof READS)[keyof typeof READS];
  /** Where it stands, and its turn in degrees. */
  at: [number, number, number, number];
  /** Per part, 0..1: how far it has gone up. */
  grown: [number, number, number, number];
  /** Per part, in turns: how far it has gone round. Of a reply: which model writes it, and which was cut off (-1: none). Of a globe: its spin, and its lean in radians. Of lanes: how far their jobs have come. */
  spun?: [number, number, number, number];
  /** How far a run has been read or a heap sorted (0..1), how many rounds a review has made, how far the light of the racks has gone from one pick to the next, or the kind that is picked out (-1: all). */
  read?: number;
  /** Where the third part of a run is, and its turn in radians. Of a reply: how far each word on its way is. Of lanes: how long they are. Of racks: the floor and the rack picked out, and those before. Of the others: the kind picked out (-1: all). */
  head?: [number, number, number, number];
  /** A bit for each word of a reply: arrived, and written by the second model. */
  words?: [number, number];
  /** How much air it has round it, that glows at its edge. */
  aura?: number;
  /** How large it is, 1 as it was built. */
  scale?: number;
  shine: number;
};

type Hue = [number, number, number];

/** A part of a picture, as fractions of it from its top left: x, y, width, height. */
export type Region = [number, number, number, number];

/** What goes on a screen: which part of the picture, how much it is brightened (1: not), and the colour of its light where that is not its average (#rrggbb). */
export type Look = { region: Region; gain: number; glow?: string };

/** A product's screen and the picture on it. One without a look only gives light: a set piece stands there. */
type Slab = { at: Panel; tex: WebGLTexture; look: Look | null; crop: Region; aspect: number; hue: Hue; painted: boolean };

/** A falling commit. `extra` ones only ever fall through the gate. */
type Drop = { x: number; z: number; roof: number; phase: number; speed: number; extra: boolean };

/** Many boxes at once: what they are drawn from, and the buffer that is theirs alone. */
type Boxes = { vao: WebGLVertexArrayObject; own: WebGLBuffer };

type Program = { id: WebGLProgram; at: (name: string) => WebGLUniformLocation | null };
/** Sets what several programs share for this frame. */
type Setup = (p: Program) => void;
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
  private vaos: Record<"tower" | "ground" | "drop" | "ping" | "screen", WebGLVertexArrayObject>;
  private programs: Record<"tower" | "ground" | "solid" | "drop" | "gate" | "flock" | "ping" | "panel" | "dots" | "down" | "up" | "composite", Program>;
  private slabs: Slab[] = [];
  private pieces: Array<Boxes & { count: number }> = [];
  private dots: WebGLTexture | null = null;
  /** The unit box every tower and block is an instance of. */
  private box: { vertices: WebGLBuffer; indices: WebGLBuffer; count: number };
  private eye = document.createElement("canvas");
  private lightAt = new Float32Array(MAX_LIGHTS * 4);
  private lightHue = new Float32Array(MAX_LIGHTS * 4);
  private spill: WebGLTexture;
  private rain: Drop[];
  private shower: Drop[] = [];
  private gate: Gate | null = null;
  private blocks = new Float32Array(MAX_BLOCKS * 3);
  /** Eight floats each, written anew every frame. */
  private falling = { data: new Float32Array((DROPS + SHOWER + STOPS + GATHER) * 8), buffer: null as WebGLBuffer | null, count: 0 };
  private pings = { data: new Float32Array((DROPS + SHOWER + STOPS) * 8), buffer: null as WebGLBuffer | null, count: 0 };
  private msaa: { fbo: WebGLFramebuffer; color: WebGLRenderbuffer; depth: WebGLRenderbuffer } | null = null;
  private scene: Target | null = null;
  private chain: Target[] = [];
  private upChain: Target[] = [];
  private width = 0;
  private height = 0;
  /** Device pixels per CSS px. */
  private ratio = 1;

  constructor(
    private canvas: HTMLCanvasElement,
    cells: CalendarCell[],
  ) {
    // As it was made in surface.ts.
    const gl = canvas.getContext("webgl2");
    if (!gl || gl.isContextLost()) throw new Error("WebGL2 unavailable");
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
      solid: this.program(SOLID_VS, SOLID_FS),
      drop: this.program(DROP_VS, DROP_FS),
      gate: this.program(GATE_VS, GATE_FS),
      flock: this.program(FLOCK_VS, FLOCK_FS),
      ping: this.program(PING_VS, PING_FS),
      panel: this.program(PANEL_VS, PANEL_FS),
      dots: this.program(PANEL_VS, DOTS_FS),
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
    this.rain = [...dropOf].map(([i, d]) => ({ x: this.towers[i].x, z: this.towers[i].z, roof: this.towers[i].height, ...d, extra: false }));

    const { vertices, indices } = boxMesh();
    const mesh = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    this.box = { vertices: this.buffer(vertices), indices: mesh, count: indices.length };
    const instances = new Float32Array(
      cells.flatMap((cell, i) => {
        const t = this.towers[i];
        const drop = dropOf.get(i);
        const order = cell.week / Math.max(1, this.weeks - 1);
        return [t.x, t.z, t.height, cell.level, seeded(i), order * 0.92 + seeded(i + 5000) * 0.08, drop?.phase ?? 0, drop?.speed ?? 0];
      }),
    );

    const { vao: tower } = this.boxes(instances, 2);

    const quad = new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]);
    const ground = this.vao();
    this.buffer(quad);
    this.attribute(0, 2, 8, 0);

    const drop = this.vao();
    this.buffer(new Float32Array([-1, 0, 1, 0, -1, 1, 1, 1]));
    this.attribute(0, 2, 8, 0);
    this.falling.buffer = this.buffer(this.falling.data, gl.DYNAMIC_DRAW);
    this.attribute(1, 4, 32, 0, 1);
    this.attribute(2, 4, 32, 16, 1);

    const ping = this.vao();
    this.buffer(quad);
    this.attribute(0, 2, 8, 0);
    this.pings.buffer = this.buffer(this.pings.data, gl.DYNAMIC_DRAW);
    this.attribute(1, 4, 32, 0, 1);
    this.attribute(2, 4, 32, 16, 1);

    const screen = this.vao();
    this.buffer(quad);
    this.attribute(0, 2, 8, 0);
    gl.bindVertexArray(null);
    this.vaos = { tower, ground, drop, ping, screen };
    this.spill = this.spillTexture(cells);
  }

  /** Hangs the gate over the city; Frame.gate says when it shows. */
  setGate(gate: Gate | null) {
    this.gate = gate;
    const total = gate?.blocks.reduce((n, b) => n + b.count, 0) ?? 0;
    this.shower = [];
    if (!gate || total === 0) return;
    for (let k = 0; k < SHOWER; k++) {
      // Each falls on a square, any of them.
      let i = Math.floor(seeded(k + 1300) * total);
      const block = gate.blocks.find((b) => (i -= b.count) < 0) ?? gate.blocks[0];
      i += block.count;
      const column = block.column + Math.floor(i / gate.rows) + 0.5 - gate.columns / 2;
      const row = (i % gate.rows) + 0.5 - gate.rows / 2;
      this.shower.push({
        x: gate.x + column * gate.pitch,
        z: gate.z + row * gate.pitch,
        roof: gate.y - 6,
        phase: seeded(k + 1700),
        speed: 0.13 + seeded(k + 2100) * 0.13,
        extra: true,
      });
    }
  }

  /** The blocks each set piece is made of; Frame.pieces says which stand where. */
  setPieces(pieces: Piece[]) {
    const { gl } = this;
    for (const { vao, own } of this.pieces) {
      gl.deleteVertexArray(vao);
      gl.deleteBuffer(own);
    }
    this.pieces = pieces.map(({ data, count }) => ({ ...this.boxes(data, STRIDE / 4), count }));
    gl.bindVertexArray(null);
  }

  /** Stands the product screens in the city, dark until painted and lit. */
  setPanels(panels: Panel[], looks: Array<Look | null>) {
    const { gl } = this;
    this.slabs = panels.map((at, i) => {
      const old = this.slabs[i];
      const look = looks[i];
      if (old) return { ...old, at, look, crop: look ? cover(old.aspect, at.w / at.h, look.region) : old.crop };
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([6, 9, 16, 255]));
      this.sampling();
      return { at, tex, look, crop: [1, 1, 0, 0], aspect: at.w / at.h, hue: [0.2, 0.5, 0.6], painted: false };
    });
  }

  /** What the board of dots showed, and what it turns to: a number per dot (lib/skyline/dots.ts), from the top left. */
  showDots(was: Uint8Array, now: Uint8Array, columns: number) {
    const { gl } = this;
    const both = new Uint8Array(now.length * 2);
    now.forEach((what, i) => both.set([was[i] ?? 0, what], i * 2));
    this.dots ??= gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.dots);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8UI, columns, now.length / columns, 0, gl.RG_INTEGER, gl.UNSIGNED_BYTE, both);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  }

  /** Puts a picture, or the current frame of a video, on a screen. */
  paint(i: number, source: HTMLImageElement | HTMLVideoElement | HTMLCanvasElement | ImageBitmap, meter = true) {
    const slab = this.slabs[i];
    if (!slab?.look) return;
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
    slab.crop = cover(slab.aspect, slab.at.w / slab.at.h, slab.look.region);
    if (meter || !slab.painted) this.meter(slab, source, slab.look.region);
    slab.painted = true;
  }

  /**
   * The light a picture gives off: its average, led by its bright parts. Read
   * closely enough that a small bright one counts the same in every size the
   * picture is served in.
   */
  private meter(slab: Slab, source: CanvasImageSource, [x, y, w, h]: Region) {
    const own = slab.look?.glow;
    if (own) {
      slab.hue = [1, 3, 5].map((at) => parseInt(own.slice(at, at + 2), 16) / 255) as Hue;
      return;
    }
    const { eye } = this;
    const [across, down] = [48, 32];
    eye.width = across;
    eye.height = down;
    const ctx = eye.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;
    // The whole picture, so large that the part to read fills the canvas: what
    // an image from a srcset says of its size is not in its own pixels.
    ctx.drawImage(source, (-x / w) * across, (-y / h) * down, across / w, down / h);
    const { data } = ctx.getImageData(0, 0, across, down);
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

  /** Only begins to build it. Whoever asks how that went waits for it, so nothing does before `ready`. */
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
    }
    gl.linkProgram(id);
    const cache = new Map<string, WebGLUniformLocation | null>();
    const at = (name: string) => {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(id, name));
      return cache.get(name) ?? null;
    };
    return { id, at };
  }

  /** Whether everything it draws with is built: browsers do that beside the page where they can. Throws if they could not. */
  ready(): boolean {
    const { gl } = this;
    const beside = gl.getExtension("KHR_parallel_shader_compile");
    const all = Object.values(this.programs);
    if (beside && !all.every(({ id }) => gl.getProgramParameter(id, beside.COMPLETION_STATUS_KHR))) return false;
    for (const { id } of all) {
      if (gl.getProgramParameter(id, gl.LINK_STATUS)) continue;
      const why = [gl.getProgramInfoLog(id), ...(gl.getAttachedShaders(id) ?? []).map((shader) => gl.getShaderInfoLog(shader))];
      throw new Error(`program: ${why.filter(Boolean).join(" ")}`);
    }
    return true;
  }

  private vao(): WebGLVertexArrayObject {
    const vao = this.gl.createVertexArray();
    this.gl.bindVertexArray(vao);
    return vao;
  }

  private buffer(data: Float32Array, usage: number = this.gl.STATIC_DRAW): WebGLBuffer {
    const { gl } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, usage);
    return buffer;
  }

  /** The unit box, once for every instance; its attributes come in fours from location 2 on. */
  private boxes(instances: Float32Array, fours: number): Boxes {
    const { gl, box } = this;
    const vao = this.vao();
    gl.bindBuffer(gl.ARRAY_BUFFER, box.vertices);
    this.attribute(0, 3, 24, 0);
    this.attribute(1, 3, 24, 12);
    const own = this.buffer(instances);
    for (let i = 0; i < fours; i++) this.attribute(2 + i, 4, fours * 16, i * 16, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, box.indices);
    return { vao, own };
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
    this.ratio = ratio;
    if (w === this.width && h === this.height) return;
    const { gl } = this;
    this.canvas.width = this.width = w;
    this.canvas.height = this.height = h;
    this.freeTargets();

    // Two samples a pixel are enough where two pixels make up one on the page.
    const samples = Math.min(ratio >= 1.5 ? 2 : 4, gl.getParameter(gl.MAX_SAMPLES) as number);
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
      const { hue } = slab;
      const shine = (frame.shine?.[i] ?? 1) * tall;
      const much = (frame.tinge ?? frame.power)?.[i] ?? 0;
      for (let c = 0; c < 3; c++) lit[c] += hue[c] * much * shine;
      most += much * shine;
      const on = (frame.power?.[i] ?? 0) * shine;
      if (on < 0.004 || lights >= MAX_LIGHTS) return;
      const at = frame.panels?.[i] ?? slab.at;
      this.lightAt.set([at.x, at.z, at.turn * RAD, at.w / 2], lights * 4);
      this.lightHue.set([hue[0] * on, hue[1] * on, hue[2] * on, at.h], lights * 4);
      lights++;
    });
    if (frame.board && lights < MAX_LIGHTS) {
      const { at, up, shine } = frame.board;
      const on = up * shine * tall * 0.4;
      this.lightAt.set([at.x, at.z, at.turn * RAD, at.w / 2], lights * 4);
      this.lightHue.set([0.55 * on, 0.8 * on, 0.9 * on, at.h], lights * 4);
      lights++;
    }
    const tint = (frame.tint ?? 0) * Math.min(1, most);
    const haze = AIR.map((v, c) => (v + ((lit[c] / Math.max(1, most)) * 0.42 - v) * tint) * (frame.air ?? 1)) as Hue;
    const lamps = (p: Program) => {
      gl.uniform1i(p.at("uLights"), lights);
      if (lights > 0) {
        gl.uniform4fv(p.at("uLightAt"), this.lightAt);
        gl.uniform4fv(p.at("uLightHue"), this.lightHue);
      }
    };

    const { ratio } = this;
    const [edges, much] = [new Float32Array(16), new Float32Array(4)];
    frame.dry?.slice(0, 4).forEach(({ box: { left, top, width, height }, ...print }, i) => {
      const foot = this.height - (top + height) * ratio;
      edges.set([left * ratio, foot, (left + width) * ratio, foot + height * ratio], i * 4);
      much[i] = print.much;
    });
    const keepOff = (p: Program) => {
      gl.uniform4fv(p.at("uDry"), edges);
      gl.uniform4fv(p.at("uKeep"), much);
      gl.uniform1f(p.at("uSoft"), 28 * ratio);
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
    gl.uniform1f(t.at("uHush"), (frame.gate?.hush ?? 0) * tall);
    gl.uniform2f(t.at("uFog"), focus * 0.85, focus * 1.5 + 14);
    gl.uniform3f(t.at("uHaze"), haze[0], haze[1], haze[2]);
    lamps(t);
    gl.uniform4f(t.at("uFold"), frame.fold[0], frame.fold[1], this.foldAt, land);

    if (night) {
      gl.uniform1f(t.at("uMirror"), -1);
      gl.drawElementsInstanced(gl.TRIANGLES, this.box.count, gl.UNSIGNED_SHORT, 0, this.towers.length);
      this.drawPanels(frame, vp, haze, keepOff, -1);
      this.drawBoard(frame, vp, keepOff, -1);
      this.drawPieces(frame, vp, haze, lamps, keepOff, -1);

      const g = programs.ground;
      gl.useProgram(g.id);
      gl.bindVertexArray(vaos.ground);
      gl.depthMask(false);
      gl.uniformMatrix4fv(g.at("uVP"), false, vp);
      // Runs back to the name, which stands behind the city.
      const { more, rim } = frame.floor ?? { more: 0, rim: 1e4 };
      const back = NAME_LINE - more;
      gl.uniform4f(g.at("uGround"), 0, (FLOOR_FRONT + back) / 2, 220, (FLOOR_FRONT - back) / 2);
      gl.uniform1f(g.at("uRim"), rim);
      gl.uniform4f(g.at("uCity"), (this.weeks * WORLD_PITCH) / 2, 3.5 * WORLD_PITCH, WORLD_PITCH, this.weeks);
      gl.uniform1f(g.at("uLand"), land);
      gl.uniform1f(g.at("uBuild"), build);
      gl.uniform1f(g.at("uTime"), time);
      gl.uniform2f(g.at("uGlass"), 0.6, 0.5);
      gl.uniform1f(g.at("uHush"), frame.gate?.hush ?? 0);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, this.spill);
      gl.uniform1i(g.at("uSpill"), 0);
      lamps(g);
      keepOff(g);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.depthMask(true);
    }

    gl.useProgram(t.id);
    gl.bindVertexArray(vaos.tower);
    gl.uniform1f(t.at("uMirror"), 1);
    gl.drawElementsInstanced(gl.TRIANGLES, this.box.count, gl.UNSIGNED_SHORT, 0, this.towers.length);

    if (night) {
      this.drawPanels(frame, vp, haze, keepOff, 1);
      this.drawBoard(frame, vp, keepOff, 1);
      this.drawPieces(frame, vp, haze, lamps, keepOff, 1);
    }

    const rain = Math.min(1, Math.max(0, build * 3 - 2)) * Math.max(0, 1 - land * 3);
    this.fall(time, tall, frame);
    if (this.gate && frame.gate && (frame.gate.on > 0.004 || frame.flock)) this.drawGate(this.gate, frame.gate, frame.flock, vp, time);
    if (rain > 0 && this.falling.count > 0) {
      const d = programs.drop;
      gl.useProgram(d.id);
      gl.bindVertexArray(vaos.drop);
      this.upload(this.falling);
      gl.depthMask(false);
      gl.uniformMatrix4fv(d.at("uVP"), false, vp);
      const [cy, sy, cp, sp] = [Math.cos(pose.yaw), Math.sin(pose.yaw), Math.cos(pose.pitch), Math.sin(pose.pitch)];
      gl.uniform3f(d.at("uRight"), cy, 0, sy);
      gl.uniform3f(d.at("uUp"), sy * sp, cp, -cy * sp);
      // Never thinner than about two pixels, however far away.
      gl.uniform2f(d.at("uStreak"), Math.max(0.07, focus * 0.0011), Math.max(2.6, focus * 0.034));
      gl.uniform1f(d.at("uAlpha"), rain);
      keepOff(d);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.falling.count);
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
    const { hole } = frame;
    const high = this.height / this.ratio;
    gl.uniform4f(c.at("uHole"), (hole?.top ?? 0) / high, (hole?.bottom ?? 0) / high, (hole?.soft ?? 0) / high, hole?.solid ?? 0);
    gl.uniform1f(c.at("uParts"), hole ? 1 : 0);
    gl.uniform1f(c.at("uLid"), frame.lid ?? 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  /** Where every commit is right now, and the light of those that just met the gate. */
  private fall(time: number, tall: number, { gate: state, gather }: Frame) {
    const { falling, pings, gate } = this;
    falling.count = pings.count = 0;
    const put = (to: typeof falling, at: number[], ink: readonly number[], last: number) => {
      to.data.set([...at, ...ink, last], to.count * 8);
      to.count++;
    };
    const on = gate ? (state?.on ?? 0) : 0;
    for (const drop of on > 0.004 ? [...this.rain, ...this.shower] : this.rain) {
      const t = (((time * drop.speed + drop.phase) % 1) + 1) % 1;
      const roof = drop.roof * (drop.extra ? 1 : tall);
      const y = roof + (1 - t) * FALL;
      let shows = clamp01(t / 0.18);
      let ink: readonly number[] = PASSED;
      if (gate && on > 0.004) {
        const over = y - gate.y;
        // Those that fall on the city anyway thin out, so the ones that meet the gate can be followed.
        if (drop.extra) shows *= on * clamp01(1 + over / 5);
        else if (drop.phase > 0.45) shows *= 1 - on;
        if (over > 0) ink = PASSED.map((c, i) => c + (UNSEEN[i] - c) * on);
        // In share of the way down: where the gate is.
        const met = 1 - (gate.y - roof) / FALL;
        const since = (t >= met ? t - met : t - met + 1) / drop.speed;
        if (since < 2) put(pings, [drop.x, drop.z, since * 5.5, 0.5 * Math.exp(-since * 2.4)], PASSED, 0.95 * Math.exp(-since * 2.8));
      }
      if (shows > 0.004) put(falling, [drop.x, y, drop.z, shows], ink, 1);
    }
    for (let k = 0; k < (gather && gather.much > 0.004 ? GATHER : 0); k++) {
      const { x, z, much } = gather!;
      const t = (time * (0.13 + seeded(k + 210) * 0.09) + seeded(k + 230)) % 1;
      const far = 0.4 * seeded(k + 250) + (1 - much) * (8 + 22 * seeded(k + 270));
      const way = seeded(k + 290) * Math.PI * 2;
      put(falling, [x + Math.cos(way) * far, (1 - t) * FALL * 0.7, z + Math.sin(way) * far, clamp01(t / 0.18) * much], PASSED, 1);
    }
    if (!gate || on <= 0.004) return;
    const { stops, shown } = state ?? { stops: [], shown: 0 };
    if (shown < 0.004) return;
    for (const { x, z, fallen, since } of stops.slice(0, STOPS)) {
      if (fallen <= 0) continue;
      const stood = Math.exp(-since * 2.2);
      put(falling, [x, gate.y + (1 - fallen) * 24, z, on * shown * clamp01(fallen * 4) * (0.8 + 0.2 * stood)], STOPPED, 1.7 + 0.9 * stood);
      if (since > 0) {
        const beat = 1.25 + 0.15 * Math.sin(time * 2.1 + x) + 0.5 * stood;
        put(pings, [x, z, Math.min(since * 7, PING_REACH), 1.2 * stood * shown], STOPPED, beat * shown);
      }
    }
  }

  private upload({ data, buffer, count }: { data: Float32Array; buffer: WebGLBuffer | null; count: number }) {
    const { gl } = this;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * 8);
  }

  /** The gate itself, what is still on its way to it, then the light of the commits that meet it. */
  private drawGate(gate: Gate, state: GateState, flock: Frame["flock"], vp: Float32Array, time: number) {
    const { gl, programs, vaos, pings } = this;
    gate.blocks.slice(0, MAX_BLOCKS).forEach((block, i) => this.blocks.set([block.column, block.count, state.lights[i] ?? 0], i * 3));
    const squares = (p: Program) => {
      gl.useProgram(p.id);
      gl.uniformMatrix4fv(p.at("uVP"), false, vp);
      gl.uniform4f(p.at("uGate"), gate.x - (gate.columns * gate.pitch) / 2, gate.z - (gate.rows * gate.pitch) / 2, gate.y, gate.pitch);
      gl.uniform2f(p.at("uCells"), gate.columns, gate.rows);
      gl.uniform1i(p.at("uBlocks"), Math.min(MAX_BLOCKS, gate.blocks.length));
      gl.uniform3fv(p.at("uBlock"), this.blocks);
      gl.uniform1f(p.at("uOn"), state.on);
      gl.uniform1f(p.at("uBuilt"), state.built);
    };
    gl.depthMask(false);
    squares(programs.gate);
    gl.uniform1f(programs.gate.at("uLevel"), state.level);
    gl.uniform1f(programs.gate.at("uTime"), time);
    gl.bindVertexArray(vaos.screen);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (flock) {
      const { at, columns, rows } = flock;
      squares(programs.flock);
      gl.uniform1f(programs.flock.at("uLevel"), state.level);
      gl.uniform4f(programs.flock.at("uFrom"), at.x, at.y, at.z, at.turn * RAD);
      gl.uniform4f(programs.flock.at("uBoard"), at.w, at.h, columns, rows);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, gate.blocks.reduce((n, block) => n + block.count, 0));
    }
    if (pings.count > 0) {
      squares(programs.ping);
      gl.uniform1f(programs.ping.at("uReach"), PING_REACH);
      gl.bindVertexArray(vaos.ping);
      this.upload(pings);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, pings.count);
    }
    gl.depthMask(true);
  }

  private drawPieces({ pieces, pose, time, land, focus }: Frame, vp: Float32Array, haze: Hue, lamps: Setup, keepOff: Setup, mirror: 1 | -1) {
    const alpha = Math.max(0, 1 - land * 2.5);
    if (!pieces?.length || alpha === 0) return;
    const { gl } = this;
    const p = this.programs.solid;
    gl.useProgram(p.id);
    gl.uniformMatrix4fv(p.at("uVP"), false, vp);
    gl.uniform3f(p.at("uCam"), pose.x, pose.y, pose.z);
    gl.uniform3f(p.at("uHaze"), haze[0], haze[1], haze[2]);
    gl.uniform2f(p.at("uFog"), focus * 1.1, focus * 1.7 + 20);
    gl.uniform1f(p.at("uMirror"), mirror);
    gl.uniform1f(p.at("uTime"), time);
    lamps(p);
    keepOff(p);
    for (const { piece, mode, at, grown, spun = [0, 0, 0, 0], read = -1, head = [0, 0, 0, 0], words = [0, 0], aura = 0, scale = 1, shine } of pieces) {
      const made = this.pieces[piece];
      if (!made || !grown.some((g) => g > 0.002)) continue;
      gl.bindVertexArray(made.vao);
      gl.uniform1i(p.at("uMode"), mode);
      gl.uniform4f(p.at("uAt"), at[0], at[1], at[2], at[3] * RAD);
      gl.uniform4fv(p.at("uGrown"), grown);
      gl.uniform4fv(p.at("uSpun"), spun);
      gl.uniform4fv(p.at("uHead"), head);
      gl.uniform2ui(p.at("uWords"), words[0], words[1]);
      gl.uniform1f(p.at("uRead"), read);
      gl.uniform1f(p.at("uShine"), shine);
      gl.uniform1f(p.at("uScale"), scale);
      gl.uniform1f(p.at("uAura"), aura * shine);
      // A road in the air, and the whole of it again under the floor, would read as two.
      gl.uniform1f(p.at("uAlpha"), alpha * (mirror < 0 && mode === READS.run ? 0.3 : 1));
      gl.drawElementsInstanced(gl.TRIANGLES, this.box.count, gl.UNSIGNED_SHORT, 0, made.count);
    }
  }

  private drawBoard({ board, pose, land }: Frame, vp: Float32Array, keepOff: Setup, mirror: 1 | -1) {
    const alpha = Math.max(0, 1 - land * 2.5);
    if (!board || !this.dots || board.up <= 0 || alpha === 0) return;
    const { gl } = this;
    const p = this.programs.dots;
    const { at, up, flip, shine } = board;
    gl.useProgram(p.id);
    gl.bindVertexArray(this.vaos.screen);
    gl.uniformMatrix4fv(p.at("uVP"), false, vp);
    gl.uniform3f(p.at("uCam"), pose.x, pose.y, pose.z);
    gl.uniform4f(p.at("uAt"), at.x, at.y - (1 - up) * (at.h + at.y + 0.5), at.z, at.turn * RAD);
    gl.uniform3f(p.at("uSize"), at.w, at.h, at.w * BEZEL);
    gl.uniform1f(p.at("uMirror"), mirror);
    gl.uniform1f(p.at("uAlpha"), alpha);
    gl.uniform1f(p.at("uPower"), up);
    gl.uniform1f(p.at("uShine"), shine);
    gl.uniform1f(p.at("uFlip"), flip);
    keepOff(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.dots);
    gl.uniform1i(p.at("uDots"), 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  private drawPanels({ power, risen, shine, pose, land, panels }: Frame, vp: Float32Array, haze: Hue, keepOff: Setup, mirror: 1 | -1) {
    if (!power || this.slabs.length === 0) return;
    const { gl } = this;
    const p = this.programs.panel;
    gl.useProgram(p.id);
    gl.bindVertexArray(this.vaos.screen);
    gl.uniformMatrix4fv(p.at("uVP"), false, vp);
    gl.uniform3f(p.at("uCam"), pose.x, pose.y, pose.z);
    gl.uniform3f(p.at("uHaze"), haze[0], haze[1], haze[2]);
    gl.uniform1f(p.at("uMirror"), mirror);
    keepOff(p);
    this.slabs.forEach((slab, i) => {
      const { hue, crop, look } = slab;
      const at = panels?.[i] ?? slab.at;
      const up = risen?.[i] ?? 1;
      if (up <= 0 || !look) return;
      // It takes shape as it leaves the floor: no dark rest of one is left standing on it.
      const alpha = Math.max(0, 1 - land * 2.5) * glow(up);
      gl.uniform1f(p.at("uAlpha"), alpha);
      // Opaque: the picture's alpha is a mark for the bloom (shaders.ts).
      if (mirror > 0 && alpha > 0.99) gl.disable(gl.BLEND);
      else gl.enable(gl.BLEND);
      gl.uniform4f(p.at("uAt"), at.x, at.y - (1 - up) * (at.h + at.y + 1), at.z, at.turn * RAD);
      gl.uniform3f(p.at("uSize"), at.w, at.h, at.w * BEZEL);
      gl.uniform4f(p.at("uCrop"), crop[0], crop[1], crop[2], crop[3]);
      gl.uniform1f(p.at("uPower"), slab.painted ? power[i] : 0);
      gl.uniform3f(p.at("uHue"), hue[0] * power[i], hue[1] * power[i], hue[2] * power[i]);
      gl.uniform1f(p.at("uShine"), shine?.[i] ?? 1);
      gl.uniform1f(p.at("uGain"), look.gain);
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
