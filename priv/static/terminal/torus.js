"use strict";
(() => {
  const { C } = Q;
  const TAU = Math.PI * 2;
  const R = 1.08,
    r = 0.4,
    SQUASH = 0.78;

  const persp = (fov, aspect, n, f) => {
    const t = 1 / Math.tan(fov / 2);
    return [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
  };
  const mul = (a, b) => {
    const o = new Array(16);
    for (let c = 0; c < 4; c++)
      for (let row = 0; row < 4; row++) {
        let s = 0;
        for (let k = 0; k < 4; k++) s += a[k * 4 + row] * b[c * 4 + k];
        o[c * 4 + row] = s;
      }
    return o;
  };
  const rotX = (t) => [1, 0, 0, 0, 0, Math.cos(t), Math.sin(t), 0, 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 0, 1];
  const rotY = (t) => [Math.cos(t), 0, -Math.sin(t), 0, 0, 1, 0, 0, Math.sin(t), 0, Math.cos(t), 0, 0, 0, 0, 1];
  const rotZ = (t) => [Math.cos(t), Math.sin(t), 0, 0, -Math.sin(t), Math.cos(t), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const trans = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];

  const VERT = `
precision highp float;
attribute float a_s;
attribute vec4 a_r;
uniform mat4 u_mvp;
uniform float u_t, u_kind, u_pulse, u_chaos, u_speed, u_dpr, u_R, u_r;
uniform vec3 u_colA, u_colB, u_colC;
varying vec3 v_col;
varying float v_a;
varying float v_kind;
const float TAU = 6.2831853;
vec3 torus(float u, float v, float rr) {
  return vec3((u_R + rr * cos(v)) * cos(u), (u_R + rr * cos(v)) * sin(u), rr * sin(v) * ${SQUASH.toFixed(2)});
}
void main() {
  float t = u_t * u_speed;
  v_kind = u_kind;
  vec3 p;
  if (u_kind < 0.5) {
    float u = TAU * (a_r.x + a_s * a_r.z) + t * (0.16 + 0.12 * a_r.w);
    float v = u * 2.5 + TAU * a_r.y + t * 0.33;
    float rr = u_r * (1.0 + 0.09 * sin(5.0 * u + 3.0 * v + t * 2.0) * (0.3 + u_chaos));
    rr *= 1.0 + u_pulse * 0.35 * a_r.w;
    p = torus(u, v, rr);
    p += u_chaos * 0.06 * vec3(sin(u * 13.0 + t * 7.0), cos(v * 11.0 + t * 5.0), sin(u * 7.0 - t * 9.0));
    float k = 0.5 + 0.5 * cos(v);
    v_col = mix(u_colB, u_colA, k);
    v_a = sin(3.14159 * a_s) * (0.07 + 0.2 * a_r.w);
  } else if (u_kind < 1.5) {
    float u = TAU * a_r.x + t * 0.05;
    vec3 base = torus(u, a_r.y * 6.0 - 3.0, u_r);
    float len = a_r.z * (1.0 + u_pulse * 1.4);
    vec3 dir = normalize(vec3(cos(u), sin(u), (a_r.y - 0.5) * 0.9));
    float curl = sin(a_s * 3.0 + t * 0.7 + a_r.w * 9.0) * 0.18 * a_s;
    p = base + dir * len * a_s + vec3(-sin(u), cos(u), 0.0) * curl;
    v_col = mix(u_colC, u_colA, a_s * 0.8);
    v_a = (1.0 - a_s) * (0.08 + 0.3 * a_r.w);
  } else {
    float u = TAU * a_r.x + t * (0.2 + 0.35 * a_r.w);
    float v = TAU * a_r.y + t * (0.6 + a_r.z);
    float rr = u_r * (0.92 + 0.5 * a_s * a_s + u_pulse * 0.6 * a_s);
    p = torus(u, v, rr);
    v_col = mix(u_colC, u_colB, a_s);
    v_a = 0.35 + 0.65 * a_r.w;
  }
  vec4 clip = u_mvp * vec4(p, 1.0);
  gl_Position = clip;
  gl_PointSize = (1.2 + 3.2 * a_r.w) * u_dpr * (3.4 / clip.w);
}`;

  const FRAG = `
precision mediump float;
uniform float u_gain;
uniform vec3 u_flash;
varying vec3 v_col;
varying float v_a;
varying float v_kind;
void main() {
  float a = v_a * u_gain;
  if (v_kind > 1.5) {
    float d = length(gl_PointCoord - 0.5);
    a *= smoothstep(0.5, 0.0, d);
  }
  gl_FragColor = vec4(v_col + u_flash, a);
}`;

  function torusPoint(u, v, t, speed) {
    const tt = t * speed;
    const rr = r;
    return [(R + rr * Math.cos(v)) * Math.cos(u), (R + rr * Math.cos(v)) * Math.sin(u), rr * Math.sin(v) * SQUASH, tt];
  }

  function project(mvp, p, w, h) {
    const x = mvp[0] * p[0] + mvp[4] * p[1] + mvp[8] * p[2] + mvp[12];
    const y = mvp[1] * p[0] + mvp[5] * p[1] + mvp[9] * p[2] + mvp[13];
    const cw = mvp[3] * p[0] + mvp[7] * p[1] + mvp[11] * p[2] + mvp[15];
    return [((x / cw) * 0.5 + 0.5) * w, (0.5 - (y / cw) * 0.5) * h, cw];
  }

  const PALETTE = {
    normal: { a: [1, 0.13, 0.26], b: [0.2, 0.85, 1], c: [0.85, 0.92, 1], speed: 1, chaos: 0, gain: 1 },
    moon: { a: [0.15, 1, 0.5], b: [0.3, 1, 0.95], c: [0.9, 1, 0.85], speed: 2.4, chaos: 0.2, gain: 1.2 },
    crash: { a: [1, 0.06, 0.12], b: [1, 0.45, 0.08], c: [1, 0.75, 0.6], speed: 1.6, chaos: 1, gain: 1.2 },
    margin: { a: [1, 0.05, 0.1], b: [1, 1, 1], c: [1, 0.4, 0.4], speed: 0.6, chaos: 0.6, gain: 1.3 },
    singularity: { a: [0.75, 0.5, 1], b: [1, 1, 1], c: [0.85, 0.75, 1], speed: 5, chaos: 0.4, gain: 1.4 },
    kick: { a: [1, 0.75, 0.2], b: [1, 0.2, 0.3], c: [1, 0.95, 0.8], speed: 1.4, chaos: 0.3, gain: 1.2 },
  };

  Q.initTorus = (opts = {}) => {
    const o = { strands: 950, fibres: 520, sparks: 5200, dots: 1600, maxDpr: 2, fps: 60, adaptive: false, gain: 1, ...opts };
    let c = Q.$("c-torus");
    const hud = Q.canvas("c-torus-hud", { maxDpr: o.maxDpr });
    let gl = c.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: true });
    let mvp = null,
      pulse = 0,
      flash = [0, 0, 0],
      spin = 0;
    const cur = { ...PALETTE.normal, a: [...PALETTE.normal.a], b: [...PALETTE.normal.b], c: [...PALETTE.normal.c] };

    Q.on("move", (pct) => {
      pulse = Math.min(1.4, pulse + Math.abs(pct) * 25);
      const col = pct >= 0 ? [0.1, 0.5, 0.2] : [0.6, 0.0, 0.05];
      const k = Math.min(1, Math.abs(pct) * 20);
      flash = col.map((x) => x * k);
    });
    Q.on("crowd", () => (pulse = Math.min(1.4, pulse + 0.25)));
    Q.on("mode", () => (pulse = 1.2));

    let draw3d = () => {};
    if (gl) {
      try {
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
        return s;
      };
      const prog = gl.createProgram();
      gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      const U = {};
      for (const n of ["u_mvp", "u_t", "u_kind", "u_pulse", "u_chaos", "u_speed", "u_dpr", "u_R", "u_r", "u_colA", "u_colB", "u_colC", "u_gain", "u_flash"])
        U[n] = gl.getUniformLocation(prog, n);
      const aS = gl.getAttribLocation(prog, "a_s");
      const aR = gl.getAttribLocation(prog, "a_r");

      const buffer = (data) => {
        const b = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
        return { b, n: data.length / 5, unit: 1 };
      };
      const lines = (count, segs, rnd) => {
        const out = [];
        for (let i = 0; i < count; i++) {
          const q = rnd();
          for (let j = 0; j < segs; j++) {
            out.push(j / segs, ...q, (j + 1) / segs, ...q);
          }
        }
        return out;
      };
      const strands = buffer(lines(o.strands, 46, () => [Math.random(), Math.random(), Q.rr(0.12, 0.55), Math.pow(Math.random(), 2)]));
      const fibres = buffer(lines(o.fibres, 8, () => [Math.random(), Math.random(), Q.rr(0.25, 1.15), Math.pow(Math.random(), 1.5)]));
      const sparkData = [];
      for (let i = 0; i < o.sparks; i++) sparkData.push(Math.random(), Math.random(), Math.random(), Math.random(), Math.pow(Math.random(), 3));
      const sparks = buffer(sparkData);

      strands.unit = 92;
      fibres.unit = 16;
      const share = (buf) => (o.adaptive ? Math.max(buf.unit, Math.round((buf.n * Q.quality) / buf.unit) * buf.unit) : buf.n);
      const bind = (buf) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, buf.b);
        gl.enableVertexAttribArray(aS);
        gl.vertexAttribPointer(aS, 1, gl.FLOAT, false, 20, 0);
        gl.enableVertexAttribArray(aR);
        gl.vertexAttribPointer(aR, 4, gl.FLOAT, false, 20, 4);
      };

      gl.enable(gl.BLEND);
      gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE);
      gl.disable(gl.DEPTH_TEST);

      draw3d = (t, w, h, dpr) => {
        const pw = Math.round(w * dpr),
          ph = Math.round(h * dpr);
        if (c.width !== pw || c.height !== ph) {
          c.width = pw;
          c.height = ph;
        }
        gl.viewport(0, 0, pw, ph);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniformMatrix4fv(U.u_mvp, false, new Float32Array(mvp));
        gl.uniform1f(U.u_t, t);
        gl.uniform1f(U.u_pulse, pulse);
        gl.uniform1f(U.u_chaos, cur.chaos);
        gl.uniform1f(U.u_speed, cur.speed);
        gl.uniform1f(U.u_dpr, dpr);
        gl.uniform1f(U.u_R, R * (1 + 0.025 * Math.sin(t * 1.7) + pulse * 0.06));
        gl.uniform1f(U.u_r, r);
        gl.uniform3fv(U.u_colA, cur.a);
        gl.uniform3fv(U.u_colB, cur.b);
        gl.uniform3fv(U.u_colC, cur.c);
        gl.uniform3fv(U.u_flash, flash);
        const gain = o.gain * cur.gain * (Q.m.mode === "margin" ? (Math.sin(t * 12) > 0 ? 1.4 : 0.5) : 1);
        gl.uniform1f(U.u_gain, gain);
        gl.uniform1f(U.u_kind, 0);
        bind(strands);
        gl.drawArrays(gl.LINES, 0, share(strands));
        gl.uniform1f(U.u_kind, 1);
        bind(fibres);
        gl.drawArrays(gl.LINES, 0, share(fibres));
        gl.uniform1f(U.u_kind, 2);
        bind(sparks);
        gl.drawArrays(gl.POINTS, 0, share(sparks));
      };
      } catch (e) {
        console.warn("WebGL torus unavailable, using 2D", e);
        const fresh = c.cloneNode();
        c.replaceWith(fresh);
        c = fresh;
        gl = null;
        draw3d = () => {};
      }
    }

    const CALLOUTS = [
      ["SIGNAL #48242 · CROW 5M · UP CHEAP +2.9¢", C.amber],
      ["WHALE · MARTIAN PENSION FUND · 4.1M mL", C.cyan],
      ["ARB WINDOW · T−0.0003s · RETROACTIVE", C.magenta],
      ["FAIR-P SCAN · ETH 5M · UP FAIR 0.35", C.green],
      ["PARADOX RISK · LOW · GRANDFATHER OK", C.violet],
      ["SPOOF DETECTED · SEAT K14 · IGNORED", C.red],
      ["NEURAL LACE · CONVICTION +4.2σ", C.cyan],
      ["DARK POOL ICEBERG · 900K mL · BID", C.amber],
    ];
    const anchors = [
      { u: 0.4, v: 0.3, side: 1, y: 0.3, i: 0 },
      { u: 2.6, v: 1.8, side: -1, y: 0.27, i: 1 },
      { u: 4.4, v: 0.1, side: 1, y: 0.76, i: 2 },
    ];
    let nextSwap = 0;

    function drawHud(t) {
      const { ctx, w, h } = hud;
      ctx.clearRect(0, 0, w, h);
      const acc = Q.acc();
      const cx = w / 2,
        cy = h / 2,
        base = Math.min(w, h);

      if (ctx.createConicGradient) {
        const g = ctx.createConicGradient(t * 0.9, cx, cy);
        g.addColorStop(0, Q.rgba(acc, 0.16));
        g.addColorStop(0.08, Q.rgba(acc, 0));
        g.addColorStop(1, Q.rgba(acc, 0));
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(cx, cy, base * 0.48, 0, TAU);
        ctx.fill();
      }

      const rr = base * 0.47;
      ctx.strokeStyle = Q.rgba(acc, 0.35);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < 120; i++) {
        const a = (i / 120) * TAU + t * 0.04;
        const len = i % 10 === 0 ? 10 : i % 5 === 0 ? 6 : 3;
        ctx.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        ctx.lineTo(cx + Math.cos(a) * (rr - len), cy + Math.sin(a) * (rr - len));
      }
      ctx.stroke();
      ctx.font = "600 9px 'JetBrains Mono', monospace";
      ctx.fillStyle = Q.rgba(acc, 0.55);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU + t * 0.04;
        ctx.fillText(Q.pad(i * 30, 3), cx + Math.cos(a) * (rr + 11), cy + Math.sin(a) * (rr + 11));
      }
      ctx.setLineDash([2, 7]);
      ctx.strokeStyle = Q.rgba(C.red, 0.45);
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.4, -t * 0.2, -t * 0.2 + TAU * 0.8);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = Q.rgba(acc, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.4, t * 0.5, t * 0.5 + 0.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, base * 0.4, t * 0.5 + Math.PI, t * 0.5 + Math.PI + 0.25);
      ctx.stroke();

      ctx.lineWidth = 1;
      ctx.strokeStyle = Q.rgba(acc, 0.22);
      ctx.beginPath();
      ctx.moveTo(0, cy);
      ctx.lineTo(cx - base * 0.49, cy);
      ctx.moveTo(cx + base * 0.49, cy);
      ctx.lineTo(w, cy);
      ctx.moveTo(cx, 0);
      ctx.lineTo(cx, cy - base * 0.49);
      ctx.moveTo(cx, cy + base * 0.49);
      ctx.lineTo(cx, h);
      ctx.stroke();

      ctx.fillStyle = Q.rgba(C.dim, 0.9);
      ctx.textAlign = "left";
      ctx.font = "600 9px 'JetBrains Mono', monospace";
      for (let i = -3; i <= 3; i++) {
        const y = cy - (i / 3) * h * 0.36;
        ctx.fillRect(8, y, i === 0 ? 14 : 7, 1);
        ctx.fillText((i > 0 ? "+" : i < 0 ? "−" : " ") + Math.abs(i) + "σ", 26, y);
      }

      if (mvp) {
        ctx.strokeStyle = Q.rgba(C.violet, 0.4);
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        for (let i = 0; i <= 96; i++) {
          const a = (i / 96) * TAU;
          const p = project(mvp, [Math.cos(a) * 2.0, Math.sin(a) * 2.0, 0], w, h);
          if (i) ctx.lineTo(p[0], p[1]);
          else ctx.moveTo(p[0], p[1]);
        }
        ctx.stroke();
        ctx.setLineDash([]);
        for (let k = 0; k < 3; k++) {
          const a = t * (0.3 + k * 0.17) + k * 2;
          const p = project(mvp, [Math.cos(a) * 2.0, Math.sin(a) * 2.0, 0], w, h);
          ctx.fillStyle = [C.amber, C.cyan, C.magenta][k];
          ctx.shadowColor = ctx.fillStyle;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p[0], p[1], 3, 0, TAU);
          ctx.fill();
          ctx.shadowBlur = 0;
        }

        if (t > nextSwap) {
          nextSwap = t + 3.5;
          const a = anchors[(Math.random() * anchors.length) | 0];
          const used = anchors.map((x) => x.i);
          let i = a.i;
          while (used.includes(i)) i = (Math.random() * CALLOUTS.length) | 0;
          a.i = i;
        }
        ctx.font = "700 9px 'JetBrains Mono', monospace";
        ctx.textBaseline = "middle";
        for (const a of anchors) {
          const pt = torusPoint(a.u, a.v, t, 1);
          const p = project(mvp, pt, w, h);
          const [label, col] = CALLOUTS[a.i];
          const lx = a.side > 0 ? w * 0.99 : w * 0.02;
          const ly = h * a.y;
          const tw = ctx.measureText(label).width + 14;
          const bx = a.side > 0 ? lx - tw : lx;
          ctx.strokeStyle = Q.rgba(col, 0.8);
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p[0], p[1]);
          const elbow = a.side > 0 ? bx - 14 : bx + tw + 14;
          ctx.lineTo(elbow, ly);
          ctx.lineTo(a.side > 0 ? bx : bx + tw, ly);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.arc(p[0], p[1], 2.5 + Math.sin(t * 6) * 1, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = col;
          ctx.beginPath();
          ctx.arc(p[0], p[1], 7 + ((t * 10) % 8), 0, TAU);
          ctx.stroke();
          ctx.fillStyle = "rgba(2,6,12,0.82)";
          ctx.fillRect(bx, ly - 9, tw, 18);
          ctx.strokeRect(bx + 0.5, ly - 8.5, tw - 1, 17);
          ctx.fillStyle = col;
          ctx.textAlign = "left";
          ctx.fillText(label, bx + 7, ly + 0.5);
        }
      }
    }

    let fallback = null;
    if (!gl) {
      const pts = [];
      for (let i = 0; i < o.dots; i++) pts.push([Math.random() * TAU, Math.random() * TAU, Math.random()]);
      fallback = { ctx: c.getContext("2d"), pts };
    }

    Q.every(o.fps, (t, dt) => {
      const w = hud.w,
        h = hud.h,
        dpr = Math.min(window.devicePixelRatio || 1, o.maxDpr);
      const target = PALETTE[Q.m.mode] || PALETTE.normal;
      const k = Math.min(1, dt * 3);
      for (const key of ["a", "b", "c"]) for (let i = 0; i < 3; i++) cur[key][i] += (target[key][i] - cur[key][i]) * k;
      cur.speed += (target.speed - cur.speed) * k;
      cur.chaos += (target.chaos - cur.chaos) * k;
      cur.gain += (target.gain - cur.gain) * k;
      pulse *= Math.exp(-dt * 2.2);
      flash = flash.map((x) => x * Math.exp(-dt * 3));
      spin += dt * 0.12 * cur.speed;

      const aspect = w / h;
      const fov = 0.72;
      const dist = 1.85 / (0.86 * Math.tan(fov / 2) * Math.min(aspect, 1.55));
      const tilt = 1.02 + Math.sin(t * 0.21) * 0.08;
      mvp = mul(persp(fov, aspect, 0.1, 50), mul(trans(0, 0, -Math.max(3.1, dist)), mul(rotX(-tilt), mul(rotY(Math.sin(t * 0.33) * 0.12), rotZ(spin)))));

      if (gl) draw3d(t, w, h, dpr);
      else if (fallback) {
        const fc = fallback.ctx;
        c.width = w * dpr;
        c.height = h * dpr;
        fc.setTransform(dpr, 0, 0, dpr, 0, 0);
        fc.globalCompositeOperation = "lighter";
        for (const p of fallback.pts) {
          const u = p[0] + t * 0.2,
            v = p[1] + t * 0.5;
          const q = project(mvp, [(R + r * Math.cos(v)) * Math.cos(u), (R + r * Math.cos(v)) * Math.sin(u), r * Math.sin(v) * SQUASH], w, h);
          fc.fillStyle = Math.cos(v) > 0 ? "rgba(255,40,70,0.5)" : "rgba(56,232,255,0.5)";
          fc.fillRect(q[0], q[1], 1.6, 1.6);
        }
      }
      drawHud(t);
      Q.torusSpin = ((spin * 180) / Math.PI) % 360;
      Q.torusPulse = pulse;
    }, hud.c);
  };
})();
