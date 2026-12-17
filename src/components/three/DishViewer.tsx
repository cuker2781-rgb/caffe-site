"use client";

import dynamic from "next/dynamic";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { DishIllustration, Menu } from "@/components/menu/Menu";
import { useLocale } from "@/providers/LocaleProvider";
import { HOTSPOTS, type DishId } from "@/types/bistro";
import type { DishMesh, Point } from "./dishModels";

type Models = typeof import("./dishModels");
type Three = typeof import("three");
type Props = { id: DishId };
type Pose = { yaw: number; pitch: number; zoom: number; light: number };
type Action = "rotateLeft" | "rotateRight" | "zoomIn" | "zoomOut" | "reset" | "raise" | "lower";
type Painter = {
  render: (rotation: Float32Array, framing: Float32Array, width: number, height: number) => void;
  dispose: () => void;
};

const { cos, sin, max, min, PI } = Math;
const limit = (n: number, low: number, high: number) => min(high, max(low, n));
const meshCache = new Map<DishId, DishMesh>();

async function geometry(id: DishId, models: Models) {
  const ready = meshCache.get(id);
  if (ready) return ready;
  const mesh = id === "pear"
    ? (await import("@/components/three/PearScene")).buildPearModel()
    : models.buildDishModel(id);
  meshCache.set(id, mesh);
  return mesh;
}

// Both renderers use the same orthographic projection and object-space surface colours.
const vertex = `precision highp float;
in vec3 position;
in vec3 normal;
in vec4 finish;
uniform vec4 turn;
uniform vec4 lens;
out vec3 nEye;
out vec3 pEye;
out vec4 surface;
vec3 spin(vec3 v) {
  float d = turn.x * v.z - turn.y * v.x;
  return vec3(turn.x * v.x + turn.y * v.z, turn.z * v.y - turn.w * d,
    turn.w * v.y + turn.z * d);
}
void main() {
  pEye = spin(position - vec3(0.,lens.z,0.));
  nEye = spin(normal);
  surface = finish;
  gl_Position = vec4(pEye.x*lens.x, pEye.y*lens.x*lens.y, -pEye.z*.18, 1.);
}`;

const fragment = `precision highp float;
in vec3 nEye;
in vec3 pEye;
in vec4 surface;
uniform vec4 lens;
out vec4 pixel;

float strip(float x, float center, float width) {
  return 1. - smoothstep(width*.45, width, abs(x-center));
}

void main() {
  vec3 n = normalize(nEye);
  if (n.z < 0.) n = -n;
  vec3 eye = vec3(0.,0.,1.);
  vec3 key = normalize(vec3(lens.w,.85,.51));
  vec3 halfLight = normalize(key + eye);
  float diff = max(dot(n,key),0.);
  float facing = clamp(n.z,0.,1.);
  float edge = pow(1.-facing,3.);
  float glint = max(dot(n,halfLight),0.);
  float gloss = surface.w;
  float falloff = clamp(1.-pEye.x*.076+pEye.y*.058,.59,1.22);
  float fill = .09 * max(0.,dot(n,normalize(vec3(.65,.25,.5))));
  vec3 colour = surface.rgb * (.39 + .63*diff + fill) * falloff * vec3(1.,.978,.951);
  float shine = (178.*pow(glint,77.)+39.*pow(glint,13.)+46.*edge)*min(1.,gloss);
  if(gloss > 1.) {
    // Two long window reflections, one broad and one narrow, sweep over the fluted wall.
    float x = n.x-lens.w*.17;
    float streak = strip(x,-.48,.104)*.77 + strip(x,-.62,.021)*.83 + strip(x,.73,.041)*.68;
    float vertical = .45+.55*smoothstep(-1.5,1.32,pEye.y);
    colour = mix(colour, surface.rgb*vec3(.99,.93,.85), .32);
    shine = shine*.57 + 149.*streak*vertical + 126.*edge;
  }
  float grain = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))-.5;
  pixel = vec4((colour + vec3(1.,.945,.81)*shine + grain*6.)/255.,1.);
}`;

