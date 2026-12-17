"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { MENU, SIGNATURE_DISH_ID } from "@/data/menu";
import { formatPortion, formatPrice } from "@/i18n/dictionaries";
import { useLocale } from "@/providers/LocaleProvider";
import { HOTSPOTS, type HotspotId } from "@/types/bistro";

type Point = [number, number, number];
type Detail = HotspotId<"pear">;
type Vertex = [number, number, number, number, number, number, number];
type View = { yaw: number; pitch: number; zoom: number; light: number };
type Model = { vertices: Float32Array; triangles: Uint32Array };

const { sin, cos, sqrt, exp, abs, max, min, floor, PI } = Math;
const tau = PI * 2;
const stride = 10;
const home: View = { yaw: 0, pitch: 0.78, zoom: 1, light: -0.52 };
const anchors: Record<Detail, Point> = {
  glaze: [-0.48, 1.03, -0.54],
  cream: [1.1, 0.79, 0.52],
  praline: [0.17, 0.16, 1.57],
};
const clamp = (n: number, a: number, b: number) => max(a, min(b, n));
const bell = (n: number) => exp(-n * n);
const mix = (a: number, b: number, f: number) => a + (b - a) * f;

// All material variation is object-space so the glaze, grain and crumbs turn together.
function hash(x: number, z: number) {
  let k = Math.imul(x, 374761393) + Math.imul(z, 668265263);
  k = Math.imul(k ^ (k >>> 13), 1274126177);
  return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, z: number) {
  const i = floor(x), j = floor(z);
  const u = x - i, v = z - j;
  const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return mix(mix(hash(i, j), hash(i + 1, j), s),
    mix(hash(i, j + 1), hash(i + 1, j + 1), s), t);
}

