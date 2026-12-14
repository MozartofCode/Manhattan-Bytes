import earcut from 'earcut';
import { MercatorCoordinate, type CustomLayerInterface, type Map as GLMap } from 'maplibre-gl';
import shapes from '../../data/buildings.json';
import type { Place } from './types.ts';

/**
 * Each restaurant's building as a glass box that fills with light. Seen from far away a building
 * would be smaller than a pixel, so it is enlarged around its pin; zooming in brings
 * it back to its true footprint. Heights stay a little generous so the level is readable.
 */
export interface Tower { /** How big it looks from far away: 1 is full size. */ size: number; fill: number; lit: number; lift: number; color: [number, number, number] }
type Shape = { c: number[]; h: number; ring: number[][] };
const SHAPES = shapes as unknown as Record<string, Shape>;

const ORIGIN = MercatorCoordinate.fromLngLat([-73.98, 40.76]);
const METRE = ORIGIN.meterInMercatorCoordinateUnits();
const metresPerPixel = (zoom: number) => 1 / (512 * 2 ** zoom * METRE);

/** Smallest size on screen, in pixels, at a zoom level. */
const least = (zoom: number) => {
  const t = Math.min(1, Math.max(0, (zoom - 12) / 3));
  return { width: 7 + 15 * t, height: 34 + 30 * t };
};
/** How far a tower's top sits above its base on screen. */
export const screenHeight = (map: GLMap, id: string, size = 1) => {
  const z = map.getZoom();
  return Math.max(least(z).height * size, Math.min(45, Math.max(12, SHAPES[id]?.h ?? 14)) / metresPerPixel(z)) * Math.sin((map.getPitch() * Math.PI) / 180);
};

const VERTEX = `#version 300 es
precision highp float;
in vec2 a_base; in vec2 a_off; in vec2 a_center; in vec2 a_size; in vec4 a_face; in float a_id;
uniform mat4 u_matrix; uniform float u_metre, u_mpp; uniform vec2 u_least; uniform bool u_solid; uniform sampler2D u_state;
out vec3 v_color; out float v_up; out float v_light; out float v_cap; flat out vec3 v_state;
void main() {
  vec4 s = texelFetch(u_state, ivec2(int(a_id), 0), 0);
  v_color = texelFetch(u_state, ivec2(int(a_id), 1), 0).rgb;
  float grow = max(1.0, u_least.x * s.w * u_mpp / a_size.x);
  float tall = max(a_size.y, u_least.y * s.w * u_mpp) * (1.0 + 0.22 * s.z);
  vec2 at = a_off * grow * (u_solid ? 0.94 : 1.0) * (1.0 + 0.3 * s.z * step(1.001, grow)) + a_center / grow;
  v_up = a_face.w; v_cap = a_face.z; v_state = s.xyz;
  v_light = 0.78 + 0.22 * dot(normalize(a_face.xy + vec2(1e-5)), vec2(-0.6, -0.8)) * (1.0 - a_face.z);
  gl_Position = u_matrix * vec4(a_base + vec2(at.x, -at.y) * u_metre, a_face.w * tall * (u_solid ? s.x : 1.0) * u_metre, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
in vec3 v_color; in float v_up; in float v_light; in float v_cap; flat in vec3 v_state;
uniform int u_pass; out vec4 color;
void main() {
  float lit = v_state.y;
  if (u_pass == 0) { // the light inside
    if (v_state.x < 0.01 || lit < 0.12) discard;
    vec3 c = v_color * v_light * mix(0.62, 1.08, v_up);
    c = mix(c, mix(v_color, vec3(1.0), 0.25), v_cap);
    color = vec4(c * mix(0.35, 1.0, lit), 1.0);
  } else if (u_pass == 1) { // the glass
    color = vec4(mix(vec3(0.62, 0.7, 0.95), v_color, 0.35 * lit) * (0.03 + 0.06 * lit + 0.12 * v_state.z) * v_light, 0.0);
  } else { // its rim
    color = vec4(mix(vec3(0.7, 0.78, 1.0), v_color, 0.3) * (0.07 + 0.42 * lit + 0.4 * v_state.z), 0.0);
  }
}`;

