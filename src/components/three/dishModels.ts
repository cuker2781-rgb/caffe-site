import type { DishId, HotspotId } from "@/types/bistro";

export type ModelId = Exclude<DishId, "pear">;
export type Point = readonly [number, number, number];
type Sample = readonly [number, number, number, number, number, number, number];
type Surface = (u: number, v: number) => Sample;

export interface DishMesh {
  // XYZ, normal, sRGB in byte units and reflectivity, shared with the hero mesh.
  vertices: Float32Array;
  triangles: Uint32Array;
}

interface Framing<D extends DishId> {
  center: number;
  pitch: number;
  halfWidth: number;
  anchors: Record<HotspotId<D>, Point>;
}

export const framing = {
  cortado: {
    center: 0.89, pitch: 0.52, halfWidth: 3.12,
    anchors: { espresso: [-0.7, 1.49, 1.02], foam: [0.51, 2.41, -0.19], honey: [0.49, 0.56, 1.01] },
  },
  oysterMushrooms: {
    center: 0.31, pitch: 0.81, halfWidth: 3.31,
    anchors: { edges: [-0.65, 1.11, -0.64], polenta: [1.01, 0.25, 1.02], jus: [-1.25, 0.05, 1.18] },
  },
  pear: {
    center: 0.28, pitch: 0.78, halfWidth: 3.31,
    anchors: { glaze: [-0.48, 1.03, -0.54], cream: [1.1, 0.79, 0.52], praline: [0.17, 0.16, 1.57] },
  },
} as const satisfies { [D in DishId]: Framing<D> };

const { PI, sin, cos, abs, exp, sqrt, min, max, floor } = Math;
const tau = 2 * PI;
const stride = 10;
const bell = (x: number) => exp(-x * x);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ramp = (a: number, b: number, n: number) => min(1, max(0, (n - a) / (b - a)));

function hash(i: number, j: number) {
  let k = Math.imul(i, 374761393) + Math.imul(j, 668265263);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

function grain(x: number, y: number) {
  const i = floor(x), j = floor(y), u = x - i, v = y - j;
  return mix(mix(hash(i, j), hash(i + 1, j), u), mix(hash(i, j + 1), hash(i + 1, j + 1), u), v);
}

class Geometry {
  private readonly data: number[] = [];
  private readonly faces: number[] = [];

  patch(columns: number, rows: number, sample: Surface, wrap = false) {
    const base = this.data.length / stride;
    const row = columns + 1, data = this.data;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [x, y, z, r, g, b, shine] = sample(wrap && i === columns ? 0 : i / columns, j / rows);
        data.push(x, y, z, 0, 0, 0, r, g, b, shine);
        const k = base + j * row + i;
        if (i && j) this.faces.push(k - row - 1, k - row, k, k - row - 1, k, k - 1);
      }
    }

    // Central differences across the seam prevent a bright vertical line on the glass.
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const k = (base + j * row + i) * stride;
        const l = i ? k - stride : wrap ? k + (columns - 1) * stride : k;
        const r = i < columns ? k + stride : wrap ? k - (columns - 1) * stride : k;
        const lo = j ? k - row * stride : k, hi = j < rows ? k + row * stride : k;
        const ux = data[r]! - data[l]!, uy = data[r + 1]! - data[l + 1]!, uz = data[r + 2]! - data[l + 2]!;
        const vx = data[hi]! - data[lo]!, vy = data[hi + 1]! - data[lo + 1]!, vz = data[hi + 2]! - data[lo + 2]!;
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const len = sqrt(nx * nx + ny * ny + nz * nz);
        data[k + 3] = len ? nx / len : 0;
        data[k + 4] = len ? ny / len : 1;
        data[k + 5] = len ? nz / len : 0;
      }
    }
  }

  bead(center: Point, radii: Point, rgb: Point, gloss: number) {
    this.patch(9, 6, (u, v) => {
      const a = tau * u, b = PI * (v - 0.5), c = 0.82 + 0.18 * sin(b);
      return [center[0] + radii[0] * cos(b) * cos(a), center[1] + radii[1] * sin(b),
        center[2] + radii[2] * cos(b) * sin(a), rgb[0] * c, rgb[1] * c, rgb[2] * c, gloss];
    }, true);
  }

  finish(): DishMesh {
    return { vertices: new Float32Array(this.data), triangles: new Uint32Array(this.faces) };
  }
}