// Interleaved position, normal, sRGB albedo and specular strength, plus indexed triangles.
export function buildPearModel(): Model {
  const vertices: number[] = [], triangles: number[] = [];
  let seed = 827;
  const random = () => hash(seed++, 53);

  function surface(columns: number, rows: number, point: (u: number, v: number) => Vertex, wrap = false) {
    const first = vertices.length / stride, row = columns + 1;
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const [x, y, z, r, g, b, gloss] = point(i / columns, j / rows);
        vertices.push(x, y, z, 0, 0, 0, r, g, b, gloss);
        const k = first + j * row + i;
        if (i && j) triangles.push(k - row - 1, k - row, k, k - row - 1, k, k - 1);
      }
    }

    // Centred differences retain the ridges of the cut face and the turned porcelain.
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= columns; i++) {
        const k = (first + j * row + i) * stride;
        const left = i ? k - stride : wrap ? k + (columns - 1) * stride : k;
        const right = i < columns ? k + stride : wrap ? k - (columns - 1) * stride : k;
        const low = j ? k - row * stride : k;
        const high = j < rows ? k + row * stride : k;
        const ax = vertices[right]! - vertices[left]!;
        const ay = vertices[right + 1]! - vertices[left + 1]!;
        const az = vertices[right + 2]! - vertices[left + 2]!;
        const bx = vertices[high]! - vertices[low]!;
        const by = vertices[high + 1]! - vertices[low + 1]!;
        const bz = vertices[high + 2]! - vertices[low + 2]!;
        const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
        const length = sqrt(nx * nx + ny * ny + nz * nz) || 1;
        vertices[k + 3] = nx / length;
        vertices[k + 4] = ny / length;
        vertices[k + 5] = nz / length;
      }
    }
  }

  function shadow(x: number, z: number) {
    const s = 0.68 * (x + 0.28) - 0.733 * (z + 0.03);
    const d = 0.733 * (x + 0.28) + 0.68 * (z + 0.03);
    const fruit = bell((s + 0.45) / 1.11) * bell(d / 0.85);
    const along = 0.64 * (x - 1.1) - 0.77 * (z - 0.56);
    const across = 0.77 * (x - 1.1) + 0.64 * (z - 0.56);
    const cream = bell(along / 0.79) * bell(across / 0.45);
    const contact = bell(along / 0.54) * bell(across / 0.25);
    const nuts = bell((x - 0.27) / 0.87) * bell((z - 1.58 + 0.16 * x) / 0.23);
    return max(0.12, 1 - 0.89 * fruit - 0.79 * cream - 0.34 * contact - 0.41 * nuts);
  }

  const rise = (r: number) => 0.33 * (max(0, r - 1.97) / 1.04) ** 2;
  // Foot, belly and a slightly uneven rolled rim with a toasted edge.
  surface(176, 20, (u, v) => {
    const a = tau * u, r = 1.58 + 1.43 * v ** 0.55;
    const y = -0.39 + 0.71 * v ** 1.1;
    const c = (0.26 + 0.55 * v) * (0.94 + 0.06 * sin(125 * r));
    return [cos(a) * r, y, sin(a) * r, 155 * c, 134 * c, 108 * c, 0.17];
  }, true);
  surface(264, 105, (u, v) => {
    const a = tau * u, r = 3.01 * (1 - (1 - v) ** 1.32);
    const x = r * cos(a), z = r * sin(a);
    const grain = noise(x * 16, z * 16), fleck = hash(floor(x * 50), floor(z * 50));
    const rim = bell((r - 2.995) / 0.022) + 0.48 * bell((r - 2.887) / 0.009);
    const c = shadow(x, z) * (0.87 + 0.08 * grain + 0.07 * fleck
      + 0.019 * sin(90 * r + grain) - (fleck < 0.027 ? 0.21 : 0));
    const y = rise(r) + 0.002 * sin(89 * r) + 0.004 * grain + 0.009 * sin(5 * a) * v ** 5;
    return [x, y, z, c * (205 - 82 * rim), c * (188 - 112 * rim), c * (159 - 122 * rim), 0.12 + 0.2 * rim];
  }, true);

  // A thin pool of reduced honey with a raised meniscus.
  surface(186, 38, (u, v) => {
    const a = tau * u, r = v * (1.66 + 0.17 * sin(3 * a) + 0.06 * sin(7 * a + 1) + 0.013 * sin(23 * a));
    const x = -0.07 + r * cos(a), z = r * sin(a) * 0.86;
    const c = shadow(x, z) * (0.86 + 0.15 * sin(3 * a) + 0.25 * v);
    return [x, 0.019 + 0.011 * bell((v - 0.974) / 0.026), z, 149 * c, 58 * c, 9 * c, 0.88];
  }, true);

  function fruit(t: number, w: number, cut: boolean): Vertex {
    const s = 3.23 * (t - 0.5);
    const radius = sqrt(4 * t * (1 - t)) * (0.47 + 0.74 * bell((t - 0.245) / 0.305) + 0.1 * bell((t - 0.86) / 0.14));
    const d = w * radius * (1 + 0.016 * sin(10 * s + w)) + 0.055 * sin(s * 2.5);
    const x = -0.4 + 0.68 * s + 0.733 * d, z = -0.19 - 0.733 * s + 0.68 * d;
    const pulp = noise(6 * s, 7 * d), pores = noise(s * 36, d * 40);
    const edge = max(abs(w), abs(2 * t - 1) ** 3);
    const top = 0.92 + 0.066 * s - 0.14 * d + 0.018 * sin(5 * s) - 0.074 * edge ** 9;
    const core = bell((s + 0.59) / 0.37) * bell(d / 0.235);
    const scorch = 0.58 * edge ** 5 + 0.3 * core + 0.12 * bell(d / 0.033);
    const score = bell(sin(8.9 * s + 2.2 * d + 0.32 * pulp) / 0.136) * (0.28 + 0.8 * pulp);
    const color = clamp(0.84 + 0.34 * (pulp - 0.5) + 0.28 * (pores - 0.5)
      - scorch - 0.22 * score - 0.11 * sin(3 * d + s), 0.04, 1);
    if (cut) {
      const y = top - 0.158 * core - 0.014 * score + (pores - 0.5) * 0.009 + 0.022 * pulp * (1 - edge);
      return [x, y, z, 94 + 159 * color, 26 + 146 * color ** 1.68, 5 + 57 * color ** 2, 0.53 + 0.22 * pores];
    }
    const bowl = sqrt(1 - w * w) * radius;
    const y = max(0.026, top - 0.86 * bowl);
    const c = (0.52 + 0.42 * pulp + 0.2 * pores) * (0.52 + 0.54 * y);
    return [x, y, z, 202 * c, 88 * c, 17 * c, 0.59];
  }
  surface(160, 104, (u, v) => fruit(u, sin((v - 0.5) * PI), true));
  surface(100, 60, (u, v) => fruit(u, sin((v - 0.5) * PI), false));

  // The woody stem follows a bent taper at the narrow end.
  surface(12, 32, (u, v) => {
    const a = tau * u, radius = 0.064 - v * 0.025;
    const c = 0.68 + 0.32 * sin(a * 4 + v);
    return [0.61 + 0.47 * v + radius * cos(a), 0.90 + 0.46 * v - 0.18 * sin(v * PI) + radius * sin(a),
      -1.29 - 0.53 * v + radius * cos(a), 91 * c, 47 * c, 16 * c, 0.18];
  }, true);

  function morsel(x: number, y: number, z: number, size: Point, color: Point, angle: number, rough: number, shine: number) {
    const steps = rough ? 6 : 16;
    surface(steps, steps / 2 + 1, (u, v) => {
      const a = u * tau, b = PI * (v - 0.5), factor = 1 + rough * (hash(floor((u % 1) * steps), floor(v * 8)) - 0.5);
      const dx = size[0] * cos(a) * cos(b) * factor, dz = size[2] * sin(a) * cos(b) * factor;
      const k = (0.78 + 0.25 * sin(b)) * factor;
      return [x + dx * cos(angle) + dz * sin(angle), y + size[1] * sin(b) * factor,
        z + dz * cos(angle) - dx * sin(angle), color[0] * k, color[1] * k, color[2] * k, shine];
    }, true);
  }
  for (const d of [-0.088, 0.088]) {
    morsel(-0.80 + 0.733 * d, 0.75 - 0.14 * d, 0.24 + 0.68 * d, [0.108, 0.054, 0.049], [89, 37, 10], 0.8 - d * 3, 0, 0.65);
  }

  // A single spoon-pulled quenelle with fine longitudinal folds.
  surface(88, 58, (u, v) => {
    const a = u * tau, s = v * 2 - 1;
    const radius = (1 - s * s) ** 0.71 * (1 - 0.16 * s);
    const flake = noise(12 * cos(a) + 4 * s, 12 * sin(a) + 16 * s) - 0.5;
    const ridge = 0.57 * sin(21 * a + 3.2 * s + sin(8 * a)) + 0.28 * sin(46 * a + s) + 1.27 * flake;
    const width = radius * (0.49 + 0.009 * ridge);
    const d = width * cos(a) + 0.076 * (s * s - 0.5);
    const y = 0.33 + 0.435 * radius * sin(a) + radius * 0.009 * ridge + 0.08 * s;
    const c = clamp(0.84 + 0.26 * y + 0.022 * ridge, 0, 1);
    return [1.045 + 0.57 * s + 0.71 * d, max(0.04, y), 0.46 - 0.69 * s + 0.7 * d,
      255 * c, 242 * c, 210 * c, 0.22];
  }, true);

  // Toasted buckwheat and broken hazelnut brittle in a loose crescent.
  for (let i = 0; i < 224; i++) {
    const a = 0.74 + random() * 1.64;
    const radius = 1.66 + (random() + random() - 1) * (i < 168 ? 0.36 : 0.85);
    const x = cos(a) * radius, z = sin(a) * radius;
    const size = 0.017 + random() ** 3 * (i < 168 ? 0.097 : 0.042);
    const color: Point = random() < 0.3 ? [240, 186, 108] : random() < 0.42 ? [115, 47, 10] : [191, 101, 35];
    morsel(x, rise(radius) + size * 0.53 + 0.019, z, [size * 1.29, size * 0.85, size], color, a + random() * 3, 0.65, 0.25);
  }
  for (let i = 0; i < 16; i++) {
    const a = random() * tau, r = 1.58 + 0.46 * random(), size = 0.025 + 0.087 * random() ** 2;
    morsel(cos(a) * r, 0.006 + rise(r), sin(a) * r, [size, size * 0.41, size], [186, 84, 16], 0, 0, 0.92);
  }

  return { vertices: new Float32Array(vertices), triangles: new Uint32Array(triangles) };
}

