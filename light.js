// Light: a sun with real shadows, a sky, living water, and the finishing of the picture (soft corners, glow, colour).
const VS2 = `#version 300 es
out vec2 v; void main(){ v=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(v*2.-1.,1.,1.); }`;
const HEAD = `#version 300 es
precision highp float; in vec2 v; out vec4 o;`;
const SKY = HEAD + `uniform mat3 R; uniform vec2 f; uniform vec3 sun, lum; uniform vec2 fade; uniform float t;
float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n(vec2 p){ vec2 i=floor(p),q=fract(p); q=q*q*(3.-2.*q); return mix(mix(h(i),h(i+vec2(1,0)),q.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),q.x),q.y); }
float cl(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*n(p); p=p*2.03+7.1; a*=.5; } return s; }
void main(){ vec3 d=normalize(R*vec3((v*2.-1.)*f,-1.)); float y=max(d.y,0.); vec3 c=mix(vec3(.60,.83,.98),vec3(.20,.50,.90),pow(smoothstep(0.,.75,y),.62));
  float s=max(dot(d,sun),0.); c+=vec3(1.,.82,.5)*(pow(s,400.)*1.2+pow(s,24.)*.16);
  if(d.y>.015){ vec2 p=d.xz/(d.y+.14)*1.15+t*.008; float a=smoothstep(.47,.66,cl(p)),b=cl(p+sun.xz*.16); c=mix(c,mix(vec3(1.02,1.,.97),vec3(.74,.82,.92),smoothstep(.42,.80,b)),a*smoothstep(.015,.16,d.y)*.92); }
  o=vec4(mix(c*lum,vec3(fade.x),fade.y),1.); }`;
const AO = HEAD + `uniform highp sampler2D dep; uniform vec2 px, f; uniform vec2 nf; uniform float rad;
float z(vec2 u){ float d=texture(dep,u).r*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
vec3 P(vec2 u){ float q=z(u); return vec3((u*2.-1.)*f*q,-q); }
void main(){ vec3 p=P(v); if(p.z<-60.){ o=vec4(1.); return; } vec3 a=P(v+vec2(px.x,0.))-p,a2=p-P(v-vec2(px.x,0.)),b=P(v+vec2(0.,px.y))-p,b2=p-P(v-vec2(0.,px.y)); if(abs(a2.z)<abs(a.z))a=a2; if(abs(b2.z)<abs(b.z))b=b2; vec3 n=normalize(cross(a,b));
  float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,s=0.; for(int i=0;i<14;i++){ float k=(float(i)+.5)/14.,w=g+float(i)*2.39996; vec2 u=v+vec2(cos(w),sin(w))*rad*sqrt(k)/f/-p.z*.5; vec3 e=P(u)-p; float d=length(e); s+=max(dot(e,n)/(d+.001)-.12,0.)*smoothstep(rad*1.7,rad*.3,d); }
  o=vec4(vec3(clamp(1.-s/14.*2.1,0.,1.)),1.); }`;
const DOWN = HEAD + `uniform sampler2D a; uniform vec2 px; uniform float cut; void main(){ vec3 c=vec3(0.); for(int i=0;i<4;i++) c+=texture(a,v+px*(vec2(i&1,i>>1)*2.-1.)).rgb*.25; float l=max(c.r,max(c.g,c.b)); o=vec4(c*(cut>0.?smoothstep(cut,1.15,l):1.),1.); }`;
const BLUR = HEAD + `uniform sampler2D a; uniform vec2 px; void main(){ vec4 c=texture(a,v)*.227; c+=(texture(a,v+px*1.385)+texture(a,v-px*1.385))*.316; c+=(texture(a,v+px*3.231)+texture(a,v-px*3.231))*.0703; o=c; }`;
const END = HEAD + `uniform sampler2D a, ao, glow, soft; uniform highp sampler2D dep; uniform vec2 nf, px; uniform vec3 focus; uniform vec4 mood;
float z(vec2 u){ float d=texture(dep,u).r*2.-1.; return 2.*nf.x*nf.y/(nf.y+nf.x-d*(nf.y-nf.x)); }
void main(){ float q=z(v),w=0.,s=0.; for(int i=0;i<9;i++){ vec2 u=v+vec2(i%3-1,i/3-1)*px*2.; float e=exp(-abs(z(u)-q)*3.); s+=texture(ao,u).r*e; w+=e; } float k=mix(1.,s/w,mood.x);
  vec3 c=texture(a,v).rgb; float far=smoothstep(focus.y,focus.z,abs(q-focus.x)); c=mix(c,texture(soft,v).rgb,far*mood.z); c*=mix(vec3(.62,.62,.78),vec3(1.),k)*mix(.75,1.,k); c+=texture(glow,v).rgb*mood.y;
  c=c/(1.+max(c-.82,0.)*.75); c=mix(c,c*c*(3.-2.*c),.30); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.13); c+=mix(vec3(-.008,.0,.022),vec3(.012,.008,-.010),smoothstep(.2,.8,l)); vec2 e=v-.5; c*=1.-dot(e,e)*mood.w; o=vec4(c,1.); }`;