function ceramic(mesh: Geometry, saucer: boolean) {
  const radius = saucer ? 2.79 : 3;
  const rim = saucer ? 0.28 : 0.4;
  mesh.patch(176, 15, (u, v) => {
    const a = tau * u, r = radius * (0.53 + 0.47 * sqrt(v));
    const k = 0.23 + 0.53 * v;
    return [r * cos(a), mix(-0.32, rim, v ** 1.16), r * sin(a), 88 * k, 71 * k, 58 * k, 0.15];
  }, true);
  mesh.patch(244, 92, (u, v) => {
    const a = tau * u, f = 1 - (1 - v) ** 1.3, r = f * radius;
    const x = r * cos(a), z = r * sin(a);
    const speckle = hash(floor(x * 29), floor(z * 29)), clay = grain(x * 13, z * 13);
    const burnish = bell((f - 0.992) / 0.008) + 0.47 * bell((f - 0.954) / 0.004);
    const shadow = saucer ? 0.22 + 0.78 * ramp(1.02, 1.58, r) : 0.98 - 0.68 * bell((r - 1.28) / 0.56);
    const k = shadow * (0.86 + 0.24 * clay + 0.14 * speckle + 0.052 * sin(96 * r) - (speckle < 0.04 ? 0.4 : 0));
    const y = rim * ramp(0.65, 1, f) ** 2 + 0.0026 * sin(92 * r) + 0.004 * clay
      + (saucer ? 0.036 * bell((f - 0.49) / 0.021) : 0);
    const base = saucer ? 66 : 94;
    return [x, y, z, base * k + 119 * burnish, (base - 11) * k + 81 * burnish,
      (base - 19) * k + 44 * burnish, 0.16 + 0.34 * burnish];
  }, true);
}

function cortado(mesh: Geometry) {
  ceramic(mesh, true);
  // The coffee, milk and honey sit behind 24 polished flutes. The bottom is solid glass.
  mesh.patch(288, 104, (u, v) => {
    const a = tau * u, y = 0.012 + v * 2.42;
    const rib = (0.5 + 0.5 * cos(24 * a)) ** 2;
    const relief = ramp(0, 0.1, v) * ramp(0.94, 0.81, v);
    const radius = 1.036 + 0.369 * v + 0.029 * relief * rib - 0.044 * bell(v / 0.024);
    const x = cos(a) * radius, z = sin(a) * radius;
    const n = grain(x * 9 + z * 14, y * 14);
    const milk = ramp(0.28, 2.26, y + 0.024 * sin(7 * a + y) + 0.056 * n);
    const crema = ramp(2.09, 2.17, y + 0.015 * sin(5 * a) + 0.029 * n);
    const band = bell((y - 0.38 - 0.035 * sin(4 * a)) / 0.086);
    const base = ramp(0.32, 0.21, y);
    const shine = 52 * bell((y - 0.088) / 0.026) + 27 * bell((y - 0.257) / 0.037);
    const c = (0.86 + 0.22 * rib * relief + 0.065 * n) * (0.68 + 0.32 * ramp(0, 0.15, y));
    const r = mix(mix(75 + 149 * milk + 111 * band, 248, crema), 127 + 37 * rib, base);
    const g = mix(mix(31 + 108 * milk + 54 * band, 216, crema), 92 + 31 * rib, base);
    const b = mix(mix(12 + 65 * milk + 4 * band, 168, crema), 61 + 29 * rib, base);
    return [x, y, z, r * c + shine, g * c + shine, b * c + shine, 1.12];
  }, true);

  mesh.patch(192, 14, (u, v) => {
    const a = u * tau, b = v * tau, r = 1.374 + 0.041 * cos(b);
    const c = 0.79 + 0.2 * sin(b);
    return [r * cos(a), 2.428 + 0.039 * sin(b), r * sin(a), 240 * c, 211 * c, 165 * c, 1.35];
  }, true);

  mesh.patch(200, 61, (u, v) => {
    const a = tau * u, x = 1.375 * v * cos(a), z = 1.375 * v * sin(a);
    const n = grain(x * 13, z * 13), dot = hash(floor(x * 58), floor(z * 58));
    const curl = sin(26 * v + 2 * a + n);
    const cream = min(1, 0.27 + 0.4 * (1 - v) + 0.17 * n + 0.093 * curl + 0.56 * bell((v - 0.951) / 0.023));
    const c = (0.95 + 0.076 * dot) * (dot < 0.08 && v > 0.81 ? 0.67 : 1);
    return [x, 2.408 + 0.018 * v ** 12 + n * 0.003, z,
      c * (172 + 84 * cream), c * (78 + 133 * cream), c * (21 + 143 * cream), 0.24];
  }, true);

  // Paired pours taper into a rosetta, followed by one fine draw through the centre.
  for (let leaf = 0; leaf < 9; leaf++) {
    const p = leaf / 8, length = 0.43 + 0.57 * sin(0.61 + p * 2.45);
    for (const side of [-1, 1]) {
      mesh.patch(32, 4, (u, v) => {
        const x = side * (length * u + 0.022);
        const z = 0.82 - p * 1.41 - (0.46 - 0.18 * p) * u ** 2.2 + (v - 0.5) * 0.145 * sin(PI * u) ** 0.46;
        const k = 0.88 + 0.11 * sin(PI * v);
        return [x, 2.418 + 0.002 * sin(PI * v), z, 255 * k, 241 * k, 206 * k, 0.21];
      });
    }
  }
  mesh.patch(6, 50, (u, v) => [0.038 * sin(v * 5) + (u - 0.5) * (0.11 - 0.103 * v),
    2.424, -0.86 + 1.96 * v, 252, 231, 192, 0.21]);
  mesh.bead([0, 2.412, -0.805], [0.237, 0.011, 0.205], [255, 244, 218], 0.16);
}

