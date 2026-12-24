// A small WebGL painter for event days (rich devices only, see lib/fxQuality.js): up to a thousand or so particles in
// one draw call, and one soft backdrop. No library. It stops by itself when the tab is hidden, when the picture is
// gone, or when the device cannot keep up, and the page simply keeps the plain version underneath.
import { markSlow } from "@/lib/fxQuality";

export const GLOW = 0, SMOKE = 1, SPARK = 2, PAPER = 3, PETAL = 4, SHARD = 5, GLINT = 6, DROP = 7;
const MAX = 1500;
const STRIDE = 9; // x y size angle | r g b a | kind+glow
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (list) => list[(Math.random() * list.length) | 0];
const parsed = {};
export const rgb = (hex) => (parsed[hex] ??= [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));

const VERT = `attribute vec4 a; attribute vec4 c; attribute float k; uniform vec2 r; uniform float d;
varying vec4 vc; varying float vk; varying vec2 vr; varying float vs;
void main(){ vec2 p=a.xy/r*2.-1.; gl_Position=vec4(p.x,-p.y,0.,1.); gl_PointSize=a.z*d; vc=c; vk=k; vr=vec2(cos(a.w),sin(a.w)); vs=a.w; }`;
const FRAG = `precision mediump float; varying vec4 vc; varying float vk; varying vec2 vr; varying float vs;
float h(vec2 p){ p=fract(p*vec2(.3183,.3678)+.1); p*=17.; return fract(p.x*p.y*(p.x+p.y)); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 q=gl_PointCoord*2.-1.; vec2 p=vec2(q.x*vr.x+q.y*vr.y,-q.x*vr.y+q.y*vr.x); float d=length(q); vec3 col=vc.rgb; float a=0.; float add=0.;
 float k=floor(vk+.01);
 if(k<.5){ a=exp(-d*d*5.)*(1.-smoothstep(.8,1.,d)); add=1.; }
 else if(k<1.5){ float e=n(p*2.6+vs*3.)*.6+n(p*5.6-vs*2.)*.4; a=smoothstep(1.,.15,d+e*.55-.12); col*=.72+.42*smoothstep(.7,-.8,q.y)+e*.18; }
 else if(k<2.5){ a=exp(-(p.x*p.x*3.2+p.y*p.y*150.))+exp(-(p.x*p.x*9.+p.y*p.y*700.)); col=mix(col,vec3(1.),smoothstep(.5,0.,abs(p.x))*.6); add=1.; }
 else if(k<3.5){ float w=abs(cos(vs*2.7)); a=step(abs(p.x),.5)*step(abs(p.y),.12+.5*w); col*=.55+.6*w; col+=smoothstep(.12,0.,abs(p.y-p.x*.4))*.25*w; }
 else if(k<4.5){ float w=.25+.45*abs(cos(vs*1.7)); float m=1.-p.x*p.x; a=smoothstep(0.,.06,w*m*(1.-.25*p.x)-abs(p.y)); col*=.7+.45*m-.25*abs(p.y)/w; }
 else if(k<5.5){ float e=min(p.y+.45,min(.62-p.y*.9-p.x*1.3,.62-p.y*.9+p.x*1.1)); a=smoothstep(0.,.05,e)*(.35+.65*smoothstep(.16,0.,e)); col=mix(col,vec3(1.),smoothstep(.12,0.,e)); }
 else if(k<6.5){ a=exp(-abs(q.x*q.y)*90.)*exp(-d*d*4.)+exp(-d*d*40.); add=1.; }
 else { a=smoothstep(.62,.54,d)*.8; col=mix(col,vec3(1.),smoothstep(.35,0.,length(q-vec2(-.2,-.22)))*.9+smoothstep(.4,.6,d)*.35); }
 a*=vc.a; if(a<.004) discard; a=min(a,1.); vec3 o=col*a; gl_FragColor=vec4(o,mix(a,max(o.r,max(o.g,o.b)),add)); }`;

function program(gl, vs, fs) {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || "shader");
  return p;
}
// The canvas is made here and thrown away afterwards: a lost graphics context would show a broken white square.
function makeCanvas(host) {
  const canvas = host.ownerDocument.createElement("canvas");
  canvas.className = "fx-canvas";
  canvas.addEventListener("webglcontextlost", () => canvas.remove());
  host.append(canvas);
  return canvas;
}
const context = (canvas) => canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });

