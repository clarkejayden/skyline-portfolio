// Procedural facade textures for the night skyline. Row 0 of every buffer is the
// bottom of the texture, matching DataTexture layout.

type Rgb = [number, number, number];

export type FacadeKind = "stone" | "brick" | "deco" | "ribbon" | "glass" | "storefront";

export type FacadeStyle = {
  kind: FacadeKind;
  seed: number;
  wall: string;
  trim: string;
  frame: string;
  glass: string;
  /** World size of one bay and one floor. */
  bay: number;
  floor: number;
  /** Share of windows with the lights on. */
  occupancy: number;
  /** 0 = warm residential light, 1 = cool office light. */
  cool: number;
  /** How strongly windows cluster into runs along a floor. */
  clustering: number;
  clearcoat: number;
  glow: number;
};

export type FacadeBuffers = {
  width: number;
  height: number;
  cols: number;
  rows: number;
  albedo: Uint8Array;
  normal: Uint8Array;
  /** R = glass mask, G = roughness, B = metalness. */
  surface: Uint8Array;
  emissive: Uint8Array;
};

export const FACADE_STYLES: FacadeStyle[] = [
  {
    kind: "stone",
    seed: 11,
    wall: "#6f685e",
    trim: "#857d70",
    frame: "#2a2724",
    glass: "#3a4658",
    bay: 0.5,
    floor: 0.62,
    occupancy: 0.22,
    cool: 0.22,
    clustering: 0.35,
    clearcoat: 0.6,
    glow: 2.1,
  },
  {
    kind: "brick",
    seed: 23,
    wall: "#5e4036",
    trim: "#7a7166",
    frame: "#3b3631",
    glass: "#3a4454",
    bay: 0.48,
    floor: 0.6,
    occupancy: 0.2,
    cool: 0.18,
    clustering: 0.25,
    clearcoat: 0.55,
    glow: 2.1,
  },
  {
    kind: "deco",
    seed: 37,
    wall: "#686a6c",
    trim: "#55524f",
    frame: "#26282c",
    glass: "#3c4858",
    bay: 0.46,
    floor: 0.62,
    occupancy: 0.2,
    cool: 0.32,
    clustering: 0.55,
    clearcoat: 0.6,
    glow: 2.1,
  },
  {
    kind: "ribbon",
    seed: 51,
    wall: "#4c525a",
    trim: "#5c626a",
    frame: "#1f2329",
    glass: "#40506a",
    bay: 0.56,
    floor: 0.64,
    occupancy: 0.18,
    cool: 0.48,
    clustering: 0.75,
    clearcoat: 0.75,
    glow: 1.3,
  },
  {
    kind: "glass",
    seed: 67,
    wall: "#252c36",
    trim: "#39424e",
    frame: "#2c333d",
    glass: "#4a5c78",
    bay: 0.5,
    floor: 0.64,
    occupancy: 0.16,
    cool: 0.58,
    clustering: 0.8,
    clearcoat: 0.9,
    glow: 1.15,
  },
];

export const STOREFRONT_STYLE: FacadeStyle = {
  kind: "storefront",
  seed: 83,
  wall: "#3e3b38",
  trim: "#5a554e",
  frame: "#1c1b1a",
  glass: "#3a4250",
  bay: 1.25,
  floor: 1.5,
  occupancy: 0.72,
  cool: 0.2,
  clustering: 0.2,
  clearcoat: 0.5,
  glow: 1,
};