const CAST_FS = `#version 300 es
precision highp float; precision highp usampler2D; centroid in vec2 uv; flat in float pal; flat in float al; uniform usampler2D bg, atlas, obj;
void main(){ if(pal<-1.5&&pal>-2.5) discard; if(pal<-9.||pal<-2.5) return; ivec2 q=ivec2(floor(uv)); uint i=pal<-.5?texelFetch(atlas,q,0).r:pal<15.5?texelFetch(bg,q,0).r:texelFetch(obj,q,0).r; if(i==0u) discard; }`;
// blades of grass, in the colours of the very square they grow on
const BLADE = `#version 300 es
layout(location=0) in vec2 p; layout(location=1) in vec4 at; layout(location=2) in vec4 k; uniform mat4 M; uniform vec3 eye; uniform float clock; uniform vec3 hero; out float y; out vec3 w; flat out float idx; flat out float tone; out float dist;
void main(){ float away=distance(at.xz,eye.xz),a=k.x,h=at.w*clamp((1.-smoothstep(7.,26.,away)-k.w)*6.,0.,1.); vec2 d=vec2(cos(a),sin(a)); float s=p.y*p.y,wind=sin(at.x*.9+at.z*.6+clock*1.7)*.5+sin(at.x*2.3+clock*3.1)*.2; vec3 q=at.xyz+vec3(d.x*p.x*.032,p.y*h,d.y*p.x*.032)+vec3(-d.y,0.,d.x)*s*h*.45+vec3(.10,0.,.04)*wind*s*h*2.; vec2 f=q.xz-hero.xz; float r=length(f); if(r<.5){ q.y=mix(at.y+p.y*h*.35,q.y,r/.5); } y=p.y; w=at.xyz; idx=k.y; tone=k.z; dist=length(q-eye); gl_Position=M*vec4(q,1.); }`;
const BLADE_FS = `#version 300 es
precision highp float; in float y; in vec3 w; flat in float idx; flat in float tone; in float dist; out vec4 o; uniform sampler2D colors; uniform vec3 sky, sun; uniform vec2 fog, fade; uniform float bright; uniform mat4 L; uniform highp sampler2DShadow shade;
void main(){ vec3 c=texelFetch(colors,ivec2(int(idx),0),0).rgb; c*=c; float g=clamp((c.g-max(c.r,c.b*.9))*2.6,0.,1.); c=mix(c,vec3(c.r*.92+c.g*.06,c.g*.93,c.b*.42),g*.85); vec3 u=(L*vec4(w+vec3(0.,.1,0.),1.)).xyz*.5+.5; float s=texture(shade,vec3(u.xy,u.z-.001)); if(any(lessThan(u.xy,vec2(0.)))||any(greaterThan(u.xy,vec2(1.)))) s=1.;
  c*=(vec3(.30,.37,.47)+vec3(1.17,1.05,.72)*bright*s*.78)*mix(.62,1.38,y)*tone; c=sqrt(c); c=mix(c,sky,clamp((dist-fog.x)/(fog.y-fog.x),0.,1.)); o=vec4(mix(c,vec3(fade.x),fade.y),1.); }`;