/** Calls frame(dt, t) until stopped; watches how long frames take. slow(level): 1 = do less, 2 = give up. */
function loop(frame, slow) {
  let raf = 0, last = 0, t = 0, sum = 0, n = 0, level = 0;
  const step = (now) => {
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    if (last && t > 0.7) { sum += now - last; n += 1; }
    last = now; t += dt;
    if (n === 36) { // about half a second
      const ms = sum / n; sum = n = 0;
      if (ms > (level ? 30 : 23)) { level += 1; slow(level); if (level > 1) return; }
    }
    if (frame(dt, t) !== false) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  const hide = () => { cancelAnimationFrame(raf); last = 0; sum = n = 0; if (!document.hidden) raf = requestAnimationFrame(step); };
  document.addEventListener("visibilitychange", hide);
  return () => { cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", hide); };
}
const free = (gl, canvas) => { canvas.remove(); gl?.getExtension("WEBGL_lose_context")?.loseContext(); };

/**
 * Particles in `host` (an element that fills the picture). play(e, dt, t) is called every frame and adds pieces with e.add({...}); returning false ends
 * the show once the last piece is gone. Positions are CSS pixels inside the canvas.
 */
export function startParticles(host, play) {
  const canvas = makeCanvas(host);
  const gl = context(canvas);
  if (!gl) { canvas.remove(); return () => {}; }
  let prog;
  try { prog = program(gl, VERT, FRAG); } catch { free(gl, canvas); return () => {}; }
  const at = (name) => gl.getAttribLocation(prog, name), un = (name) => gl.getUniformLocation(prog, name);
  const data = new Float32Array(MAX * STRIDE);
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  [["a", 4, 0], ["c", 4, 16], ["k", 1, 32]].forEach(([name, size, off]) => { gl.enableVertexAttribArray(at(name)); gl.vertexAttribPointer(at(name), size, gl.FLOAT, false, STRIDE * 4, off); });
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const uR = un("r"), uD = un("d");
  const e = {
    w: 0, h: 0, less: 1, list: [],
    /** x y vx vy, g gravity, drag, life, size [from, to], color, alpha, kind, spin, floor (bounces there), fade in */
    add(p) {
      if (e.list.length >= MAX || (e.less < 1 && Math.random() > e.less)) return;
      p.age = 0; p.vx ??= 0; p.vy ??= 0; p.angle ??= rand(0, 6.28); p.spin ??= 0; p.alpha ??= 1; p.c = typeof p.color === "string" ? rgb(p.color) : p.color;
      e.list.push(p);
    },
    /** centre of an element, in canvas pixels; at = [0…1, 0…1] inside it */
    spot(el, fx = 0.5, fy = 0.5) {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { x: (r.left + r.width * fx - e.box.left) * e.k, y: (r.top + r.height * fy - e.box.top) * e.k, w: r.width * e.k, h: r.height * e.k };
    },
  };
  let dpr = 1, ending = false;
  const size = () => {
    e.box = canvas.getBoundingClientRect();
    e.w = canvas.clientWidth; e.h = canvas.clientHeight; e.k = e.box.width ? e.w / e.box.width : 1;
    canvas.width = Math.round(e.w * dpr); canvas.height = Math.round(e.h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uR, e.w, e.h); gl.uniform1f(uD, dpr);
  };
  dpr = Math.min(window.devicePixelRatio || 1, 1.5);
  size();
  window.addEventListener("resize", size);
  let stop = () => {};
  const halt = loop((dt, t) => {
    if (!canvas.isConnected || gl.isContextLost()) return false;
    if (!ending && play(e, dt, t) === false) ending = true;
    let n = 0, m = 0;
    for (const p of e.list) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const f = Math.max(0, 1 - (p.drag || 0) * dt);
      p.vy += (p.g || 0) * dt; p.vx *= f; p.vy *= f;
      if (p.wind) p.vx += Math.sin(p.age * 3 + p.angle) * p.wind * dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.angle += p.spin * dt;
      if (p.floor && p.y > p.floor && p.vy > 0) { p.y = p.floor; p.vy *= -0.35; p.vx *= 0.7; p.spin *= 0.5; }
      e.list[m++] = p;
      const k = p.age / p.life, o = n * STRIDE;
      const s = p.size[0] + (p.size[1] - p.size[0]) * (p.kind === SMOKE ? 1 - (1 - k) * (1 - k) : k);
      const out = p.kind === SMOKE ? (1 - k) * Math.min(1, k * 9) : k > 0.6 ? (1 - k) / 0.4 : Math.min(1, k * 14);
      data[o] = p.x; data[o + 1] = p.y; data[o + 2] = p.kind === SPARK ? s * (0.5 + Math.min(1.6, Math.hypot(p.vx, p.vy) / 420)) : s;
      data[o + 3] = p.kind === SPARK ? Math.atan2(p.vy, p.vx) : p.angle;
      data[o + 4] = p.c[0]; data[o + 5] = p.c[1]; data[o + 6] = p.c[2]; data[o + 7] = p.alpha * out; data[o + 8] = p.kind;
      n += 1;
    }
    e.list.length = m;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (n) { gl.bufferSubData(gl.ARRAY_BUFFER, 0, data.subarray(0, n * STRIDE)); gl.drawArrays(gl.POINTS, 0, n); }
    if (ending && !n) { stop(); return false; }
  }, (level) => {
    if (level === 1) { e.less = 0.45; dpr = 1; size(); } else { markSlow(); canvas.style.opacity = 0; stop(); }
  });
  let stopped = false;
  stop = () => { if (stopped) return; stopped = true; halt(); window.removeEventListener("resize", size); free(gl, canvas); };
  return stop;
}

// ─── backdrop: one soft layer behind the drawing, painted at half size
const HEAD = `precision highp float; uniform vec2 r; uniform float t; uniform vec3 sun; uniform vec3 c0; uniform vec3 c1; uniform vec3 c2; uniform vec4 f0; uniform vec4 f1; uniform vec4 f2; uniform vec3 g0; uniform vec3 g1; uniform vec3 g2;
float h(vec2 p){ vec3 q=fract(vec3(p.xyx)*.1031); q+=dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){ vec2 u=vec2(gl_FragCoord.x,r.y-gl_FragCoord.y)/r.y; vec2 m=u-sun.xy; float d=length(m); vec3 col=vec3(0.); float a=0.;`;
// light needs some opacity of its own: browsers throw away colour whose alpha is 0
const TAIL = `col=min(col,vec3(1.)); a=clamp(max(a,max(col.r,max(col.g,col.b))),0.,1.); gl_FragColor=vec4(col,a); }`;
const BACKDROPS = {
  // clouds sliding over the moon, silver where it shines through
  moon: `float f=fbm(u*vec2(1.9,4.2)+vec2(t*.05,0.)+fbm(u*3.+t*.03)*.55); float c=smoothstep(.46,.86,f)*smoothstep(1.05,.35,u.y); float l=exp(-max(0.,d-sun.z)*3.4); float edge=smoothstep(.46,.6,f)*(1.-smoothstep(.6,.84,f));
    vec3 cl=mix(vec3(.09,.05,.17),vec3(.42,.25,.4),l)+edge*l*vec3(1.,.8,.52); a=c*.82; col=cl*a; col+=l*l*vec3(1.,.72,.4)*.3*(1.-c); a+=0.;`,
  // gas and dust between the stars
  nebula: `vec2 q=u*1.7+vec2(t*.012,-t*.008); float f=fbm(q+fbm(q*1.6+t*.02)*1.1), g=fbm(q*1.8-3.7); float k=smoothstep(.32,.92,f);
    col=c1*k*k*1.25+c0*pow(smoothstep(.4,.95,g),2.)*.8+vec3(.5,.7,1.)*pow(max(0.,f*g),3.)*1.8; col*=smoothstep(1.15,.25,u.y); a=0.;
    vec2 s=u*r.y/15.; vec2 id=floor(s); float w=h(id); if(w>.93){ vec2 o=vec2(h(id+3.),h(id+7.))-.5; float e=length(fract(s)-.5-o*.6); float tw=.55+.45*sin(t*(1.+w*4.)*2.+w*90.); col+=mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h(id+1.))*exp(-e*e*130.)*tw*1.3; }`,
  // low cloud over a town, lit from inside by every firework
  night: `float f=fbm(u*vec2(1.6,3.4)+vec2(t*.03,0.)); float c=smoothstep(.35,.9,f); vec3 L=vec3(0.);
    L+=g0*f0.z*exp(-length(u-f0.xy)*3.2); L+=g1*f1.z*exp(-length(u-f1.xy)*3.2); L+=g2*f2.z*exp(-length(u-f2.xy)*3.2); col=L*(.28+c*.95)+c2*.12*c*smoothstep(.1,.9,u.y); a=c*.12;`,
  // sun rays through thin cloud
  day: `float an=atan(m.y,m.x); float ray=n(vec2(an*7.,t*.16))*.55+n(vec2(an*17.+4.,-t*.22))*.45; ray=smoothstep(.36,.95,ray); float fall=exp(-d*1.75); col=sun3(ray,fall); float f=fbm(u*vec2(1.5,3.1)+vec2(t*.035,0.)); float c=smoothstep(.52,.9,f)*smoothstep(.75,.1,u.y)*.5; col+=vec3(1.)*c; a=c+ray*fall*.12;`,
  // rays above, glitter on the water below
  water: `float an=atan(m.y,m.x); float ray=smoothstep(.38,.95,n(vec2(an*8.,t*.15))*.6+n(vec2(an*19.,-t*.2))*.4); float top=1.-smoothstep(.835,.845,u.y); col=sun3(ray,exp(-d*1.9))*top; a=ray*exp(-d*1.9)*.1*top;
    if(u.y>.842){ float z=(u.y-.842)/.158; vec2 w=vec2((u.x-sun.x)*(9.-6.*z),z*26.); float g=n(w*vec2(3.,1.)+vec2(t*.9,t*1.6))*n(w*vec2(5.,1.7)-vec2(t*1.1,-t*.8)); g=smoothstep(.34,.62,g); float path=exp(-pow((u.x-sun.x)/(.12+z*.34),2.)); col+=vec3(1.,.96,.86)*g*(path*.95+.16); a+=g*.1; }`,
  // two lamps in haze
  beams: `vec2 A=f0.xy,B=f1.xy; vec2 pa=u-A,pb=u-B; float da=length(pa),db=length(pb); vec2 ta=normalize(f0.zw-A),tb=normalize(f1.zw-B); float ka=exp(-pow(acos(clamp(dot(pa/da,ta),-1.,1.))/.2,2.)),kb=exp(-pow(acos(clamp(dot(pb/db,tb),-1.,1.))/.2,2.));
    float z=.5+.9*fbm(u*4.+vec2(t*.12,-t*.05)); float on=smoothstep(0.,.8,t-.4); col=(g0*ka*exp(-da*1.5)+g1*kb*exp(-db*1.5))*z*on*.95+(g0*exp(-da*9.)+g1*exp(-db*9.))*on; a=0.;`,
};
const GLSL_SUN = "vec3 sun3(float k,float f){ return c0*(k*f*.42+f*f*.2); }\n";

/** look(t) → { sun: [x, y, radius], colors: [3 hex], lights: [[x, y, z, w], …], tints: [hex, …] } in units of the height. */
export function startBackdrop(host, kind, look) {
  const canvas = makeCanvas(host);
  const gl = context(canvas);
  if (!gl || !BACKDROPS[kind]) { canvas.remove(); return () => {}; }
  let prog;
  try { prog = program(gl, "attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }", HEAD.replace("void main", `${GLSL_SUN}void main`) + BACKDROPS[kind] + TAIL); } catch { free(gl, canvas); return () => {}; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const name of ["r", "t", "sun", "c0", "c1", "c2", "f0", "f1", "f2", "g0", "g1", "g2"]) u[name] = gl.getUniformLocation(prog, name);
  let scale = 0.5;
  const size = () => { canvas.width = Math.max(2, Math.round(canvas.clientWidth * scale)); canvas.height = Math.max(2, Math.round(canvas.clientHeight * scale)); gl.viewport(0, 0, canvas.width, canvas.height); };
  size();
  window.addEventListener("resize", size);
  let stopped = false, stop = () => {};
  const halt = loop((dt, t) => {
    if (!canvas.isConnected || gl.isContextLost()) return false;
    const v = look(t);
    gl.uniform2f(u.r, canvas.width, canvas.height); gl.uniform1f(u.t, t);
    gl.uniform3fv(u.sun, v.sun);
    v.colors.forEach((c, i) => gl.uniform3fv(u[`c${i}`], rgb(c)));
    v.lights?.forEach((l, i) => { gl.uniform4fv(u[`f${i}`], l); gl.uniform3fv(u[`g${i}`], rgb(v.tints[i])); });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }, (level) => { if (level === 1) { scale = 0.28; size(); } else { canvas.style.opacity = 0; stop(); } });
  stop = () => { if (stopped) return; stopped = true; halt(); window.removeEventListener("resize", size); free(gl, canvas); };
  return stop;
}