export function mulberry32(seed: number): () => number {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

function clampByte(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

/** Tileable fractal noise in 0..1. */
export function tileNoise(size: number, seed: number, basePeriod = 4, octaves = 4): Float32Array {
  const out = new Float32Array(size * size);
  const random = mulberry32(seed);
  let amp = 0.5;
  let total = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o += 1) {
    const lattice = new Float32Array(period * period);
    for (let i = 0; i < lattice.length; i += 1) lattice[i] = random();
    for (let y = 0; y < size; y += 1) {
      const fy = (y / size) * period;
      const y0 = Math.floor(fy);
      const ty = fy - y0;
      const sy = ty * ty * (3 - 2 * ty);
      const r0 = (y0 % period) * period;
      const r1 = ((y0 + 1) % period) * period;
      for (let x = 0; x < size; x += 1) {
        const fx = (x / size) * period;
        const x0 = Math.floor(fx);
        const tx = fx - x0;
        const sx = tx * tx * (3 - 2 * tx);
        const c0 = x0 % period;
        const c1 = (x0 + 1) % period;
        const top = lattice[r0 + c0] + (lattice[r0 + c1] - lattice[r0 + c0]) * sx;
        const bottom = lattice[r1 + c0] + (lattice[r1 + c1] - lattice[r1 + c0]) * sx;
        out[y * size + x] += (top + (bottom - top) * sy) * amp;
      }
    }
    total += amp;
    amp *= 0.5;
    period *= 2;
  }
  for (let i = 0; i < out.length; i += 1) out[i] /= total;
  return out;
}

const WALL = 0;
const TRIM = 1;
const FRAME = 2;
const GLASS = 3;

type Cell = {
  w: number;
  h: number;
  part: Uint8Array;
  depth: Float32Array;
  shade: Float32Array;
  // Glass bounds in pixels.
  x0: number;
  x1: number;
  y0: number;
  y1: number;
};

type Layout = {
  // Opening as fractions of the cell: left, right, bottom, top.
  open: [number, number, number, number];
  mullions: number;
  transom: number | null;
  sill: boolean;
  lintel: boolean;
  band: number;
  piers: number;
  recess: number;
};

const LAYOUTS: Record<FacadeKind, Layout> = {
  stone: { open: [0.17, 0.83, 0.2, 0.84], mullions: 1, transom: 0.55, sill: true, lintel: true, band: 0, piers: 0, recess: 1 },
  brick: { open: [0.2, 0.8, 0.22, 0.84], mullions: 0, transom: 0.5, sill: true, lintel: true, band: 0, piers: 0, recess: 1 },
  deco: { open: [0.16, 0.84, 0.24, 0.92], mullions: 1, transom: 0.7, sill: false, lintel: false, band: 0, piers: 0.12, recess: 1.0 },
  ribbon: { open: [0.03, 0.97, 0.36, 0.88], mullions: 2, transom: null, sill: false, lintel: false, band: 0.32, piers: 0, recess: 0.7 },
  glass: { open: [0, 1, 0.26, 1], mullions: 1, transom: null, sill: false, lintel: false, band: 0.26, piers: 0, recess: 0.25 },
  storefront: { open: [0.1, 0.9, 0.08, 0.7], mullions: 2, transom: 0.78, sill: false, lintel: false, band: 0, piers: 0, recess: 1.3 },
};

function buildCell(kind: FacadeKind, w: number, h: number): Cell {
  const layout = LAYOUTS[kind];
  const part = new Uint8Array(w * h);
  const depth = new Float32Array(w * h).fill(1);
  const shade = new Float32Array(w * h).fill(1);
  const line = Math.max(1, Math.round(w / 32));
  const x0 = Math.round(layout.open[0] * w);
  const x1 = Math.round(layout.open[1] * w);
  const y0 = Math.round(layout.open[2] * h);
  const y1 = Math.round(layout.open[3] * h);

  const fill = (ax: number, ay: number, bx: number, by: number, p: number, d: number, s: number): void => {
    for (let y = Math.max(0, ay); y < Math.min(h, by); y += 1) {
      for (let x = Math.max(0, ax); x < Math.min(w, bx); x += 1) {
        const i = y * w + x;
        part[i] = p;
        depth[i] = d;
        shade[i] = s;
      }
    }
  };

  if (kind === "stone") {
    // Ashlar coursing.
    for (let y = 0; y < h; y += Math.max(4, h / 4)) fill(0, y, w, y + 1, WALL, 0.93, 0.92);
  }
  if (kind === "brick") {
    const course = 2;
    for (let y = 0, row = 0; y < h; y += course, row += 1) {
      fill(0, y, w, y + 1, WALL, 0.97, 0.93);
      for (let x = (row % 2) * 2; x < w; x += 4) fill(x, y + 1, x + 1, y + 2, WALL, 0.98, 0.95);
    }
  }
  if (layout.band > 0) {
    fill(0, 0, w, Math.round(layout.band * h), TRIM, 1.1, kind === "glass" ? 0.7 : 1);
    fill(0, Math.round(layout.band * h) - line, w, Math.round(layout.band * h), TRIM, 1.25, 1.15);
  }
  if (layout.piers > 0) {
    const pier = Math.round(layout.piers * w);
    fill(pier, 0, w - pier, h, TRIM, 0.7, 0.9);
    fill(0, 0, pier, h, WALL, 1.3, 1.04);
    fill(w - pier, 0, w, h, WALL, 1.3, 1.04);
  }
  if (kind === "storefront") {
    fill(0, Math.round(0.74 * h), w, Math.round(0.9 * h), FRAME, 1.15, 1.1);
    fill(0, Math.round(0.9 * h), w, h, TRIM, 1.6, 1.1);
  }
  if (layout.sill) {
    fill(x0 - line * 2, y0 - line * 2, x1 + line * 2, y0, TRIM, 1.5, 1.1);
    fill(x0 - line * 2, y0 - line * 3, x1 + line * 2, y0 - line * 2, WALL, 1, 0.7);
  }
  if (layout.lintel) fill(x0 - line, y1, x1 + line, y1 + line * 2, TRIM, 1.3, 1.05);

  const glassDepth = 1 - layout.recess;
  fill(x0, y0, x1, y1, FRAME, glassDepth + 0.3, 1);
  const gx0 = x0 + line;
  const gx1 = kind === "glass" ? x1 : x1 - line;
  const gy0 = y0 + line;
  const gy1 = y1 - line;
  fill(gx0, gy0, gx1, gy1, GLASS, glassDepth, 1);
  for (let m = 1; m <= layout.mullions; m += 1) {
    const mx = Math.round(gx0 + ((gx1 - gx0) * m) / (layout.mullions + 1));
    fill(mx, gy0, mx + line, gy1, FRAME, glassDepth + 0.3, 1);
  }
  if (layout.transom !== null) {
    const ty = Math.round(gy0 + (gy1 - gy0) * layout.transom);
    fill(gx0, ty, gx1, ty + line, FRAME, glassDepth + 0.3, 1);
  }
  return { w, h, part, depth, shade, x0: gx0, x1: gx1, y0: gy0, y1: gy1 };
}

const WARM_LIGHTS: Rgb[] = [
  [255, 176, 98],
  [255, 196, 128],
  [255, 212, 156],
  [255, 160, 84],
];
const COOL_LIGHTS: Rgb[] = [
  [186, 214, 236],
  [168, 198, 230],
  [214, 226, 238],
  [198, 220, 232],
];

function pickLight(random: () => number, cool: number): Rgb {
  const set = random() < cool ? COOL_LIGHTS : WARM_LIGHTS;
  const base = set[Math.floor(random() * set.length)];
  const jitter = (): number => 0.92 + random() * 0.14;
  return [base[0] * jitter(), base[1] * jitter(), base[2] * jitter()];
}

let sharedNoise: Float32Array | null = null;
const NOISE_SIZE = 128;

function pack(r: number, g: number, b: number): number {
  return ((255 << 24) | (clampByte(b) << 16) | (clampByte(g) << 8) | clampByte(r)) >>> 0;
}

export function makeFacadeBuffers(style: FacadeStyle, cols: number, rows: number, cellW: number, cellH: number): FacadeBuffers {
  const width = cols * cellW;
  const height = rows * cellH;
  const count = width * height;
  const albedo = new Uint32Array(count);
  const normal = new Uint32Array(count);
  const surface = new Uint32Array(count);
  const emissive = new Uint32Array(count).fill(0xff000000);
  sharedNoise ??= tileNoise(NOISE_SIZE, 7, 4, 4);
  const noise = sharedNoise;
  const random = mulberry32(style.seed);
  const cell = buildCell(style.kind, cellW, cellH);
  const wall = hexToRgb(style.wall);
  const trim = hexToRgb(style.trim);
  const frame = hexToRgb(style.frame);
  const glass = hexToRgb(style.glass);
  const isGlass = style.kind === "glass";
  const isShop = style.kind === "storefront";
  const wallRough = isGlass ? 0.35 : style.kind === "ribbon" ? 0.6 : 0.88;
  const gw = cell.x1 - cell.x0;
  const gh = cell.y1 - cell.y0;
  const strength = 0.9 * (cellW / 32);

  // The structure repeats in every cell, so build its template once.
  const cellCount = cellW * cellH;
  const tNormal = new Uint32Array(cellCount);
  const tSurface = new Uint32Array(cellCount);
  const tColor = new Float32Array(cellCount * 3);
  const glassPixels: number[] = [];
  const depthAt = (x: number, y: number): number => cell.depth[((y + cellH) % cellH) * cellW + ((x + cellW) % cellW)];
  for (let cy = 0; cy < cellH; cy += 1) {
    for (let cx = 0; cx < cellW; cx += 1) {
      const c = cy * cellW + cx;
      const part = cell.part[c];
      const nx = (depthAt(cx - 1, cy) - depthAt(cx + 1, cy)) * strength;
      const ny = (depthAt(cx, cy - 1) - depthAt(cx, cy + 1)) * strength;
      const inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      tNormal[c] = pack((nx * inv * 0.5 + 0.5) * 255, (ny * inv * 0.5 + 0.5) * 255, (inv * 0.5 + 0.5) * 255);
      if (part === GLASS) {
        glassPixels.push(c);
        continue;
      }
      const base = part === WALL ? wall : part === TRIM ? trim : frame;
      for (let k = 0; k < 3; k += 1) tColor[c * 3 + k] = base[k] * cell.shade[c];
      const rough = part === FRAME ? 0.45 : wallRough + (random() - 0.5) * 0.08;
      tSurface[c] = pack(isGlass && part !== FRAME ? 120 : 0, rough * 255, part === FRAME ? 90 : isGlass ? 140 : 0);
    }
  }
  const glassU = new Float32Array(cellCount);
  const glassV = new Float32Array(cellCount);
  const glassOffset = new Int32Array(cellCount);
  for (const c of glassPixels) {
    const cx = c % cellW;
    const cy = (c / cellW) | 0;
    glassU[c] = (cx - cell.x0 + 0.5) / gw;
    glassV[c] = (cy - cell.y0 + 0.5) / gh;
    glassOffset[c] = cy * width + cx;
  }
  const metal = isGlass ? 215 : 190;
  const noiseShift = style.seed * 13;

  for (let y = 0; y < height; y += 1) {
    const cRow = (y % cellH) * cellW;
    const noiseRow = (((y >> 1) + noiseShift) & (NOISE_SIZE - 1)) * NOISE_SIZE;
    normal.set(tNormal.subarray(cRow, cRow + cellW), y * width);
    surface.set(tSurface.subarray(cRow, cRow + cellW), y * width);
    for (let col = 1; col < cols; col += 1) {
      normal.copyWithin(y * width + col * cellW, y * width, y * width + cellW);
      surface.copyWithin(y * width + col * cellW, y * width, y * width + cellW);
    }
    for (let x = 0; x < width; x += 1) {
      const c = cRow + (x % cellW);
      const s = 0.78 + noise[noiseRow + (((x >> 1) + noiseShift) & (NOISE_SIZE - 1))] * 0.44;
      albedo[y * width + x] = pack(tColor[c * 3] * s, tColor[c * 3 + 1] * s, tColor[c * 3 + 2] * s);
    }
  }

  for (let row = 0; row < rows; row += 1) {
    // Each floor has its own occupancy so lights gather in believable groups.
    const floorBias = (random() - 0.5) * style.clustering * 0.8;
    const floorLight = pickLight(random, style.cool);
    const floorLevel = 0.65 + random() * 0.35;
    let runLeft = 0;
    let runOn = false;
    let runLight = floorLight;
    let runLevel = floorLevel;
    for (let col = 0; col < cols; col += 1) {
      if (runLeft <= 0) {
        runLeft = 1 + Math.floor(random() * (1 + style.clustering * 5));
        runOn = random() < style.occupancy + floorBias;
        runLight = random() < style.clustering ? floorLight : pickLight(random, style.cool);
        runLevel = random() < style.clustering ? floorLevel : 0.5 + random() * 0.5;
      }
      runLeft -= 1;
      const dim = !runOn && random() < 0.12;
      const level = runOn ? runLevel * (0.8 + random() * 0.3) : dim ? 0.1 + random() * 0.14 : 0;
      const light = dim ? pickLight(random, style.cool + 0.1) : runLight;
      const blind = isShop ? 0 : random() < 0.35 ? 0.15 + random() * 0.5 : 0;
      const curtain = !isShop && !isGlass && style.kind !== "ribbon" && random() < 0.35 ? 0.15 + random() * 0.2 : 0;
      const lampX = 0.25 + random() * 0.5;
      const blockX = random() * 0.7;
      const blockW = random() < 0.5 ? 0.2 + random() * 0.3 : 0;
      const blockH = 0.15 + random() * 0.25;
      const spread = isGlass ? 0.16 : 0.24;
      const tx = (random() - 0.5) * spread;
      const ty = (random() - 0.5) * spread;
      const paneNormal = pack((tx * 0.5 + 0.5) * 255, (ty * 0.5 + 0.5) * 255, 254);
      const paneTint = 0.85 + random() * 0.3;
      const paneSurface = pack(255, (0.06 + random() * 0.12) * 255, metal);
      const origin = row * cellH * width + col * cellW;

      for (let g = 0; g < glassPixels.length; g += 1) {
        const c = glassPixels[g];
        const p = origin + glassOffset[c];
        const u = glassU[c];
        const v = glassV[c];
        if (level > 0) {
          // Brighter toward the ceiling and around the lamp.
          const dx = (u - lampX) * 1.6;
          let interior = (0.68 + 0.42 * v) * (1.08 - dx * dx * 0.35) * level;
          if (isGlass) interior *= v > 0.8 && v < 0.9 ? 1.3 : 0.85;
          if (v > 1 - blind) interior *= ((c / cellW) & 1) === 0 ? 0.5 : 0.62;
          if (u < curtain || u > 1 - curtain) interior *= 0.4;
          if (v < blockH && u > blockX && u < blockX + blockW) interior *= 0.3;
          // Shadow cast by the reveal at the top of the opening.
          if (v > 0.92) interior *= 0.75;
          emissive[p] = pack(light[0] * interior, light[1] * interior, light[2] * interior);
        }
        const tint = paneTint * (0.8 + 0.35 * v);
        albedo[p] = pack(glass[0] * tint, glass[1] * tint, glass[2] * tint);
        surface[p] = paneSurface;
        normal[p] = paneNormal;
      }

      if (isShop && runOn && random() < 0.5) {
        const sign = pickLight(random, 0.4);
        for (let cy = Math.ceil(cellH * 0.78); cy < cellH * 0.86; cy += 1) {
          for (let cx = Math.ceil(cellW * 0.25); cx < cellW * 0.75; cx += 1) {
            const letter = (cx >> 1) % 3 !== 0 ? 0.7 : 0.1;
            emissive[origin + cy * width + cx] = pack(sign[0] * letter, sign[1] * letter, sign[2] * letter);
          }
        }
      }
    }
  }

  const bytes = (a: Uint32Array): Uint8Array => new Uint8Array(a.buffer);
  return {
    width,
    height,
    cols,
    rows,
    albedo: bytes(albedo),
    normal: bytes(normal),
    surface: bytes(surface),
    emissive: bytes(emissive),
  };
}
