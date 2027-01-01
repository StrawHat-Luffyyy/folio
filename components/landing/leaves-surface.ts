/**
 * The closing surface: a stack of thin graphite leaves, bent into one slow wave and lit
 * like a product shot. Drawn with WebGL 2 and no library. Only the vertices do real work,
 * so it stays cheap on phones.
 */

const leaves = 7;
const columns = 260;
const rows = 44;

const vertexShader = `#version 300 es
precision highp float;
// Along the wave, back from the front edge, and for the rim: 0 at its top, 1 at its foot, -1 elsewhere.
in vec3 a_grid;
uniform float u_leaf, u_time, u_open, u_aspect, u_narrow;
out vec3 v_position, v_normal;
out float v_rim, v_shade, v_back;

const float thickness = 0.02;

float fan(float x) {
  // The leaves pinch together left of the crest and open on both sides of it.
  float pinch = smoothstep(0.0, 2.6, abs(x + 0.55 + 0.12 * sin(u_time * 0.11)));
  return mix(0.05, 0.19, pinch) * u_open;
}

float front(float x, float leaf) {
  return 1.5 + leaf * mix(0.03, 0.105, u_open) + 0.22 * sin(x * 0.55 + 0.6);
}

float height(vec2 p, float leaf) {
  float t = u_time * 0.16;
  float lag = leaf * 0.026;
  float wave = 0.66 * sin(p.x * 0.88 - 0.5 + lag + 0.26 * sin(p.y * 0.55 + t * 0.7) + 0.1 * sin(t));
  wave += 0.12 * sin(p.y * 1.1 + p.x * 0.5 - t + lag);
  wave += 0.05 * sin(p.x * 2.1 + p.y * 0.8 + t * 1.3);
  float breath = 1.0 + 0.1 * sin(t * 1.9 - leaf * 0.7);
  return wave - leaf * fan(p.x) * breath;
}

void main() {
  float x = a_grid.x;
  float z = front(x, u_leaf) - a_grid.y;
  vec2 p = vec2(x, z);
  float y = height(p, u_leaf);
  float e = 0.012;
  vec3 up = normalize(vec3(
    height(p - vec2(e, 0.0), u_leaf) - height(p + vec2(e, 0.0), u_leaf),
    2.0 * e,
    height(p - vec2(0.0, e), u_leaf) - height(p + vec2(0.0, e), u_leaf)
  ));
  v_normal = up;
  v_rim = a_grid.z;
  v_position = vec3(x, y - max(a_grid.z, 0.0) * thickness, z);
  v_back = a_grid.y;

  // How far this point sticks out from under the leaf above it, in gaps.
  float clear = z - front(x, u_leaf - 1.0);
  v_shade = u_leaf < 0.5 ? 1.0 : clear / max(fan(x), 0.02);

  vec3 eye = mix(vec3(-0.3, 1.75, 6.6), vec3(1.15, 1.9, 7.4), u_narrow);
  vec3 aim = mix(vec3(0.25, 0.02, 0.0), vec3(1.0, 0.1, 0.0), u_narrow);
  vec3 w = normalize(aim - eye);
  vec3 u = normalize(cross(w, vec3(0.0, 1.0, 0.0)));
  vec3 v = cross(u, w);
  vec3 q = v_position - eye;
  float depth = dot(q, w);
  const float near = 0.5, far = 24.0;
  gl_Position = vec4(
    dot(q, u) * 2.7 / u_aspect,
    dot(q, v) * 2.7,
    (depth * (far + near) - 2.0 * far * near) / (far - near),
    depth
  );
}`;