export const SUN = (() => { const d = [-.62, .72, .34], l = Math.hypot(...d); return d.map(v => v / l); })();
const SIZE = 2048;
export class Light {
  constructor(gl, compile, VS) { this.gl = gl; this.list = []; this.L = new Float32Array(16); this.level = 0; this.slow = 16; this.calm = 0; this.seenAt = 0; try { this.make(gl, compile, VS); } catch (e) { console.warn(e); this.plain(); } }
  plain() { this.level = 4; this.fixed = true; }      // the plain picture, as on a device that cannot do more
  make(gl, compile, VS) {
    const prog = (v, f) => { const P = gl.createProgram(); gl.attachShader(P, compile(gl.VERTEX_SHADER, v)); gl.attachShader(P, compile(gl.FRAGMENT_SHADER, f)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(P)); const u = {}, n = gl.getProgramParameter(P, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(P, i); u[a.name] = gl.getUniformLocation(P, a.name); } return { P, u }; };
    this.cast = prog(VS, CAST_FS); this.sky = prog(VS2, SKY); this.ao = prog(VS2, AO); this.down = prog(VS2, DOWN); this.blur = prog(VS2, BLUR); this.end = prog(VS2, END); this.blade = prog(BLADE, BLADE_FS); this.none = gl.createVertexArray();
    gl.useProgram(this.cast.P); gl.uniform1i(this.cast.u.bg, 0); gl.uniform1i(this.cast.u.atlas, 1); gl.uniform1i(this.cast.u.obj, 2);
    this.map = gl.createTexture(); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, SIZE, SIZE); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.mapF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.mapF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.map, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  // where there is water, one picture per map
  water({ W, H, beh }) { const gl = this.gl, t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); const d = new Uint8Array(W * H); if (beh) for (let i = 0; i < d.length; i++) d[i] = beh[i] >= 0x10 && beh[i] <= 0x1b ? 255 : 0; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, d); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); return { t, W, H }; }
  ground(map) { if (this.of !== map) { this.of = map; if (this.wet) this.gl.deleteTexture(this.wet.t); this.wet = this.water(map); } this.pool(this.wet, 0, 0); }
  pool(w, dx, dz) { const gl = this.gl; gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, w.t); gl.uniform4f(this.at, dx, dz, w.W, w.H); }
  // everything drawn in the last picture, seen from the sun
  shadows(x, y, z, half, bindings) {
    const gl = this.gl, s = SUN, r = [s[2], 0, -s[0]], rl = Math.hypot(...r), R = r.map(v => v / rl), U = [s[1] * R[2] - s[2] * R[1], s[2] * R[0] - s[0] * R[2], s[0] * R[1] - s[1] * R[0]], g = 2 * half / SIZE, D = (a) => a[0] * x + a[1] * y + a[2] * z, cx = Math.round(D(R) / g) * g, cy = Math.round(D(U) / g) * g, cz = D(s), dz = 60;
    this.L.set([R[0] / half, U[0] / half, -s[0] / dz, 0, R[1] / half, U[1] / half, -s[1] / dz, 0, R[2] / half, U[2] / half, -s[2] / dz, 0, -cx / half, -cy / half, cz / dz, 1]);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.mapF); gl.viewport(0, 0, SIZE, SIZE); gl.clear(gl.DEPTH_BUFFER_BIT); gl.useProgram(this.cast.P); gl.uniformMatrix4fv(this.cast.u.M, false, this.L); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3);
    gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, null); let last = null;
    for (const d of this.list) { if (d.at !== last) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, d.at); last = d.at; } gl.uniform2f(this.cast.u.spin, d.sx, d.sy); gl.uniform4f(this.cast.u.move, ...d.mv); gl.bindVertexArray(d.a); d.n ? gl.drawElementsInstanced(gl.TRIANGLES, d.c, gl.UNSIGNED_INT, 0, d.n) : gl.drawElements(gl.TRIANGLES, d.c, gl.UNSIGNED_INT, 0); }
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.enable(gl.BLEND); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, bindings[1]);
  }
  size(W, H) {
    const top = [1500, 1150, 900, 760][this.level], k = Math.min(1, top / Math.max(W, H)); this.out = [W, H]; W = Math.round(W * k); H = Math.round(H * k); if (this.W === W && this.H === H) return; const gl = this.gl; this.W = W; this.H = H; for (const t of this.all ?? []) gl.deleteTexture(t); for (const f of this.frames ?? []) gl.deleteFramebuffer(f); for (const b of this.stores ?? []) gl.deleteRenderbuffer(b); this.all = []; this.frames = []; this.stores = [];
    const target = (w, h, fmt = gl.RGBA8, depth) => { const t = gl.createTexture(), f = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); this.all.push(t); this.frames.push(f);
      let d = null; if (depth) { d = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, w, h); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST]]) gl.texParameteri(gl.TEXTURE_2D, k, v); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); this.all.push(d); } return { t, f, d, w, h }; };
    this.pic = target(W, H, gl.RGBA8, true); this.occ = target(W >> 1, H >> 1); this.s1 = [target(W >> 2, H >> 2), target(W >> 2, H >> 2)]; this.g1 = [target(W >> 2, H >> 2), target(W >> 2, H >> 2)];
    const many = Math.min(4, gl.getParameter(gl.MAX_SAMPLES)); this.ms = gl.createFramebuffer(); this.frames.push(this.ms); gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); for (const [a, f] of [[gl.COLOR_ATTACHMENT0, gl.RGBA8], [gl.DEPTH_ATTACHMENT, gl.DEPTH_COMPONENT24]]) { const b = gl.createRenderbuffer(); this.stores.push(b); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, many, f, W, H); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, a, gl.RENDERBUFFER, b); } if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) this.plain();
  }
  // the blades of one square, always the same ones: place, height, turn, colour, tone, rank
  blades(g, k) { const c = g.cells, x = c[k], z = c[k + 1], h = c[k + 2] + g.dy, p = g.pics[c[k + 3]], out = []; let s = (x * 73856093 ^ z * 19349663) & 0x7fffffff; const R = () => (s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff; R(); R();
    for (let n = 0; n < 46; n++) { const u = R(), v = R(), t = R() * R(), a = R() * 6.283, o = R(), q = p[(v * 16 | 0) * 16 + (u * 16 | 0)]; if (q && q < (g.only ?? 208)) out.push(x + u + g.dx, h, z + v + g.dz, .07 + t * .17, a, q, .84 + o * .32, n / 46); } return Float32Array.from(out); }
  lawn(groups) { const gl = this.gl; if (this.level > 3) return; if (!this.lawnA) { this.lawnA = gl.createVertexArray(); gl.bindVertexArray(this.lawnA); const t = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, t); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, 0, 1, 0, -.7, .5, -.7, .5, 1, 0, .7, .5, -.7, .5, .7, .5, 0, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      this.lawnB = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lawnB); for (const l of [1, 2]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16 - 16); gl.vertexAttribDivisor(l, 1); } gl.bindVertexArray(null); }
    this.near = ''; this.sod = new Map(); for (const g of groups ?? []) { const c = g.cells; if (c) for (let k = 0; k < c.length; k += 4) { const x = c[k] + g.dx, z = c[k + 1] + g.dz; if (!g.mine || g.mine(x + .5, z + .5)) this.sod.set(x + ',' + z, { g, k, b: null }); } } }
  grass(v) { const gl = this.gl; if (!this.sod?.size || !v.on || this.level > 2) return; const X = Math.floor(v.cx), Z = Math.floor(v.cz), key = [X, Z, Math.round(v.sy * 6), Math.round(v.cy * 6)].join();
    if (key !== this.near) { this.near = key; const out = []; let many = 0; for (let z = Z - 25; z <= Z + 25; z++) for (let x = X - 25; x <= X + 25; x++) { const dx = x + .5 - v.cx, dz = z + .5 - v.cz, far = Math.hypot(dx, dz); if (far > 25 || -(dx * v.sy + dz * v.cy) < -2.5) continue; const c = this.sod.get(x + ',' + z); if (!c) continue; c.b ??= this.blades(c.g, c.k); const e = Math.min(1, Math.max(0, (far - 2 - 7) / 19)), lim = 1 - e * e * (3 - 2 * e); let n = c.b.length / 8; while (n && c.b[n * 8 - 1] > lim) n--; if (n) { out.push(c.b.subarray(0, n * 8)); many += n; } }
      const all = new Float32Array(many * 8); let at = 0; for (const a of out) { all.set(a, at); at += a.length; } this.count = many; gl.bindBuffer(gl.ARRAY_BUFFER, this.lawnB); gl.bufferData(gl.ARRAY_BUFFER, all, gl.DYNAMIC_DRAW); }
    if (!this.count) return; const { P, u } = this.blade; gl.useProgram(P); gl.uniformMatrix4fv(u.M, false, v.M); gl.uniform3f(u.eye, ...v.eye); gl.uniform3f(u.hero, ...v.hero); gl.uniform3f(u.sky, ...v.sky); gl.uniform2f(u.fog, ...v.fog); gl.uniform2f(u.fade, ...v.fade); gl.uniform1f(u.bright, v.bright); gl.uniform1f(u.clock, performance.now() / 1000 % 9000); gl.uniformMatrix4fv(u.L, false, this.L); gl.uniform1i(u.colors, 3); gl.uniform1i(u.shade, 4); gl.bindVertexArray(this.lawnA); gl.drawArraysInstanced(gl.TRIANGLES, 0, 9, this.count); }
  // a phone that cannot keep up gets a lighter picture, one step at a time: fewer pixels, no soft corners, no blades, and at last the plain picture.
  // where fewer pixels change nothing (a phone saving its battery shows 30 pictures a second whatever they hold), the full picture comes back
  ease(now) { const d = now - this.seenAt; this.seenAt = now; if (this.fixed || d > 400) return; this.slow = this.slow * .97 + d * .03; this.calm = d > 24 ? this.calm + 1 : Math.max(0, this.calm - .5); if (this.calm < 70 || this.slow < 23) return;
    this.first ??= this.slow; if (this.level === 2 && this.slow > this.first * .85) { this.level = 0; this.fixed = true; return; } this.calm = 0; if (++this.level > 3) this.plain(); }
  begin() { this.list = []; this.gl.bindFramebuffer(this.gl.FRAMEBUFFER, this.ms); }
  pass(p, to, set, ...tex) { const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, to ? to.f : null); gl.viewport(0, 0, ...(to ? [to.w, to.h] : this.out)); gl.useProgram(p.P); tex.forEach(([n, t], i) => { gl.activeTexture(gl.TEXTURE6 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(p.u[n], 6 + i); }); set(p.u); gl.drawArrays(gl.TRIANGLES, 0, 3); }
  heaven(R, f, lum, fade) { const gl = this.gl; gl.useProgram(this.sky.P); gl.bindVertexArray(this.none); gl.depthMask(false); gl.disable(gl.DEPTH_TEST); gl.uniformMatrix3fv(this.sky.u.R, false, R); gl.uniform2f(this.sky.u.f, ...f); gl.uniform3f(this.sky.u.sun, ...SUN); gl.uniform3f(this.sky.u.lum, ...lum); gl.uniform2f(this.sky.u.fade, ...fade); gl.uniform1f(this.sky.u.t, performance.now() / 1000 % 9000); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); }
  finish(nf, f, focus, mood) {
    const gl = this.gl, { W, H, pic } = this; gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, pic.f); gl.blitFramebuffer(0, 0, W, H, 0, 0, W, H, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindVertexArray(this.none); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(false);
    const rich = this.level < 2; if (rich) this.pass(this.ao, this.occ, u => { gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform2f(u.f, ...f); gl.uniform2f(u.nf, ...nf); gl.uniform1f(u.rad, .75); }, ['dep', pic.d]);
    const soft = (to, cut) => { this.pass(this.down, to[0], u => { gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform1f(u.cut, cut); }, ['a', pic.t]); for (const [a, b, x, y] of [[0, 1, 1, 0], [1, 0, 0, 1], ...(cut ? [[0, 1, 2.4, 0], [1, 0, 0, 2.4]] : [])]) this.pass(this.blur, to[b], u => gl.uniform2f(u.px, x / to[a].w, y / to[a].h), ['a', to[a].t]); };
    soft(this.s1, 0); soft(this.g1, .86);
    this.pass(this.end, null, u => { gl.uniform2f(u.nf, ...nf); gl.uniform2f(u.px, 1 / W, 1 / H); gl.uniform3f(u.focus, ...focus); gl.uniform4f(u.mood, rich ? mood[0] : 0, ...mood.slice(1)); }, ['a', pic.t], ['ao', this.occ.t], ['glow', this.g1[0].t], ['soft', this.s1[0].t], ['dep', pic.d]);
    for (let i = 0; i < 5; i++) { gl.activeTexture(gl.TEXTURE6 + i); gl.bindTexture(gl.TEXTURE_2D, null); } gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.depthMask(true);
  }
}