type Painter = {
  draw: (view: View, aspect: number) => void;
  dispose: () => void;
};

const vertexShader = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec4 material;
uniform vec4 rotation;
uniform vec2 scale;
out vec3 viewNormal;
out vec3 viewPoint;
out vec4 surface;
vec3 spin(vec3 p) {
  float z = rotation.x*p.z - rotation.y*p.x;
  return vec3(rotation.x*p.x + rotation.y*p.z, rotation.z*p.y - rotation.w*z,
              rotation.w*p.y + rotation.z*z);
}
void main() {
  viewPoint = spin(position);
  viewNormal = spin(normal);
  surface = material;
  gl_Position = vec4((viewPoint.xy - vec2(0.,.2))*scale, -.17*viewPoint.z, 1.);
}`;

const fragmentShader = `#version 300 es
precision highp float;
in vec3 viewNormal;
in vec3 viewPoint;
in vec4 surface;
uniform float key;
out vec4 color;
void main() {
  vec3 n = normalize(viewNormal);
  if(n.z < 0.) n = -n;
  vec3 l = normalize(vec3(key,.83,.42));
  float gloss = surface.w;
  float daylight = clamp(.97-.083*viewPoint.x+.062*viewPoint.y,.58,1.18);
  float diffuse = (.42+.64*max(0.,dot(n,l)))*daylight;
  float h = max(0.,dot(n,normalize(l + vec3(0.,0.,1.))));
  float shine = (185.*pow(h,78.) + 56.*pow(h,12.) + 60.*pow(1.-n.z,3.))*gloss;
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  vec3 rgb = surface.rgb * vec3(1.,.978,.944) * diffuse;
  rgb += vec3(1.,.93,.78)*shine + grain*7.;
  color = vec4(rgb/255.,1.);
}`;

function hardware(canvas: HTMLCanvasElement, model: Model): Painter | null {
  const gl = canvas.getContext("webgl2", { alpha: true, antialias: true, preserveDrawingBuffer: false });
  if (!gl) return null;
  const program = gl.createProgram(), points = gl.createBuffer(), elements = gl.createBuffer();
  function dispose() {
    gl?.deleteBuffer(points);
    gl?.deleteBuffer(elements);
    gl?.deleteProgram(program);
  }
  if (!program || !points || !elements) { dispose(); return null; }
  for (const [type, source] of [[gl.VERTEX_SHADER, vertexShader], [gl.FRAGMENT_SHADER, fragmentShader]] as const) {
    const shader = gl.createShader(type);
    if (!shader) { dispose(); return null; }
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) { dispose(); return null; }
  gl.useProgram(program);
  const rotation = gl.getUniformLocation(program, "rotation");
  const scale = gl.getUniformLocation(program, "scale");
  const key = gl.getUniformLocation(program, "key");
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bufferData(gl.ARRAY_BUFFER, model.vertices, gl.STATIC_DRAW);
  for (const i of [0, 1, 2]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, i === 2 ? 4 : 3, gl.FLOAT, false, stride * 4, i * 12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, elements);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, model.triangles, gl.STATIC_DRAW);
  gl.enable(gl.DEPTH_TEST);
  return {
    draw({ yaw, pitch, zoom, light }, aspect) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform4f(rotation, cos(yaw), sin(yaw), cos(pitch), sin(pitch));
      gl.uniform2f(scale, zoom / 3.3, zoom * aspect / 3.3);
      gl.uniform1f(key, light);
      gl.drawElements(gl.TRIANGLES, model.triangles.length, gl.UNSIGNED_INT, 0);
    },
    dispose,
  };
}

// A bounded CPU renderer keeps the real silhouette, depth and annotations when WebGL is disabled.
function software(canvas: HTMLCanvasElement, { vertices: v, triangles }: Model): Painter | null {
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const projected = new Float32Array((v.length / stride) * 6);
  let depth = new Float32Array(0);
  let frame: ImageData | undefined;

  return {
    draw({ yaw, pitch, zoom, light }, aspect) {
      const { width: w, height: h } = canvas, out = projected;
      if (!frame || frame.width !== w || frame.height !== h) {
        frame = ctx.createImageData(w, h);
        depth = new Float32Array(w * h);
      }
      const data = frame.data;
      data.fill(0);
      depth.fill(-Infinity);
      const cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
      const key = Math.hypot(light, 0.83, 0.42), half = Math.hypot(light, 0.83, 0.42 + key);
      const scale = zoom / 6.6;
      for (let i = 0, j = 0; i < v.length; i += stride, j += 6) {
        const x = cy * v[i]! + sy * v[i + 2]!, z = cy * v[i + 2]! - sy * v[i]!;
        const y = cp * v[i + 1]! - sp * z;
        out[j] = (0.5 + x * scale) * w;
        out[j + 1] = (0.5 - (y - 0.2) * scale * aspect) * h;
        out[j + 2] = sp * v[i + 1]! + cp * z;
        const rz = cy * v[i + 5]! - sy * v[i + 3]!;
        const nz = sp * v[i + 4]! + cp * rz;
        const nl = (cy * v[i + 3]! + sy * v[i + 5]!) * light + (cp * v[i + 4]! - sp * rz) * 0.83 + nz * 0.42;
        const dot = nz < 0 ? -nl : nl;
        const ndh = clamp((dot + abs(nz) * key) / half, 0, 1);
        const shine = v[i + 9]! * (185 * ndh ** 78 + 56 * ndh ** 12 + 60 * (1 - abs(nz)) ** 3);
        const k = (0.42 + 0.64 * max(0, dot / key)) * clamp(0.97 - 0.083 * x + 0.062 * y, 0.58, 1.18);
        out[j + 3] = v[i + 6]! * k + shine;
        out[j + 4] = v[i + 7]! * k * 0.978 + shine * 0.93;
        out[j + 5] = v[i + 8]! * k * 0.944 + shine * 0.78;
      }

      for (let i = 0; i < triangles.length; i += 3) {
        const a = triangles[i]! * 6, b = triangles[i + 1]! * 6, c = triangles[i + 2]! * 6;
        const x0 = out[a]!, y0 = out[a + 1]!, x1 = out[b]!, y1 = out[b + 1]!, x2 = out[c]!, y2 = out[c + 1]!;
        const dx = x1 - x0, dy = y1 - y0, ex = x2 - x0, ey = y2 - y0;
        const area = dx * ey - dy * ex;
        if (abs(area) < 1e-7) continue;
        const left = max(0, Math.ceil(min(x0, x1, x2))), right = min(w - 1, floor(max(x0, x1, x2)));
        const top = max(0, Math.ceil(min(y0, y1, y2))), bottom = min(h - 1, floor(max(y0, y1, y2)));
        for (let y = top; y <= bottom; y++) {
          for (let x = left; x <= right; x++) {
            const f = ((x - x0) * ey - (y - y0) * ex) / area;
            const g = ((y - y0) * dx - (x - x0) * dy) / area;
            const e = 1 - f - g;
            if (e < 0 || f < 0 || g < 0) continue;
            const id = y * w + x;
            const z = e * out[a + 2]! + f * out[b + 2]! + g * out[c + 2]!;
            if (z <= depth[id]!) continue;
            depth[id] = z;
            const grain = hash(x, y) * 7 - 3.5;
            for (let j = 3; j < 6; j++) {
              data[4 * id + j - 3] = e * out[a + j]! + f * out[b + j]! + g * out[c + j]! + grain;
            }
            data[4 * id + 3] = 255;
          }
        }
      }
      ctx.putImageData(frame, 0, 0);
    },
    dispose() { frame = undefined; depth = new Float32Array(0); },
  };
}

type Action = "rotateLeft" | "rotateRight" | "zoomIn" | "zoomOut" | "reset" | "up" | "down";
const keys: Readonly<Record<string, Action>> = {
  ArrowLeft: "rotateLeft", ArrowRight: "rotateRight", ArrowUp: "up", ArrowDown: "down",
  "+": "zoomIn", "=": "zoomIn", "-": "zoomOut", Home: "reset",
};

function mountScene(host: HTMLDivElement, markers: Partial<Record<Detail, HTMLButtonElement | null>>) {
  const model = buildPearModel();
  let canvas = document.createElement("canvas");
  let painter = hardware(canvas, model);
  let accelerated = Boolean(painter);
  if (!painter) {
    canvas = document.createElement("canvas");
    painter = software(canvas, model);
  }
  if (!painter) return null;
  canvas.dataset.renderer = accelerated ? "webgl2" : "canvas2d";
  host.replaceChildren(canvas);
  const view = { ...home }, target = { ...home };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0, last = 0, aspect = 1, width = 1;
  let drag: { id: number; x: number; y: number; yaw: number; pitch: number } | undefined;
  let baseYaw = home.yaw;

  function draw(time: number) {
    frame = 0;
    const weight = reduced.matches || !accelerated ? 1 : 1 - exp(-min(60, time - last) / (drag ? 36 : 94));
    last = time;
    let moving = false;
    for (const k of ["yaw", "pitch", "light", "zoom"] as const) {
      view[k] = mix(view[k], target[k], weight);
      if (abs(view[k] - target[k]) < 0.0004) view[k] = target[k];
      else moving = true;
    }
    painter?.draw(view, aspect);
    const { yaw, pitch, zoom } = view;
    const placed: [number, number][] = [];
    for (const id of HOTSPOTS.pear) {
      const button = markers[id];
      if (!button) continue;
      const [x, y, z] = anchors[id];
      const rx = x * cos(yaw) + z * sin(yaw);
      const ry = y * cos(pitch) - (z * cos(yaw) - x * sin(yaw)) * sin(pitch);
      let left = width * (0.5 + rx * zoom / 6.6);
      let top = width * (0.5 / aspect - (ry - 0.2) * zoom / 6.6);
      // Keep touch targets apart even when two details line up at a shallow angle.
      for (const [px, py] of placed) {
        const distance = Math.hypot(left - px, top - py);
        if (distance < 44) {
          const angle = Math.atan2(top - py, left - px);
          left = px + 44 * cos(angle);
          top = py + 44 * sin(angle);
        }
      }
      placed.push([left, top]);
      button.style.transform = `translate3d(${left - 22}px,${top - 22}px,0)`;
    }
    if (moving) schedule();
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function resize() {
    const rect = host.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    width = rect.width;
    aspect = rect.width / rect.height;
    const pixels = min(accelerated ? 1680 : 930, Math.round(width * min(2, window.devicePixelRatio || 1)));
    const height = Math.round(pixels / aspect);
    if (pixels !== canvas.width || height !== canvas.height) {
      canvas.width = pixels;
      canvas.height = height;
    }
    schedule();
  }

  function command(action: Action) {
    switch (action) {
      case "reset": Object.assign(target, home); baseYaw = home.yaw; break;
      case "rotateLeft": case "rotateRight":
        baseYaw += (action === "rotateRight" ? 1 : -1) * PI / 8;
        target.yaw = baseYaw;
        break;
      case "up": case "down":
        target.pitch = clamp(target.pitch + (action === "up" ? 0.09 : -0.09), 0.46, 0.92);
        break;
      case "zoomIn": case "zoomOut":
        target.zoom = clamp(target.zoom + (action === "zoomIn" ? 0.14 : -0.14), 0.86, 1.56);
        break;
    }
    schedule();
  }

  function start(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    host.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw: view.yaw, pitch: view.pitch };
    host.dataset.dragging = "true";
  }
  function move(event: PointerEvent) {
    if (!event.isPrimary) return;
    if (drag && event.pointerId === drag.id) {
      baseYaw = drag.yaw + tau * (event.clientX - drag.x) / width;
      target.yaw = baseYaw;
      target.pitch = clamp(drag.pitch - 1.8 * (event.clientY - drag.y) / width, 0.46, 0.92);
    } else if (accelerated && !reduced.matches && event.pointerType === "mouse") {
      const x = (event.clientX - host.getBoundingClientRect().left) / width - 0.5;
      target.yaw = baseYaw + 0.28 * x;
      target.light = home.light + 0.95 * x;
    } else return;
    schedule();
  }
  function release(event: PointerEvent) {
    if (drag?.id !== event.pointerId) return;
    drag = undefined;
    delete host.dataset.dragging;
    exit();
  }
  function exit(event?: PointerEvent) {
    if (drag || (event?.relatedTarget instanceof Element && event.relatedTarget.closest(".pear-pin"))) return;
    target.yaw = baseYaw;
    target.light = home.light;
    schedule();
  }
  function lost() {
    const replacement = document.createElement("canvas");
    const cpu = software(replacement, model);
    if (!cpu) return;
    canvas.removeEventListener("webglcontextlost", lost);
    painter?.dispose();
    painter = cpu;
    accelerated = false;
    canvas = replacement;
    canvas.dataset.renderer = "canvas2d";
    host.replaceChildren(canvas);
    resize();
  }

  canvas.addEventListener("webglcontextlost", lost);
  host.addEventListener("pointerdown", start);
  host.addEventListener("pointermove", move);
  host.addEventListener("lostpointercapture", release);
  host.addEventListener("pointerleave", exit);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  return {
    command,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      host.removeEventListener("pointerdown", start);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("lostpointercapture", release);
      host.removeEventListener("pointerleave", exit);
      canvas.removeEventListener("webglcontextlost", lost);
      painter?.dispose();
      canvas.remove();
    },
  };
}

const styles = `
  .pear-view { position: relative; margin: 0; min-width: 0; }
  .pear-view .dish-stage { aspect-ratio: 1.22; }
  .pear-view .dish-stage::after {
    content: ""; position: absolute; inset: 10% 5% 1% 8%; border-radius: 50%;
    background: #0503029c; filter: blur(1.6rem); z-index: -1; pointer-events: none;
  }
  .pear-model, .pear-model canvas {
    display: block; width: 100%; height: 100%; position: absolute; inset: 0;
  }
  .pear-model { touch-action: pan-y pinch-zoom; cursor: grab; border-radius: 1.25rem; }
  .pear-model[data-dragging] { cursor: grabbing; }
  .pear-model canvas { pointer-events: none; }
  .pear-pin {
    display: grid; place-items: center; position: absolute; top: 0; left: 0;
    width: 44px; height: 44px; line-height: 1; border-radius: 50%;
  }
  .pear-pin:not([style]) { visibility: hidden; }
  .pear-pin span {
    display: grid; place-items: center; border-radius: 50%; width: 25px; height: 25px;
    background: #23180dbd; border: 1px solid #fff2d9e6; color: #fff7e9;
    box-shadow: 0 0 0 5px #fff2dc30, 0 2px 10px #180c044d;
  }
  .pear-pin:is(:hover, :focus-visible, [aria-expanded=true]) span {
    background: var(--color-cream); color: var(--color-espresso);
    transform: scale(1.18);
  }
  .pear-pin[aria-expanded=true] span { transform: rotate(45deg); }
  .pear-caption {
    margin: 0 auto; width: 88%; padding-block-start: 1rem; border-top: 1px solid var(--color-line);
    display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.75rem;
  }
  .pear-caption > div:first-child { flex: 1; min-width: 0; }
  .pear-caption small { font-size: .8rem; color: var(--color-oat); }
  .pear-caption strong {
    display: block; font: 500 clamp(1.45rem, 2.2vw, 2rem)/1.15 var(--font-display);
    letter-spacing: -.02em; margin-top: .15rem;
  }
  .pear-caption .measure { white-space: nowrap; }
  .pear-caption .pear-price { color: var(--color-honey); }
  .pear-tools { display: flex; gap: 4px; align-items: center; }
  .pear-tools .icon-button { min-height: 2.75rem; width: 2.75rem; padding: 0; }
  .pear-tools .pear-reset { position: relative; width: 3.5rem; border-color: transparent; }
  .pear-reset span { font-size: .8rem; transform: translateY(-.25rem); }
  .pear-reset svg { position: absolute; bottom: .25rem; }
  .pear-note {
    position: absolute; z-index: 2; bottom: 0; left: 4%; width: calc(90% - 10rem);
    box-shadow: 0 1rem 2.5rem #0006; padding: 1rem 3.25rem 1rem 1.25rem;
    font-size: .9375rem; color: var(--color-oat); line-height: 1.5;
  }
  .pear-note strong { display: block; color: var(--color-cream); font-size: 1rem; margin-bottom: .2rem; }
  .pear-note button { position: absolute; top: .25rem; right: .25rem; width: 44px; height: 44px; display: grid; place-items: center; }
  .pear-note button svg { transform: rotate(45deg); }
  .pear-unavailable { padding: 1.5rem; }
  .pear-unavailable > * + * { margin-block-start: 1rem; }
  @media (prefers-reduced-motion: no-preference) {
    .pear-pin span { transition: transform .25s var(--ease-settle), background-color .18s; }
    .pear-note { animation: tlevo-enter .32s var(--ease-settle); }
    .pear-model { animation: tlevo-enter .65s var(--ease-settle); }
  }
  @media (max-width: 70rem) {
    .pear-note { position: relative; left: auto; width: 100%; margin-bottom: .75rem; }
  }
  @media (max-width: 40rem) {
    .pear-caption { width: 100%; padding-top: .75rem; }
    .pear-caption small { font-size: .75rem; }
    .pear-caption small > span:first-child { display: none; }
    .pear-tools { gap: 0; }
    .pear-tools .pear-reset { width: 3rem; }
    .pear-caption strong { font-size: clamp(1.08rem, 5vw, 1.45rem); overflow-wrap: normal; }
  }