const fragmentShader = `#version 300 es
precision highp float;
in vec3 v_position, v_normal;
in float v_rim, v_shade, v_back;
uniform float u_time, u_open, u_narrow, u_leaf;
uniform vec3 u_dark, u_light;
out vec4 color;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}

/* A black studio with three lamps, as a reflection sees it. */
float studio(vec3 r) {
  float sweep = u_time * 0.13;
  // The key: a long softbox behind the surface that travels slowly along it.
  vec3 key = normalize(vec3(0.4 + 0.36 * sin(sweep), 0.62, -0.78));
  float k = max(dot(r, key), 0.0);
  float light = 4.2 * pow(k, 60.0) + 0.75 * pow(k, 10.0);
  // A narrow strip near the horizon, which draws the thin bright line along each fold.
  float strip = exp(-pow((r.y - 0.3 - 0.05 * sin(sweep * 1.7)) / 0.045, 2.0));
  light += 1.7 * strip * smoothstep(-0.75, 0.7, r.x) * smoothstep(0.2, -0.5, r.z);
  // A weak lamp low on the left, so that side isn't lost.
  light += 0.3 * pow(max(dot(r, normalize(vec3(-0.9, 0.34, -0.25))), 0.0), 9.0);
  return light;
}

void main() {
  vec3 eye = mix(vec3(-0.3, 1.75, 6.6), vec3(1.15, 1.9, 7.4), u_narrow);
  vec3 toEye = normalize(eye - v_position);
  vec3 n = normalize(v_normal);
  bool rim = v_rim > -0.5;

  // Satin finish: brushed along the leaf, with a little tooth. Fades before it can shimmer.
  vec2 grainAt = vec2(v_position.x * 7.0, v_position.z * 150.0);
  float fine = 1.0 - smoothstep(0.25, 0.9, fwidth(grainAt.y));
  float brushed = (noise(grainAt) - 0.5) * fine;
  if (rim) {
    // The cut edge is rounded, so it catches light the faces miss.
    n = normalize(mix(n, vec3(0.0, -0.25, 1.0), smoothstep(0.0, 1.0, v_rim)));
  } else {
    n = normalize(n + vec3(0.0, 0.0, brushed * 0.035));
  }
  if (dot(n, toEye) < 0.0) n = -n;

  float facing = max(dot(n, toEye), 0.0);
  float fresnel = 0.34 + 0.66 * pow(1.0 - facing, 5.0);
  float light = studio(reflect(-toEye, n)) * fresnel;
  // The little light the material itself scatters.
  light += 0.014 * max(dot(n, normalize(vec3(0.4, 0.8, -0.1))), 0.0);
  light *= 1.0 + brushed * 0.22;

  if (rim) {
    light = light * 1.6 + 0.05 + 0.24 * smoothstep(-1.5, 2.4, v_position.x) * (1.0 - v_rim);
  } else {
    // Shadow and contact darkness under the leaf above.
    light *= mix(0.12, 1.0, smoothstep(0.0, 0.62, v_shade));
  }
  light *= 1.0 - u_leaf * 0.055;

  // Falls into the dark with distance, and toward the far sides.
  float air = smoothstep(5.4, 0.9, v_back);
  air *= smoothstep(-6.4, -2.2, v_position.x) * 0.9 + 0.1;
  air *= smoothstep(7.2, 3.9, v_position.x);
  // Behind the words it stays dark, wherever the light is.
  air *= 1.0 - 0.8 * smoothstep(0.3, -2.4, v_position.x) * smoothstep(0.9, 2.6, v_back) * (1.0 - u_narrow);
  light *= air;

  // Arrives with the light, which crosses from the left.
  light *= smoothstep(0.0, 0.35, u_open * 1.35 - (v_position.x + 5.0) / 10.0);

  // Rolls off well before white, so the brightest fold still has shape.
  light = 0.8 * (1.0 - exp(-1.25 * light));
  float dither = (hash(gl_FragCoord.xy) - 0.5) / 160.0;
  // Past the lit part the surface is the page's own color, so it has no visible end.
  color = vec4(u_dark + (u_light - u_dark) * max(light + dither * step(0.002, light), 0.0), 1.0);
}`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

/** A hex token such as --color-bg as three numbers from 0 to 1. */
function token(name: string) {
  const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const full = hex.length === 4 ? hex.replace(/[0-9a-f]/gi, "$&$&") : hex;
  return [1, 3, 5].map((at) => parseInt(full.slice(at, at + 2), 16) / 255);
}

export type Surface = {
  /** `time` in seconds. `open` goes from 0, closed and dark, to 1, fanned and lit. */
  draw: (time: number, open: number) => void;
  destroy: () => void;
};

/** Returns null where WebGL 2 isn't available. */
export function createSurface(canvas: HTMLCanvasElement): Surface | null {
  const gl = canvas.getContext("webgl2", { antialias: true, powerPreference: "low-power" });
  if (!gl) return null;

  const program = gl.createProgram();
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, vertexShader));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, fragmentShader));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  // One leaf, drawn several times. The first two rows are its rim.
  const grid: number[] = [];
  for (let row = -2; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      const back = Math.max(row, 0) / rows;
      grid.push((column / columns - 0.5) * 17, back ** 1.5 * 6.5, row === -2 ? 1 : row === -1 ? 0 : -1);
    }
  }
  const triangles: number[] = [];
  for (let row = 0; row < rows + 2; row++) {
    if (row === 1) continue;
    for (let column = 0; column < columns; column++) {
      const at = row * (columns + 1) + column;
      triangles.push(at, at + 1, at + columns + 1, at + 1, at + columns + 2, at + columns + 1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(grid), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(triangles), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, "a_grid");
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 0, 0);

  const uniform = (name: string) => gl.getUniformLocation(program, name);
  const at = {
    leaf: uniform("u_leaf"),
    time: uniform("u_time"),
    open: uniform("u_open"),
    aspect: uniform("u_aspect"),
    narrow: uniform("u_narrow"),
  };
  gl.uniform3fv(uniform("u_dark"), token("--color-bg"));
  gl.uniform3fv(uniform("u_light"), token("--color-light"));
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(0, 0, 0, 0);

  return {
    draw(time, open) {
      const scale = Math.min(devicePixelRatio, 2);
      const width = Math.round(canvas.clientWidth * scale);
      const height = Math.round(canvas.clientHeight * scale);
      if (!width || !height) return;
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      const aspect = width / height;
      gl.uniform1f(at.time, time);
      gl.uniform1f(at.open, open);
      gl.uniform1f(at.aspect, aspect);
      gl.uniform1f(at.narrow, Math.min(Math.max((1.5 - aspect) / 0.7, 0), 1));
      for (let leaf = 0; leaf < leaves; leaf++) {
        gl.uniform1f(at.leaf, leaf);
        gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_SHORT, 0);
      }
    },
    destroy() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