export function towerLayer(places: Place[], read: (id: string) => Tower | undefined): CustomLayerInterface {
  const STRIDE = 13;
  const faces: number[] = []; const rims: number[] = [];
  places.forEach((p, i) => {
    const b = SHAPES[p.id] ?? { c: [0, 0], h: 14, ring: [[-8, -8], [8, -8], [8, 8], [-8, 8]] };
    const m = MercatorCoordinate.fromLngLat([p.lng, p.lat]);
    const area = Math.abs(b.ring.reduce((s, [x, y], k) => { const [a, c] = b.ring[(k + 1) % b.ring.length]; return s + x * c - a * y; }, 0)) / 2;
    const push = (to: number[], [x, y]: number[], nx: number, ny: number, cap: number, up: number) =>
      to.push(m.x - ORIGIN.x, m.y - ORIGIN.y, x, y, b.c[0], b.c[1], Math.sqrt(area), Math.min(45, Math.max(12, b.h)), nx, ny, cap, up, i);
    b.ring.forEach((q, k) => {
      const r = b.ring[(k + 1) % b.ring.length];
      const len = Math.hypot(r[0] - q[0], r[1] - q[1]) || 1; const nx = (r[1] - q[1]) / len; const ny = -(r[0] - q[0]) / len;
      for (const [v, up] of [[q, 0], [r, 0], [r, 1], [q, 0], [r, 1], [q, 1]] as [number[], number][]) push(faces, v, nx, ny, 0, up);
      push(rims, q, 0, 0, 1, 1); push(rims, r, 0, 0, 1, 1);
    });
    for (const k of earcut(b.ring.flat())) push(faces, b.ring[k], 0, 0, 1, 1);
  });
  const faceCount = faces.length / STRIDE; const rimCount = rims.length / STRIDE;
  const state = new Float32Array(places.length * 8);
  let map: GLMap; let program: WebGLProgram; let vao: WebGLVertexArrayObject; let buffer: WebGLBuffer; let texture: WebGLTexture;
  const at: Record<string, WebGLUniformLocation | null> = {};

  return {
    id: 'towers', type: 'custom', renderingMode: '3d',
    onAdd(m, gl) {
      map = m;
      const compile = (type: number, source: string) => {
        const s = gl.createShader(type)!; gl.shaderSource(s, source); gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(`towers: ${gl.getShaderInfoLog(s)}`);
        return s;
      };
      program = gl.createProgram(); gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(program);
      for (const u of ['u_matrix', 'u_metre', 'u_mpp', 'u_least', 'u_solid', 'u_state', 'u_pass']) at[u] = gl.getUniformLocation(program, u);
      vao = gl.createVertexArray(); gl.bindVertexArray(vao);
      buffer = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([...faces, ...rims]), gl.STATIC_DRAW);
      let offset = 0;
      for (const [name, size] of [['a_base', 2], ['a_off', 2], ['a_center', 2], ['a_size', 2], ['a_face', 4], ['a_id', 1]] as const) {
        const l = gl.getAttribLocation(program, name);
        if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, STRIDE * 4, offset * 4); }
        offset += size;
      }
      gl.bindVertexArray(null);
      texture = gl.createTexture();
    },
    onRemove(_, gl) { gl.deleteProgram(program); gl.deleteVertexArray(vao); gl.deleteBuffer(buffer); gl.deleteTexture(texture); },
    render(gl, { defaultProjectionData }) {
      const zoom = map.getZoom(); const n = places.length; const size = least(zoom);
      places.forEach((p, i) => {
        const t = read(p.id); if (!t) return;
        state.set([t.fill, t.lit, t.lift, t.size], i * 4); state.set(t.color, (n + i) * 4);
      });
      gl.useProgram(program); gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, n, 2, 0, gl.RGBA, gl.FLOAT, state);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      // Move the matrix to a local origin in doubles, so buildings don't shimmer up close.
      const m = Float64Array.from(defaultProjectionData.mainMatrix);
      for (let r = 0; r < 4; r++) m[12 + r] += m[r] * ORIGIN.x + m[4 + r] * ORIGIN.y;
      gl.uniformMatrix4fv(at.u_matrix, false, Float32Array.from(m));
      gl.uniform1f(at.u_metre, METRE); gl.uniform1f(at.u_mpp, metresPerPixel(zoom)); gl.uniform2f(at.u_least, size.width, size.height); gl.uniform1i(at.u_state, 0);
      // The city never hides a restaurant, but restaurants do hide each other.
      gl.depthMask(true); gl.depthRange(0, 1); gl.clearDepth(1); gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE); gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND);
      gl.uniform1i(at.u_solid, 1); gl.uniform1i(at.u_pass, 0); gl.drawArrays(gl.TRIANGLES, 0, faceCount);
      gl.depthMask(false); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE);
      gl.uniform1i(at.u_solid, 0); gl.uniform1i(at.u_pass, 1); gl.drawArrays(gl.TRIANGLES, 0, faceCount);
      gl.uniform1i(at.u_pass, 2); gl.drawArrays(gl.LINES, faceCount, rimCount);
      gl.depthMask(true); gl.bindVertexArray(null);
    },
  };
}