function threePainter(engine: Three, canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, mesh: DishMesh): Painter {
  const renderer = new engine.WebGLRenderer({ canvas, context: gl, alpha: true, antialias: true });
  renderer.setClearColor(0, 0);
  const scene = new engine.Scene();
  const camera = new engine.OrthographicCamera(-1, 1, 1, -1, 0.1, 30);
  camera.position.z = 8;
  const shape = new engine.BufferGeometry();
  const data = new engine.InterleavedBuffer(mesh.vertices, 10);
  shape.setAttribute("position", new engine.InterleavedBufferAttribute(data, 3, 0));
  shape.setAttribute("normal", new engine.InterleavedBufferAttribute(data, 3, 3));
  shape.setAttribute("finish", new engine.InterleavedBufferAttribute(data, 4, 6));
  shape.setIndex(new engine.BufferAttribute(mesh.triangles, 1));
  const uniforms = { turn: { value: new engine.Vector4() }, lens: { value: new engine.Vector4() } };
  const material = new engine.RawShaderMaterial({
    glslVersion: engine.GLSL3, vertexShader: vertex, fragmentShader: fragment, uniforms,
    side: engine.DoubleSide, transparent: false, depthTest: true, depthWrite: true,
  });
  const dish = new engine.Mesh(shape, material);
  dish.frustumCulled = false;
  scene.add(dish);
  return {
    render(rotation, lens, width, height) {
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
      uniforms.turn.value.fromArray(rotation);
      uniforms.lens.value.fromArray(lens);
      renderer.render(scene, camera);
    },
    dispose() {
      scene.remove(dish);
      shape.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}

// The shader can still draw the mesh if the separately loaded Three.js chunk fails.
function directPainter(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, mesh: DishMesh): Painter {
  const program = gl.createProgram(), points = gl.createBuffer(), indices = gl.createBuffer();
  function dispose() {
    gl.deleteBuffer(points);
    gl.deleteBuffer(indices);
    gl.deleteProgram(program);
  }
  try {
    if (!program || !points || !indices) throw new Error("WebGL allocation");
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind);
      if (!shader) throw new Error("WebGL shader");
      gl.shaderSource(shader, "#version 300 es\n" + source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("WebGL link");
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, points);
    gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
    for (const [name, count, offset] of [["position", 3, 0], ["normal", 3, 12], ["finish", 4, 24]] as const) {
      const slot = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(slot);
      gl.vertexAttribPointer(slot, count, gl.FLOAT, false, 40, offset);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.triangles, gl.STATIC_DRAW);
    gl.enable(gl.DEPTH_TEST);
    const turn = gl.getUniformLocation(program, "turn"), lens = gl.getUniformLocation(program, "lens");
    return {
      render(rotation, framing, width, height) {
        if (canvas.width !== width || canvas.height !== height) {
          canvas.width = width;
          canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform4fv(turn, rotation);
        gl.uniform4fv(lens, framing);
        gl.drawElements(gl.TRIANGLES, mesh.triangles.length, gl.UNSIGNED_INT, 0);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

function interact(
  host: HTMLDivElement,
  buttons: (HTMLButtonElement | null)[],
  id: DishId,
  models: Models,
  painter: Painter,
  fail: () => void,
) {
  const { pitch, center, halfWidth, anchors } = models.framing[id];
  const points: Point[] = HOTSPOTS[id].map((key) => (anchors as Record<string, Point>)[key]!);
  const initial: Pose = { yaw: 0, pitch, zoom: 1, light: -0.55 };
  const pose = { ...initial }, target = { ...initial };
  const turn = new Float32Array(4), lens = new Float32Array(4);
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const low = id === "cortado" ? 0.23 : 0.45, high = id === "cortado" ? 0.82 : 1.02;
  let width = 0, height = 0, animation = 0, last = 0, rest = 0;
  let drag: { pointer: number; x: number; y: number; yaw: number; pitch: number } | null = null;

  function schedule() {
    if (!animation && width && height) animation = requestAnimationFrame(draw);
  }

  function project() {
    const placed: [number, number][] = [];
    const scale = width * 0.5 * pose.zoom / halfWidth;
    for (let i = 0; i < points.length; i++) {
      const button = buttons[i];
      if (!button) continue;
      const [x, y, z] = points[i]!;
      let rx = x * turn[0]! + z * turn[1]!, rz = z * turn[0]! - x * turn[1]!;
      // Coffee and honey are continuous bands. Follow their visible side around the glass.
      if (id === "cortado" && y < 2) {
        const angle = Math.atan2(x, z) + 0.19 * sin(pose.yaw);
        rx = Math.hypot(x, z) * sin(angle);
        rz = Math.hypot(x, z) * cos(angle);
      }
      const ry = (y - center) * turn[2]! - rz * turn[3]!;
      let left = width / 2 + rx * scale, top = height / 2 - ry * scale;
      for (const [px, py] of placed) {
        if (Math.hypot(left - px, top - py) >= 46) continue;
        const angle = Math.atan2(top - py, left - px);
        left = px + 46 * cos(angle);
        top = py + 46 * sin(angle);
      }
      left = limit(left, 22, width - 22);
      top = limit(top, 22, height - 22);
      placed.push([left, top]);
      button.style.transform = `translate3d(${left - 22}px,${top - 22}px,0)`;
    }
  }

  function draw(now: number) {
    animation = 0;
    const weight = reduce.matches ? 1 : 1 - Math.exp(-min(now - last, 64) / (drag ? 31 : 89));
    last = now;
    let moving = false;
    for (const key of ["yaw", "pitch", "zoom", "light"] as const) {
      pose[key] += (target[key] - pose[key]) * weight;
      if (Math.abs(target[key] - pose[key]) < 0.0004) pose[key] = target[key];
      else moving = true;
    }
    turn.set([cos(pose.yaw), sin(pose.yaw), cos(pose.pitch), sin(pose.pitch)]);
    lens.set([pose.zoom / halfWidth, width / height, center, pose.light]);
    const ratio = min(window.devicePixelRatio || 1, 2, 1580 / width);
    try {
      painter.render(turn, lens, max(1, Math.round(width * ratio)), max(1, Math.round(height * ratio)));
    } catch {
      fail();
      return;
    }
    project();
    if (moving) schedule();
  }

  function resize() {
    const box = host.getBoundingClientRect();
    width = box.width;
    height = box.height;
    if (!width || !height) { cancelAnimationFrame(animation); animation = 0; }
    else schedule();
  }

  function command(action: Action) {
    switch (action) {
      case "reset":
        // Return by the short arc even after several full revolutions.
        pose.yaw = Math.atan2(sin(pose.yaw), cos(pose.yaw));
        rest = 0;
        Object.assign(target, initial);
        break;
      case "rotateLeft": case "rotateRight":
        rest += (action === "rotateLeft" ? -1 : 1) * PI / 6;
        target.yaw = rest;
        break;
      case "raise": case "lower":
        target.pitch = limit(target.pitch + (action === "raise" ? 0.08 : -0.08), low, high);
        break;
      case "zoomIn": case "zoomOut":
        target.zoom = limit(target.zoom + (action === "zoomIn" ? 0.13 : -0.13), 0.87, 1.52);
        break;
    }
    schedule();
  }

  function start(event: PointerEvent) {
    if (drag || !event.isPrimary || event.button !== 0) return;
    host.setPointerCapture(event.pointerId);
    drag = { pointer: event.pointerId, x: event.clientX, y: event.clientY, yaw: pose.yaw, pitch: pose.pitch };
    host.dataset.dragging = "true";
  }

  function move(event: PointerEvent) {
    if (!width || !event.isPrimary) return;
    if (drag && event.pointerId === drag.pointer) {
      rest = drag.yaw + (event.clientX - drag.x) * 2 * PI / width;
      target.yaw = rest;
      target.pitch = limit(drag.pitch - (event.clientY - drag.y) * 1.8 / width, low, high);
    } else if (event.pointerType === "mouse" && !reduce.matches) {
      const offset = (event.clientX - host.getBoundingClientRect().left) / width - 0.5;
      target.yaw = rest + 0.29 * offset;
      target.light = initial.light + 1.04 * offset;
    } else return;
    schedule();
  }

  function leave(event?: PointerEvent) {
    if (drag || (event?.relatedTarget instanceof Element && event.relatedTarget.closest(".tlevo-pin"))) return;
    target.yaw = rest;
    target.light = initial.light;
    schedule();
  }

  function release(event: PointerEvent) {
    if (event.pointerId !== drag?.pointer) return;
    drag = null;
    delete host.dataset.dragging;
    leave();
  }

  host.addEventListener("pointerdown", start);
  host.addEventListener("pointermove", move);
  host.addEventListener("lostpointercapture", release);
  host.addEventListener("pointerleave", leave);
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  return {
    command,
    stop() {
      observer.disconnect();
      cancelAnimationFrame(animation);
      host.removeEventListener("pointerdown", start);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("lostpointercapture", release);
      host.removeEventListener("pointerleave", leave);
    },
  };
}

const styles = `
  .tlevo-inspection { position: relative; width: 100%; min-width: 0; }
  .tlevo-inspection .dish-stage { aspect-ratio: 5 / 4; }
  .tlevo-view-frame { width: 100%; position: relative; }
  .tlevo-view-frame::after {
    position: absolute; content: ""; inset: 26% 6% 6% 8%; border-radius: 50%;
    background: #080503bb; filter: blur(1.6rem); pointer-events: none; z-index: -1;
  }
  .tlevo-inspection[data-dish="cortado"] .tlevo-view-frame::after { inset: 52% 6% 6%; }
  .tlevo-view-host, .tlevo-view-host canvas { width: 100%; height: 100%; display: block; }
  .tlevo-view-host {
    position: absolute; inset: 0; cursor: grab; touch-action: pan-y pinch-zoom;
    user-select: none; border-radius: var(--radius-panel);
  }
  .tlevo-view-host canvas { pointer-events: none; }
  .tlevo-view-host[data-dragging] { cursor: grabbing; }
  .tlevo-pin {
    position: absolute; left: 0; top: 0; width: 44px; height: 44px;
    display: grid; place-items: center; border-radius: 50%;
  }
  .tlevo-pin:not([style]), .tlevo-pin[hidden] { visibility: hidden; pointer-events: none; }
  .tlevo-pin span {
    display: grid; place-items: center; width: 26px; height: 26px; border-radius: 50%;
    border: 1px solid #fff4e4e6; color: #fff7ed; background: #201408c9;
    box-shadow: 0 0 0 5px #fff2dc30, 0 2px 10px #180c044d;
  }
  .tlevo-pin:is(:hover,:focus-visible,[aria-expanded=true]) span {
    background: var(--color-cream); color: var(--color-espresso);
  }
  .tlevo-pin[aria-expanded=true] span { transform: rotate(45deg); }
  .tlevo-inspect-controls {
    display: flex; align-items: center; justify-content: space-between; gap: .375rem;
    padding-top: .625rem; border-top: 1px solid var(--color-line); width: 92%; margin: auto;
  }
  .tlevo-inspect-controls > div { display: flex; }
  .tlevo-inspect-controls button, .tlevo-inspect-detail button {
    display: grid; place-items: center; flex: none; border-radius: 50%;
    width: 2.75rem; height: 2.75rem; color: var(--color-oat);
  }
  .tlevo-inspect-controls button:is(:focus-visible,:hover), .tlevo-inspect-detail button:hover {
    background: var(--color-walnut); color: var(--color-honey);
  }
  .tlevo-inspect-controls .tlevo-hotspot-toggle {
    display: flex; align-items: center; gap: .45rem; border-radius: 1rem; width: auto;
    padding-inline: .625rem; color: var(--color-honey); font-size: .875rem;
  }
  .tlevo-inspect-controls .tlevo-home { width: 3.125rem; font-size: .8125rem; }
  .tlevo-inspect-detail {
    position: relative; padding: .875rem 3rem .875rem 1rem;
    border-left: 2px solid var(--color-brass); background: var(--color-roast);
    font-size: .9375rem; line-height: 1.45; color: var(--color-oat);
  }
  .tlevo-inspect-detail strong { display: block; color: var(--color-honey); margin-bottom: .25rem; }
  .tlevo-inspect-detail button { position: absolute; top: .125rem; right: .125rem; }
  .tlevo-inspect-detail button svg { transform: rotate(45deg); }
  .tlevo-inspect-loading {
    display: grid; place-items: center; aspect-ratio: 5 / 4;
    font-size: .875rem; color: var(--color-oat);
  }
  .tlevo-inspect-retry { margin: 1rem auto 0; display: flex; font-size: .875rem; }
  @media (max-width: 34rem), (min-width: 58rem) and (max-width: 68rem) {
    .tlevo-inspect-controls { width: 100%; }
    .tlevo-inspect-controls .tlevo-hotspot-toggle { justify-content: center; width: 2.75rem; }
    .tlevo-hotspot-toggle span { display: none; }
  }
  @media (max-width: 22rem) {
    .tlevo-inspect-controls .tlevo-home { width: 2.75rem; }
    .tlevo-inspect-controls { gap: 0; }
  }
  @media (prefers-reduced-motion: no-preference) {
    .tlevo-pin span { transition: transform .2s var(--ease-settle), background-color .18s; }
    .tlevo-inspect-detail, .tlevo-view-host canvas { animation: tlevo-enter .34s var(--ease-settle); }
  }
`;

function Icon({ action }: { action: Action | "show" | "hide" }) {
  const paths = {
    rotateLeft: "M19 12H5m6-6-6 6 6 6",
    rotateRight: "M5 12h14m-6-6 6 6-6 6",
    zoomOut: "M5 12h14",
    zoomIn: "M5 12h14M12 5v14",
    reset: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
    show: "M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
    hide: "M2 12q10-16 20 0-10 16-20 0ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0M3 3l18 18",
    raise: "M5 15l7-7 7 7", lower: "M5 9l7 7 7-7",
  };
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true"
      stroke="currentColor" strokeWidth="1.55" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[action]} />
    </svg>
  );
}

const keys: Readonly<Record<string, Action>> = {
  ArrowRight: "rotateRight", ArrowLeft: "rotateLeft", ArrowUp: "raise", ArrowDown: "lower",
  "+": "zoomIn", "=": "zoomIn", "-": "zoomOut", Home: "reset",
};

function Loading() {
  const { t } = useLocale();
  return <div className="tlevo-inspect-loading" role="status" style={{ aspectRatio: "5 / 4" }}>{t.viewer.loading}</div>;
}

const PearFallback = dynamic(() => import("@/components/three/PearScene"), { ssr: false, loading: Loading });

function Inspection({ id, models, engine }: Props & { models: Models; engine: Three | null }) {
  const { t } = useLocale();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(true);
  const [selected, select] = useState<number | null>(null);
  const host = useRef<HTMLDivElement>(null);
  const markers = useRef<(HTMLButtonElement | null)[]>([]);
  const controls = useRef<ReturnType<typeof interact> | null>(null);
  const hint = useId(), note = useId();
  const copy = t.dishes[id];
  const spots = HOTSPOTS[id].map((key) =>
    (copy.hotspots as Record<string, { title: string; description: string }>)[key]!);
  const current = selected === null ? null : spots[selected];

  useEffect(() => {
    const root = host.current;
    if (!root || failed) return;
    let cancelled = false;
    let painter: Painter | undefined;
    const canvas = document.createElement("canvas");
    const fail = () => {
      if (!cancelled) { setReady(false); setFailed(true); select(null); }
    };

    async function mount(element: HTMLDivElement) {
      const gl = canvas.getContext("webgl2", { antialias: true, alpha: true, powerPreference: "low-power" });
      if (!gl) { fail(); return; }
      canvas.addEventListener("webglcontextlost", fail);
      const mesh = await geometry(id, models);
      if (cancelled || gl.isContextLost()) return;
      painter = engine ? threePainter(engine, canvas, gl, mesh) : directPainter(canvas, gl, mesh);
      canvas.dataset.renderer = engine ? "three" : "webgl2";
      element.replaceChildren(canvas);
      controls.current = interact(element, markers.current, id, models, painter, fail);
      setReady(true);
    }

    const first = requestAnimationFrame(() => { void mount(root).catch(fail); });
    return () => {
      cancelled = true;
      cancelAnimationFrame(first);
      controls.current?.stop();
      controls.current = null;
      canvas.removeEventListener("webglcontextlost", fail);
      painter?.dispose();
      canvas.remove();
    };
  }, [id, models, engine, failed]);

  function closeNote() {
    if (selected !== null) markers.current[selected]?.focus({ preventScroll: true });
    select(null);
  }
  function handleKey(event: KeyboardEvent<HTMLElement>) {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (event.key === "Escape" && current) { event.preventDefault(); closeNote(); return; }
    const action = keys[event.key];
    if (!action) return;
    event.preventDefault();
    controls.current?.command(action);
  }

  if (failed) {
    return id === "pear" ? <PearFallback /> : (
      <div>
        <DishIllustration id={id} />
        <button className="button button--quiet tlevo-inspect-retry" type="button" onClick={() => setFailed(false)}>
          {t.viewer.retry}
        </button>
      </div>
    );
  }

  return (
    <figure className="tlevo-inspection" data-dish={id} aria-label={t.viewer.label} onKeyDown={handleKey}>
      <div className="dish-stage tlevo-view-frame">
        {!ready && <Loading />}
        <p id={hint} hidden>{t.viewer.drag} {t.viewer.keyboard}</p>
        <div ref={host} className="tlevo-view-host" tabIndex={0} role="img" aria-label={copy.alt}
          aria-describedby={hint} onDoubleClick={() => controls.current?.command("reset")} />
        {spots.map(({ title }, i) => (
          <button type="button" className="tlevo-pin" key={i} hidden={!visible || !ready}
            ref={(button) => { markers.current[i] = button; }} title={title} aria-label={title}
            aria-expanded={selected === i} aria-controls={note}
            onClick={() => select(selected === i ? null : i)}>
            <span><Icon action="zoomIn" /></span>
          </button>
        ))}
      </div>
      <figcaption>
        <div className="tlevo-inspect-controls" role="group" aria-label={t.viewer.label}>
          <button type="button" className="tlevo-hotspot-toggle" disabled={!ready}
            aria-label={visible ? t.viewer.hide : t.viewer.show} title={visible ? t.viewer.hide : t.viewer.show}
            onClick={() => { setVisible(!visible); select(null); }}>
            <Icon action={visible ? "hide" : "show"} /><span>{visible ? t.viewer.hide : t.viewer.show}</span>
          </button>
          <div>
            {(["rotateLeft", "zoomOut", "reset", "zoomIn", "rotateRight"] as const).map((action) => (
              <button type="button" key={action} disabled={!ready} aria-label={t.viewer[action]} title={t.viewer[action]}
                className={action === "reset" ? "tlevo-home measure" : undefined}
                onClick={() => controls.current?.command(action)}>
                {action === "reset" ? "360°" : <Icon action={action} />}
              </button>
            ))}
          </div>
        </div>
        <div id={note} aria-live="polite" aria-atomic="true">
          {current && (
            <div className="tlevo-inspect-detail" key={selected}>
              <strong>{current.title}</strong>
              <p>{current.description}</p>
              <button type="button" aria-label={t.viewer.closeDetail} onClick={closeNote}><Icon action="zoomIn" /></button>
            </div>
          )}
        </div>
      </figcaption>
    </figure>
  );
}

const ClientViewer = dynamic<Props>(async () => {
  const [models, engine] = await Promise.all([
    import("@/components/three/dishModels"),
    import("three").catch(() => null),
  ]);
  return function Scene({ id }: Props) {
    return <Inspection id={id} models={models} engine={engine} />;
  };
}, { ssr: false, loading: Loading });

export function DishViewer({ id }: Props) {
  return (
    <>
      <style href="tlevo-dish-viewer" precedence="components">{styles}</style>
      <ClientViewer key={id} id={id} />
    </>
  );
}

export function Menu3D() {
  return (
    <Menu scenes={{
      cortado: <DishViewer id="cortado" />,
      oysterMushrooms: <DishViewer id="oysterMushrooms" />,
      pear: <DishViewer id="pear" />,
    }} />
  );
}