`;

function Mark({ minus = false }: { minus?: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor"
      strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d={minus ? "M3 8h10" : "M3 8h10M8 3v10"} />
    </svg>
  );
}

export default function PearScene() {
  const { locale, t } = useLocale();
  const dish = MENU[SIGNATURE_DISH_ID], copy = t.dishes[dish.id];
  const host = useRef<HTMLDivElement>(null);
  const markers = useRef<Partial<Record<Detail, HTMLButtonElement | null>>>({});
  const scene = useRef<ReturnType<typeof mountScene>>(null);
  const [failed, setFailed] = useState(false);
  const [active, setActive] = useState<Detail | null>(null);
  const hint = useId(), note = useId();

  useEffect(() => {
    if (failed || !host.current) return;
    const mounted = mountScene(host.current, markers.current);
    scene.current = mounted;
    if (!mounted) setFailed(true);
    return () => { mounted?.dispose(); scene.current = null; };
  }, [failed]);

  function close() {
    if (active) markers.current[active]?.focus({ preventScroll: true });
    setActive(null);
  }

  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key === "Escape" && active) { event.preventDefault(); close(); return; }
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    scene.current?.command(action);
  }

  return (
    <figure className="pear-view" aria-label={t.viewer.label} onKeyDown={handleKey}>
      <style href="tlevo-pear" precedence="components">{styles}</style>
      {failed ? (
        <div className="pear-unavailable surface">
          <p>{copy.description}</p>
          {HOTSPOTS.pear.map((id) => (
            <details key={id}>
              <summary>{copy.hotspots[id].title}</summary>
              <p>{copy.hotspots[id].description}</p>
            </details>
          ))}
          <button type="button" className="button button--quiet" onClick={() => setFailed(false)}>
            {t.viewer.retry}
          </button>
        </div>
      ) : (
        <div className="dish-stage">
          <p id={hint} hidden>{t.viewer.drag} {t.viewer.keyboard}</p>
          <div ref={host} className="pear-model" role="img" tabIndex={0} aria-label={copy.alt}
            aria-describedby={hint} onDoubleClick={() => scene.current?.command("reset")} />
          {HOTSPOTS.pear.map((id) => (
            <button key={id} type="button" className="pear-pin" aria-label={copy.hotspots[id].title}
              title={copy.hotspots[id].title} ref={(el) => { markers.current[id] = el; }}
              aria-expanded={active === id} aria-controls={active === id ? note : undefined}
              onClick={() => setActive(active === id ? null : id)}>
              <span><Mark /></span>
            </button>
          ))}
        </div>
      )}
      {active && (
        <div id={note} key={active} className="pear-note glass">
          <div role="status">
            <strong>{copy.hotspots[active].title}</strong>
            <p>{copy.hotspots[active].description}</p>
          </div>
          <button type="button" aria-label={t.viewer.closeDetail} onClick={close}><Mark /></button>
        </div>
      )}
      <figcaption className="pear-caption">
        <div>
          <small>
            <span>{t.hero.signature} · </span>
            <span className="measure">{formatPortion(locale, dish.portion)}</span>
            {" · "}<span className="measure pear-price">{formatPrice(locale, dish.priceKopiyky)}</span>
          </small>
          <strong>{copy.name}</strong>
        </div>
        {!failed && (
          <div className="pear-tools" role="group" aria-label={t.viewer.label}>
            {(["zoomOut", "reset", "zoomIn"] as const).map((action) => (
              <button key={action} type="button" aria-label={t.viewer[action]} title={t.viewer[action]}
                className={action === "reset" ? "icon-button pear-reset" : "icon-button"}
                onClick={() => scene.current?.command(action)}>
                {action === "reset" ? (
                  <>
                    <span className="measure">360°</span>
                    <svg width="37" height="16" viewBox="0 0 37 16" fill="none" stroke="currentColor" aria-hidden="true">
                      <path d="M33 2C45 14 -7 14 4 2M28 6l5-4 3 5" />
                    </svg>
                  </>
                ) : <Mark minus={action === "zoomOut"} />}
              </button>
            ))}
          </div>
        )}
      </figcaption>
    </figure>
  );
}
