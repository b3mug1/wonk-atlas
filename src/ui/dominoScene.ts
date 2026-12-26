import type { Camera } from '../core/fan'

/** What one tile takes in the data: x, z, turn, fall, size, red, green, blue, glow, pips, height above the floor. */
export const STRIDE = 11

const COMMON = `#version 300 es
precision highp float;
uniform vec4 uLook;   // x, z, far, pitch
uniform vec3 uLens;   // pixels at distance 1, left, top
uniform vec2 uScreen;
vec4 place(vec3 p, out float away) {
  float s = sin(uLook.w), c = cos(uLook.w), dz = p.z - uLook.y;
  float w = uLook.z - p.y * s - dz * c;
  away = w / uLook.z;
  float near = 0.5, far = uLook.z * 6.0;
  return vec4(
    (2.0 * uLens.y / uScreen.x - 1.0) * w + 2.0 * uLens.x / uScreen.x * (p.x - uLook.x),
    (1.0 - 2.0 * uLens.z / uScreen.y) * w + 2.0 * uLens.x / uScreen.y * (p.y * c - dz * s),
    (far + near) / (far - near) * w - 2.0 * far * near / (far - near),
    w);
}`

const TILE = `${COMMON}
layout(location=0) in vec3 aCorner;
layout(location=1) in vec3 aNormal;
layout(location=2) in vec2 aFace;
layout(location=3) in vec4 aSpot;   // x, z, turn, fall
layout(location=4) in vec4 aLook;   // size, red, green, blue
layout(location=5) in vec3 aMore;   // glow, pips, height above the floor
uniform float uMirror;
out vec3 vColor; out vec3 vNormal; out vec2 vFace; out float vAway; out float vHeight; out float vGlow;
flat out float vPips; flat out float vFront;
const vec3 SIZE = vec3(0.94, 2.0, 0.34);
void main() {
  vec3 p = aCorner * SIZE * aLook.x;
  // The tile turns around its far bottom edge.
  float edge = SIZE.z * 0.5 * aLook.x, s = sin(aSpot.w), c = cos(aSpot.w);
  float z = p.z + edge;
  p = vec3(p.x, p.y * c + z * s, -p.y * s + z * c - edge);
  vec3 n = vec3(aNormal.x, aNormal.y * c + aNormal.z * s, -aNormal.y * s + aNormal.z * c);
  float ts = sin(aSpot.z), tc = cos(aSpot.z);
  p = vec3(p.x * tc - p.z * ts + aSpot.x, (p.y + aMore.z) * uMirror, p.x * ts + p.z * tc + aSpot.y);
  vNormal = vec3(n.x * tc - n.z * ts, n.y, n.x * ts + n.z * tc);
  vColor = aLook.yzw; vFace = aFace; vHeight = abs(p.y); vGlow = aMore.x; vPips = aMore.y;
  vFront = step(0.5, aNormal.z);
  gl_Position = place(p, vAway);
}`

const TILE_COLOR = `#version 300 es
precision highp float;
in vec3 vColor; in vec3 vNormal; in vec2 vFace; in float vAway; in float vHeight; in float vGlow;
flat in float vPips; flat in float vFront;
uniform float uMirror;
out vec4 color;
const vec3 NIGHT = vec3(0.085, 0.062, 0.28);
float dots(vec2 half_, float n) {
  vec2 cell = floor(half_ * 3.0), at = (fract(half_ * 3.0) - 0.5) * vec2(1.0, 1.0);
  bool on = false;
  if (cell.x == 1.0 && cell.y == 1.0) on = mod(n, 2.0) == 1.0;
  else if (cell.x == cell.y) on = n > 1.0;
  else if (cell.x + cell.y == 2.0) on = n > 3.0;
  else if (cell.y == 1.0) on = n > 5.0;
  return on ? smoothstep(0.34, 0.26, length(at)) : 0.0;
}
void main() {
  vec3 n = normalize(vNormal);
  float light = 0.5 + 0.42 * max(0.0, dot(n, normalize(vec3(-0.45, 0.8, 0.55)))) + 0.16 * max(0.0, n.y);
  vec3 c = vColor * mix(light, 0.42 + 0.56 * light, clamp(vGlow, 0.0, 1.0));
  if (vFront > 0.5) {
    // Pips and the middle line are only drawn while the tile is large enough to show them.
    float seen = smoothstep(0.075, 0.03, max(fwidth(vFace.x), fwidth(vFace.y)));
    if (seen > 0.0) {
      bool upper = vFace.y > 0.5;
      vec2 half_ = vec2(vFace.x, fract(vFace.y * 2.0));
      half_ = (half_ - 0.5) * 1.12 + 0.5;
      float ink = dots(half_, upper ? floor(vPips / 10.0) : mod(vPips, 10.0));
      ink = max(ink, smoothstep(0.018, 0.010, abs(vFace.y - 0.5)) * step(abs(vFace.x - 0.5), 0.38));
      c = mix(c, vColor * 0.16 + NIGHT * 0.4, ink * seen * 0.9);
    }
  }
  float haze = clamp((vAway - 1.0) * 0.55, 0.0, 0.62) * (1.0 - 0.75 * clamp(vGlow, 0.0, 1.0));
  c = mix(c, NIGHT, haze);
  float alpha = uMirror < 0.0 ? 0.3 * max(0.0, 1.0 - vHeight / 1.7) : 1.0;
  color = vec4(c * alpha, alpha);
}`