function mushrooms(mesh: Geometry) {
  ceramic(mesh, false);
  let seed = 190;
  const random = () => hash(seed++, 123);
  const shade = (x: number, z: number) => 1 - 0.78 * bell((x - 0.07) / 1.16) * bell((z - 0.08) / 0.96);

  // Jus collects around the polenta, with a raised, reflective meniscus.
  mesh.patch(176, 36, (u, v) => {
    const a = tau * u, r = v * (1.88 + 0.09 * sin(7 * a) + 0.12 * sin(3 * a - 1));
    const x = r * cos(a) - 0.12, z = 0.89 * r * sin(a) + 0.04;
    const c = (0.7 + 0.25 * v + 0.17 * sin(3 * a) + 0.15 * grain(x * 7, z * 7)) * shade(x, z);
    return [x, 0.027 + 0.012 * bell((v - 0.969) / 0.032), z, 95 * c, 39 * c, 9 * c, 0.84];
  }, true);
  mesh.patch(216, 79, (u, v) => {
    const a = tau * u, r = v * (1.62 + 0.082 * sin(4 * a + 1) + 0.053 * sin(7 * a));
    const x = 0.1 + r * cos(a), z = -0.02 + 0.89 * r * sin(a);
    const fleck = hash(floor(x * 52), floor(z * 52)), n = grain(8 * x, 8 * z);
    const swirl = sin(25 * v + a + 0.6 * sin(a * 3));
    const c = shade(x, z) * (0.91 + fleck * 0.086 + 0.06 * n + 0.039 * swirl);
    const h = 0.035 + (1 - v ** 3) ** 0.5 * (0.306 + 0.03 * n + 0.015 * fleck + 0.022 * swirl);
    return [x, h, z, 252 * c, 182 * c, 75 * c, 0.3];
  }, true);
  for (let i = 0; i < 28; i++) {
    const a = random() * tau, r = 1.78 + random() * 0.42, k = 0.018 + 0.072 * random() ** 3;
    mesh.bead([r * cos(a), 0.009 + 0.04 * ramp(1.95, 2.25, r), r * sin(a)],
      [k, k * 0.45, k], [120, 52, 11], 0.92);
  }

  // Each oyster cap grows out of a curved stem. Thin gills run from the heart to a seared lip.
  function fan(angle: number, height: number, length: number, width: number, lift: number, phase: number) {
    const ca = cos(angle), sa = sin(angle);
    function point(u: number, v: number, underside: boolean): Sample {
      const a = (u - 0.5) * 2;
      const ruffle = sin(12 * a + phase) + 0.45 * sin(25 * a + phase) + 0.2 * sin(43 * a + 1);
      const curl = sin(a * 3.3 + phase), fibrous = sin(86 * a + 1.5 * sin(a * 9) + phase + v * curl);
      const w = a * width * (0.072 + v ** 1.67) * (1 + 0.018 * ruffle);
      const l = 0.045 + length * v * (1 - 0.23 * a * a + 0.048 * curl + 0.033 * ruffle * v ** 4);
      const x = ca * l - sa * w, z = sa * l + ca * w;
      const n = grain(x * 17, z * 17), pores = grain(x * 47, z * 47);
      const thickness = (0.019 + 0.083 * (1 - v)) * (1 - a ** 6) * (1 - v ** 14);
      const ribs = (0.5 + 0.5 * fibrous) ** 3;
      const cap = height + lift * sin(1.94 * v) - 0.18 * v ** 8
        + v * v * (0.109 * curl + 0.049 * ruffle - 0.07 * a * a)
        + (pores - 0.5) * 0.011;
      const y = cap + (underside ? -thickness : thickness) + (underside ? -0.019 : 0.01) * ribs * sin(PI * v);
      const sear = ramp(0.81, 1, v + n * 0.079) + 0.33 * a ** 10;
      const toast = ramp(0.26, 0.88, v) * (0.42 + 0.62 * n + 0.13 * curl);
      const color = min(1, max(0.03, 0.94 - 0.49 * toast - 0.55 * sear
        + 0.26 * (pores - 0.5) - (underside ? 0.32 : 0.17) * ribs + 0.068 * sin(6 * a + 4 * v)));
      const occlusion = (0.54 + 0.46 * ramp(0.24, 0.98, y)) * (underside ? 0.82 : 1);
      return [x, y, z, (64 + 190 * color) * occlusion,
        (26 + 181 * color ** 1.34) * occlusion, (12 + 125 * color ** 1.62) * occlusion,
        0.27 + 0.21 * n];
    }
    mesh.patch(123, 34, (u, v) => point(u, v, false));
    mesh.patch(100, 13, (u, v) => point(u, v, true));
  }

  fan(-2.97, 0.35, 1.59, 0.75, 0.43, 1.2);
  fan(-1.82, 0.38, 1.5, 0.86, 0.61, 2.6);
  fan(-0.4, 0.33, 1.51, 0.8, 0.56, 4.2);
  fan(0.53, 0.37, 1.24, 0.6, 0.45, 3.1);
  fan(2.33, 0.37, 1.42, 0.69, 0.38, 0.5);
  fan(-2.21, 0.44, 1.26, 0.64, 0.79, 3);
  fan(-0.99, 0.45, 1.03, 0.67, 0.84, 1.5);
  fan(1.31, 0.39, 0.93, 0.56, 0.47, 4.4);

  function thyme(x: number, z: number, start: number, slope: number, angle: number) {
    const ca = cos(angle), sa = sin(angle);
    const stem = (t: number): Point => [x + ca * t, start + slope * t + 0.106 * sin(t * PI), z + sa * t];
    mesh.patch(7, 17, (u, v) => {
      const [cx, cy, cz] = stem(v);
      const d = 0.011 * cos(tau * u);
      return [cx - d * sa, cy + 0.011 * sin(tau * u), cz + d * ca, 132, 142, 57, 0.21];
    }, true);
    for (let i = 1; i <= 7; i++) {
      const [cx, cy, cz] = stem(i / 7.8);
      for (const sign of [1, -1]) {
        const dir = angle + sign * (0.93 + 0.3 * random());
        const length = 0.13 + 0.085 * random();
        mesh.patch(6, 10, (u, v) => {
          const w = (u - 0.5) * 0.114 * sin(PI * v) ** 0.72;
          const c = 0.84 + 0.17 * v + 0.29 * bell(w / 0.01);
          return [cx + length * v * cos(dir) - w * sin(dir), cy + 0.056 * v + 0.041 * sin(PI * v) - abs(w) * 0.4,
            cz + length * v * sin(dir) + w * cos(dir), 83 * c, 122 * c, 48 * c, 0.22];
        });
      }
    }
  }
  thyme(-0.43, -0.29, 1.16, -0.27, 0.29);
  thyme(0.57, 0.25, 0.95, 0.005, 2.64);

  for (let i = 0; i < 103; i++) {
    const a = random() * tau, r = 1.19 + 0.26 * random(), k = 0.009 + 0.019 * random();
    const x = 0.1 + r * cos(a), z = -0.02 + 0.89 * r * sin(a);
    const v = r / (1.62 + 0.082 * sin(4 * a + 1) + 0.053 * sin(7 * a));
    const h = 0.035 + sqrt(max(0, 1 - v ** 3)) * (0.329 + 0.022 * sin(25 * v + a + 0.6 * sin(a * 3)));
    mesh.bead([x, h, z], [k, k, k * 1.2], random() > 0.4 ? [67, 32, 9] : [249, 219, 154], 0.26);
  }
}

export function buildDishModel(id: ModelId): DishMesh {
  const mesh = new Geometry();
  if (id === "cortado") cortado(mesh);
  else mushrooms(mesh);
  return mesh.finish();
}
