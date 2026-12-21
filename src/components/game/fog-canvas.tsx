"use client";

import { useEffect, useRef } from "react";

const FOG_VERTEX_SHADER = `
attribute vec2 a_pos;
varying vec2 v_uv;

void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FOG_FRAGMENT_SHADER = `
precision mediump float;

uniform float u_time;
uniform vec2 u_res;
varying vec2 v_uv;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amplitude = 0.5;
  for (int i = 0; i < 4; i++) {
    value += amplitude * noise(p);
    p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.13;
    amplitude *= 0.5;
  }
  return value;
}

vec3 fogPalette(float t) {
  vec3 deep = vec3(0.08, 0.16, 0.22);
  vec3 mid = vec3(0.36, 0.54, 0.64);
  vec3 light = vec3(0.72, 0.88, 0.96);
  vec3 color = mix(deep, mid, smoothstep(0.2, 0.58, t));
  return mix(color, light, smoothstep(0.62, 0.96, t));
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = vec2(uv.x * aspect, uv.y);

  // Три слоя fBm: разные масштабы, направления и скорости дрейфа.
  float far = fbm(p * 2.2 + vec2(u_time * 0.035, u_time * 0.010) + vec2(1.7, 4.2));
  float middle = fbm(p * 3.5 + vec2(-u_time * 0.055, u_time * 0.016) + vec2(8.1, 2.6));
  float near = fbm(p * 5.4 + vec2(u_time * 0.085, -u_time * 0.020) + vec2(3.4, 9.7));

  float body = far * 0.5 + middle * 0.32 + near * 0.18;
  float density = smoothstep(0.20, 0.58, body + (middle - 0.5) * 0.2);

  // Маска краёв ряда: туман тает у границ и не даёт жёсткой рамки.
  float dx = min(uv.x, 1.0 - uv.x);
  float dy = min(uv.y, 1.0 - uv.y);
  float edgeMask = smoothstep(0.0, 0.12, dx) * smoothstep(0.0, 0.17, dy);

  // Кромочный свет: холодный блик вдоль верхней и боковых кромок.
  float rim = (1.0 - smoothstep(0.0, 0.20, dy)) * 0.5
    + (1.0 - smoothstep(0.0, 0.14, dx)) * 0.3;
  rim *= smoothstep(0.0, 0.05, dx) * smoothstep(0.0, 0.05, dy)
    * smoothstep(0.0, 0.05, 1.0 - dy);

  float tone = clamp(density * 0.78 + near * 0.28 + rim * 0.22, 0.0, 1.0);
  vec3 color = fogPalette(tone) + rim * vec3(0.72, 0.88, 0.96) * 0.24;
  float alpha = clamp((0.10 + density * 0.62 + rim * 0.16) * edgeMask, 0.0, 0.88);

  // Premultiplied alpha: canvas по умолчанию смешивается с CSS-фоном ряда.
  gl_FragColor = vec4(color * alpha, alpha);
}
`;

const FOG_STATIC_TIME = 4.0;
const FOG_RESOLUTION_SCALE = 0.6;
const FOG_MAX_DPR = 2;
const FOG_TIME_WRAP = 3600;

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createFogProgram(gl: WebGLRenderingContext): WebGLProgram | null {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, FOG_VERTEX_SHADER);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, FOG_FRAGMENT_SHADER);
  if (!vertex || !fragment) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    return null;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertex);
    gl.deleteShader(fragment);
    return null;
  }
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  return program;
}

/**
 * Объёмный туман ряда дальнего боя: WebGL1-шейдер рисует три слоя fBm-шума
 * с маской краёв и кромочным светом. Без WebGL канвас остаётся прозрачным,
 * а под ним работают прежние CSS-полосы тумана.
 */
export function FogCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let gl: WebGLRenderingContext | null = null;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: true,
        preserveDrawingBuffer: false,
        powerPreference: "low-power",
      });
    } catch {
      gl = null;
    }
    if (!gl) return;

    const context = gl;
    const program = createFogProgram(context);
    if (!program) return;

    const buffer = context.createBuffer();
    const aPos = context.getAttribLocation(program, "a_pos");
    const uTime = context.getUniformLocation(program, "u_time");
    const uRes = context.getUniformLocation(program, "u_res");
    if (!buffer || aPos < 0 || !uTime || !uRes) {
      if (buffer) context.deleteBuffer(buffer);
      context.deleteProgram(program);
      return;
    }

    context.useProgram(program);
    context.bindBuffer(context.ARRAY_BUFFER, buffer);
    context.bufferData(
      context.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      context.STATIC_DRAW,
    );
    context.enableVertexAttribArray(aPos);
    context.vertexAttribPointer(aPos, 2, context.FLOAT, false, 0, 0);
    context.disable(context.DEPTH_TEST);
    context.disable(context.BLEND);
    context.disable(context.CULL_FACE);
    context.clearColor(0, 0, 0, 0);

    // Пока шейдер работает, прежние CSS-полосы тумана притухают; без атрибута они — запас.
    canvas.dataset.fogActive = "true";
    const onContextLost = () => {
      delete canvas.dataset.fogActive;
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reducedMotion = motionQuery.matches;
    let visible = !document.hidden;
    let disposed = false;
    let raf = 0;
    let lastFrame = 0;
    let elapsed = FOG_STATIC_TIME;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, FOG_MAX_DPR);
      const width = Math.max(
        1,
        Math.round(rect.width * FOG_RESOLUTION_SCALE * dpr),
      );
      const height = Math.max(
        1,
        Math.round(rect.height * FOG_RESOLUTION_SCALE * dpr),
      );
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      context.viewport(0, 0, width, height);
      context.uniform2f(uRes, width, height);
    };

    const draw = (time: number) => {
      if (context.isContextLost()) return;
      context.useProgram(program);
      context.bindBuffer(context.ARRAY_BUFFER, buffer);
      context.enableVertexAttribArray(aPos);
      context.vertexAttribPointer(aPos, 2, context.FLOAT, false, 0, 0);
      context.uniform1f(uTime, time);
      context.uniform2f(uRes, canvas.width, canvas.height);
      context.clear(context.COLOR_BUFFER_BIT);
      context.drawArrays(context.TRIANGLES, 0, 6);
    };

    const drawStatic = () => {
      resize();
      draw(FOG_STATIC_TIME);
    };

    const frame = (now: number) => {
      raf = 0;
      if (disposed || reducedMotion || !visible) return;
      if (!lastFrame) lastFrame = now;
      const delta = Math.min(0.05, Math.max(0, (now - lastFrame) / 1000));
      lastFrame = now;
      elapsed = (elapsed + delta) % FOG_TIME_WRAP;
      draw(elapsed);
      raf = window.requestAnimationFrame(frame);
    };

    const stop = () => {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
    };

    const start = () => {
      if (disposed) return;
      if (reducedMotion) {
        stop();
        drawStatic();
        return;
      }
      if (!visible || raf) return;
      lastFrame = 0;
      raf = window.requestAnimationFrame(frame);
    };

    const onResize = () => {
      resize();
      if (reducedMotion) draw(FOG_STATIC_TIME);
    };

    resize();
    draw(elapsed);

    const observer =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            resize();
            if (reducedMotion) draw(FOG_STATIC_TIME);
          })
        : null;
    if (observer) {
      observer.observe(canvas);
    } else {
      window.addEventListener("resize", onResize);
    }

    const onVisibilityChange = () => {
      visible = !document.hidden;
      if (visible) start();
      else stop();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    const onMotionChange = () => {
      reducedMotion = motionQuery.matches;
      stop();
      if (reducedMotion) draw(FOG_STATIC_TIME);
      else start();
    };
    if (typeof motionQuery.addEventListener === "function") {
      motionQuery.addEventListener("change", onMotionChange);
    } else {
      motionQuery.addListener(onMotionChange);
    }

    start();

    return () => {
      disposed = true;
      stop();
      if (observer) observer.disconnect();
      else window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (typeof motionQuery.removeEventListener === "function") {
        motionQuery.removeEventListener("change", onMotionChange);
      } else {
        motionQuery.removeListener(onMotionChange);
      }
      context.deleteBuffer(buffer);
      context.deleteProgram(program);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      delete canvas.dataset.fogActive;
    };
  }, []);

  return (
    <canvas ref={canvasRef} className="row-fog-canvas" aria-hidden="true" />
  );
}