const GLOW = `${COMMON}
layout(location=0) in vec2 aCorner;
layout(location=3) in vec4 aSpot;
layout(location=4) in vec4 aLook;
layout(location=5) in vec3 aMore;
out vec2 vAt; out vec3 vColor;
void main() {
  float away;
  vAt = aCorner;
  vColor = aLook.yzw * aMore.x;
  // The light lies where the fallen tile lies.
  vec2 out_ = vec2(sin(aSpot.z), -cos(aSpot.z)) * sin(aSpot.w);
  gl_Position = place(vec3(aSpot.x + out_.x + aCorner.x * 4.2, 0.0, aSpot.y + out_.y + aCorner.y * 4.2), away);
}`

const GLOW_COLOR = `#version 300 es
precision highp float;
in vec2 vAt; in vec3 vColor;
out vec4 color;
void main() {
  float f = max(0.0, 1.0 - dot(vAt, vAt));
  color = vec4(vColor * f * f * 0.06, 0.0);
}`

function box(): Float32Array {
  const out: number[] = []
  const face = (n: number[], corner: (u: number, v: number) => number[]) => {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) out.push(...corner(u, v), ...n, u, v)
  }
  face([0, 0, 1], (u, v) => [u - 0.5, v, 0.5])
  face([0, 0, -1], (u, v) => [0.5 - u, v, -0.5])
  face([1, 0, 0], (u, v) => [0.5, v, 0.5 - u])
  face([-1, 0, 0], (u, v) => [-0.5, v, u - 0.5])
  face([0, 1, 0], (u, v) => [u - 0.5, 1, 0.5 - v])
  return new Float32Array(out)
}

export interface Scene { draw(tiles: Float32Array, camera: Camera, width: number, height: number): void; free(): void }

/** Domino tiles with light, a mirror floor and a glow. Plain WebGL 2: nothing to download, one call draws all the tiles. */
export function createScene(canvas: HTMLCanvasElement): Scene | null {
  const gl = canvas.getContext('webgl2', { antialias: true, premultipliedAlpha: true })
  if (!gl) return null
  const link = (vertex: string, fragment: string) => {
    const program = gl.createProgram()
    for (const [kind, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(kind)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
      gl.deleteShader(shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getAttachedShaders(program)?.map((s) => gl.getShaderInfoLog(s)).join('\n') || 'WebGL')
    }
    return program
  }
  const tile = link(TILE, TILE_COLOR), glow = link(GLOW, GLOW_COLOR)
  const data = gl.createBuffer()
  const shape = (corners: Float32Array, parts: number[]) => {
    const vao = gl.createVertexArray(), buffer = gl.createBuffer()
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, corners, gl.STATIC_DRAW)
    const stride = parts.reduce((a, b) => a + b, 0) * 4
    let at = 0
    parts.forEach((size, i) => {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, stride, at)
      at += size * 4
    })
    gl.bindBuffer(gl.ARRAY_BUFFER, data)
    for (const [i, size, from] of [[3, 4, 0], [4, 4, 4], [5, 3, 8]]) {
      gl.enableVertexAttribArray(i)
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE * 4, from * 4)
      gl.vertexAttribDivisor(i, 1)
    }
    return { vao, buffer }
  }
  const boxes = shape(box(), [3, 3, 2])
  const spots = shape(new Float32Array([-1, -1, 1, -1, 1, 1, -1, -1, 1, 1, -1, 1]), [2])

  return {
    draw(tiles, camera, width, height) {
      const dense = Math.min(2, window.devicePixelRatio || 1)
      const w = Math.round(width * dense), h = Math.round(height * dense)
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h }
      gl.viewport(0, 0, w, h)
      gl.clearColor(0, 0, 0, 0)
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
      gl.bindBuffer(gl.ARRAY_BUFFER, data)
      gl.bufferData(gl.ARRAY_BUFFER, tiles, gl.DYNAMIC_DRAW)
      const n = tiles.length / STRIDE
      const bind = (program: WebGLProgram, vao: WebGLVertexArrayObject, mirror: number) => {
        gl.useProgram(program)
        gl.bindVertexArray(vao)
        gl.uniform4f(gl.getUniformLocation(program, 'uLook'), camera.x, camera.z, camera.far, camera.pitch)
        gl.uniform3f(gl.getUniformLocation(program, 'uLens'), camera.scale * camera.far, camera.left, camera.top)
        gl.uniform2f(gl.getUniformLocation(program, 'uScreen'), width, height)
        gl.uniform1f(gl.getUniformLocation(program, 'uMirror'), mirror)
      }
      gl.enable(gl.BLEND)
      gl.enable(gl.DEPTH_TEST)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      bind(tile, boxes.vao, -1)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, n)
      gl.disable(gl.DEPTH_TEST)
      gl.blendFunc(gl.ONE, gl.ONE)
      bind(glow, spots.vao, 1)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, n)
      gl.enable(gl.DEPTH_TEST)
      gl.clear(gl.DEPTH_BUFFER_BIT)
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
      bind(tile, boxes.vao, 1)
      gl.drawArraysInstanced(gl.TRIANGLES, 0, 30, n)
    },
    free() {
      for (const program of [tile, glow]) gl.deleteProgram(program)
      for (const { vao, buffer } of [boxes, spots]) { gl.deleteVertexArray(vao); gl.deleteBuffer(buffer) }
      gl.deleteBuffer(data)
    },
  }
}
