/* ---------- YOUR LINKS: change them here and the whole page updates ---------- */
const LINKS = {
  itch:     "https://luxbeyondstudio.itch.io/no-fairy-tale-at-all-2d-world-demo",
  youtube:  "https://www.youtube.com/channel/UCuJoUYOH1hnqkejkKs84h_Q",
  x:        "https://x.com/LuxBeyondStudio",
};
/* Your YouTube trailer link. Empty = the "Watch the Trailer" button stays hidden. */
const TRAILER = "https://www.youtube.com/watch?v=bV8ij4clZYU";

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia("(prefers-reduced-motion: reduce)");

$$("[data-link]").forEach(a => { a.href = LINKS[a.dataset.link]; a.target = "_blank"; a.rel = "noopener"; });
if (TRAILER) { const w = $("#watch"); w.href = TRAILER; w.target = "_blank"; w.rel = "noopener"; w.hidden = false; }

/* ---------- a tidy box in place of any missing picture ---------- */
$$("img[data-name]").forEach(img => {
  const swap = () => {
    img.nextElementSibling?.classList.contains("missing") && img.nextElementSibling.remove();
    const b = document.createElement("span");
    b.className = "missing"; b.textContent = img.dataset.name;
    img.style.display = "none"; img.after(b);
  };
  img.addEventListener("error", swap);
  img.addEventListener("load", () => {
    img.style.display = "";
    if (img.nextElementSibling?.classList.contains("missing")) img.nextElementSibling.remove();
  });
  if (img.complete && !img.naturalWidth && img.loading !== "lazy") swap();
});

/* ---------- loading screen: leaves when the key art is ready, never later than 3 s ---------- */
const ready = () => document.documentElement.classList.add("ready");
Promise.race([
  Promise.all([$("#live-hero img").decode().catch(() => {}), new Promise(r => setTimeout(r, calm.matches ? 0 : 1300))]),
  new Promise(r => setTimeout(r, 3000)),
]).then(ready);

/* ---------- living pictures: hair sways, flames flicker, and the scene has depth ----------
   Each picture has a small "-map.png": red = how close, green = what sways, blue = what glows. */
const VERT = "attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}";
const FRAG = `precision highp float;varying vec2 v;
uniform sampler2D a,am,b,bm;uniform float t,w;uniform vec2 ptr,cov,off;uniform vec3 glow;
vec3 live(sampler2D s,sampler2D m,vec2 u){
  vec3 k=texture2D(m,u).rgb;
  vec2 d=ptr*(k.r-.35)*vec2(.013,.008);
  d.x+=k.g*.0042*sin(t*1.25+u.y*8.);
  d.y+=k.g*.0020*sin(t*1.0+u.x*10.);
  d+=k.b*.0026*vec2(sin(u.y*75.-t*6.5),cos(u.x*62.+t*4.5));
  vec3 c=texture2D(s,u+d).rgb;
  return c+c*k.b*.34*(.5+.5*sin(t*2.4+u.x*24.+u.y*11.));
}
void main(){
  vec2 u=v*cov+off;u.y=1.-u.y;u=(u-.5)*.975+.5;
  vec3 c;
  if(w>=1.)c=live(b,bm,u);
  else{
    float e=v.x+(1.-v.y)*.3,q=1.36-w*1.42;
    float k=smoothstep(q-.004,q+.004,e);
    c=mix(live(a,am,u),live(b,bm,u),k);
    c+=glow*exp(-abs(e-q)*34.)*1.5+vec3(1.)*exp(-abs(e-q)*190.);
  }
  gl_FragColor=vec4(c,1.);
}`;
class Live {
  constructor(box) {
    this.box = box; this.focus = +box.dataset.focus; this.cache = {}; this.w = 1; this.ptr = [0, 0]; this.aim = [0, 0];
    this.glow = [.3, .5, 1];
    const c = this.c = document.createElement("canvas");
    c.setAttribute("aria-hidden", "true");
    const gl = this.gl = c.getContext("webgl", { alpha: false, antialias: false });
    if (!gl) return;
    const pr = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(pr, s);
    }
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { this.gl = null; return; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, "p");
    gl.vertexAttribPointer(gl.getAttribLocation(pr, "p"), 2, gl.FLOAT, false, 0, 0);
    this.u = n => gl.getUniformLocation(pr, n);
    ["a", "am", "b", "bm"].forEach((n, i) => gl.uniform1i(this.u(n), i));
    this.loc = Object.fromEntries(["t", "w", "ptr", "cov", "off", "glow"].map(n => [n, this.u(n)]));
    c.addEventListener("webglcontextlost", () => { box.classList.remove("on"); this.gl = null; });
    box.append(c);
    new ResizeObserver(() => this.size()).observe(box);
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; this.go(); }).observe(box);
    document.addEventListener("visibilitychange", () => this.go());
    calm.addEventListener("change", () => this.go());
    addEventListener("pointermove", e => { if (e.pointerType === "mouse") this.aim = [e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1]; }, { passive: true });
  }
  load(name) {
    return this.cache[name] ??= Promise.all([`assets/${name}.webp`, `assets/${name}-map.png`].map(src => new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => {
        try {
          const gl = this.gl, x = gl.createTexture();
          gl.bindTexture(gl.TEXTURE_2D, x);
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
          for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
          this.bind(); ok(x);
        } catch (e) { no(e); }
      };
      i.onerror = no; i.src = src;
    })));
  }
  bind() {
    const gl = this.gl;
    [...(this.from || []), ...(this.to || [])].forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, x); });
    gl.activeTexture(gl.TEXTURE4);
  }
  async show(name, glow) {
    if (!this.gl) return false;
    this.want = name;
    try {
      const x = await this.load(name);
      if (this.want !== name || !this.gl) return true;
      const first = !this.to;
      this.from = this.to || x; this.to = x;
      if (glow) this.glow = glow;
      this.w = first || calm.matches ? 1 : 0;
      this.bind(); this.size(); this.go(); this.draw(performance.now());
      this.box.classList.add("on");
      return true;
    } catch { this.box.classList.remove("on"); this.gl = null; return false; }
  }
  size() {
    if (!this.gl) return;
    const d = Math.min(devicePixelRatio || 1, 1.5), w = this.box.clientWidth, h = this.box.clientHeight;
    if (!w || !h) return;
    this.c.width = w * d; this.c.height = h * d;
    this.gl.viewport(0, 0, this.c.width, this.c.height);
    const r = w / h, pic = 16 / 9;
    this.cov = r > pic ? [1, pic / r] : [r / pic, 1];
    this.off = [Math.min(Math.max(this.focus - this.cov[0] / 2, 0), 1 - this.cov[0]), r > pic ? 1 - this.cov[1] : 0];
    if (this.to) this.draw(performance.now());
  }
  go() {
    cancelAnimationFrame(this.f);
    if (!this.gl || !this.to || !this.seen || document.hidden || calm.matches) return;
    const loop = now => { this.draw(now); this.f = requestAnimationFrame(loop); };
    this.last = performance.now();
    this.f = requestAnimationFrame(loop);
  }
  draw(now) {
    const gl = this.gl; if (!gl || !this.cov) return;
    const dt = Math.min((now - (this.last || now)) / 1000, .1), t = now / 1000; this.last = now;
    if (this.w < 1) this.w = Math.min(1, this.w + dt / .75);
    for (const i of [0, 1]) this.ptr[i] += (this.aim[i] - this.ptr[i]) * Math.min(1, dt * 4);
    gl.uniform1f(this.loc.t, t % 1000);
    gl.uniform1f(this.loc.w, this.w < 1 ? 1 - Math.pow(1 - this.w, 2.2) : 1);
    gl.uniform2f(this.loc.ptr, this.ptr[0] + .45 * Math.sin(t * .42), this.ptr[1] + .35 * Math.cos(t * .33));
    gl.uniform2fv(this.loc.cov, this.cov); gl.uniform2fv(this.loc.off, this.off); gl.uniform3fv(this.loc.glow, this.glow);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
const heroArt = new Live($("#live-hero"));
heroArt.show("live-trio");

/* ---------- characters ---------- */
const HEROES = {
  ashen: {
    name: "Ashen", role: "Wielder of Black-and-Blue Flames", glow: [.2, .5, 1],
    quote: "“Stay behind me. This fire knows who to spare.”",
    bio: "Calm, protective, and hard to knock down. At 28, Ashen leads from the front with a longsword wrapped in black-and-blue flame, and he never leaves anyone behind.",
    tags: ["Longsword", "Black-and-blue flame", "Protective leader", "Age 28"],
  },
  mimi: {
    name: "Mimi", role: "Twilight Butterfly Feline", glow: [.7, .3, 1],
    quote: "“Blink, and all you'll catch is a butterfly.”",
    bio: "Quick, playful, and always first into trouble. Mimi darts through a crowd in a rush of violet butterflies and is gone before anyone can hit back.",
    tags: ["Violet butterfly magic", "Swift melee", "Purple cat ears", "White-tipped tail"],
  },
  serena: {
    name: "Serena", role: "Blossom Foxfire Mage", glow: [.2, .75, 1],
    quote: "“Even fire can bloom, if you teach it to be gentle.”",
    bio: "Graceful and steady when everything else is chaos. Serena's foxfire opens like cherry blossoms, and it burns a lot hotter than it looks.",
    tags: ["Cherry-blossom foxfire", "Arcane mage", "Fox ears", "One very fluffy tail"],
  },
};
const stage = $("#characters"), who = $("#who"), tabs = $$(".faces button");
const stageArt = new Live($("#live-stage"));
let swap, current = "ashen";
stageArt.show("live-ashen").then(() => ["live-mimi", "live-serena"].forEach(n => stageArt.gl && stageArt.load(n).catch(() => {})));

function pickHero(key) {
  if (key === current) return;
  current = key;
  const h = HEROES[key];
  tabs.forEach(t => { const on = t.dataset.hero === key; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
  stageArt.show("live-" + key, h.glow);
  const img = $("#stage-img");
  img.dataset.name = img.alt = h.name; img.src = `assets/live-${key}.webp`;
  who.classList.add("out");
  clearTimeout(swap);
  swap = setTimeout(() => {
    stage.dataset.hero = key;
    who.setAttribute("aria-labelledby", "tab-" + key);
    $("#hero-name").textContent = h.name;
    $("#hero-role").textContent = h.role;
    $("#hero-quote").textContent = h.quote;
    $("#hero-bio").textContent = h.bio;
    $("#hero-tags").replaceChildren(...h.tags.map(t => Object.assign(document.createElement("li"), { textContent: t })));
    who.classList.remove("out");
  }, calm.matches ? 0 : 240);
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => pickHero(t.dataset.hero));
  t.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = tabs[(i + step + tabs.length) % tabs.length];
    n.focus({ preventScroll: true }); pickHero(n.dataset.hero);
  });
});

/* ---------- gameplay videos: play one after another while on screen ---------- */
const reel = $$(".reel video"), modes = $$(".modes button");
let clip = 0, reelSeen = false;
function playClip(i) {
  clip = i;
  reel.forEach((v, n) => {
    v.classList.toggle("on", n === i);
    modes[n].setAttribute("aria-pressed", n === i);
    modes[n].querySelector("i").style.setProperty("--p", "0%");
    if (n !== i) v.pause();
  });
  const v = reel[i];
  if (!reelSeen || calm.matches) return;
  if (!v.src) v.src = v.dataset.src;
  v.currentTime = 0;
  v.play().catch(() => {});
}
reel.forEach((v, i) => {
  v.addEventListener("timeupdate", () => { if (i === clip && v.duration) modes[i].querySelector("i").style.setProperty("--p", v.currentTime / v.duration * 100 + "%"); });
  v.addEventListener("ended", () => { if (i === clip) playClip((i + 1) % reel.length); });
});
modes.forEach((m, i) => m.addEventListener("click", () => playClip(i)));
new IntersectionObserver(([e]) => {
  if (e.isIntersecting === reelSeen) return;
  reelSeen = e.isIntersecting;
  if (reelSeen) playClip(clip); else reel[clip].pause();
}, { threshold: .25 }).observe($(".reel"));

/* ---------- gallery ---------- */
const shots = $$(".flow .shot"), box = $("#lightbox"), boxImg = $("#lightbox img");
let at = 0;
function flow(i) {
  const n = shots.length;
  at = (i + n) % n;
  shots.forEach((s, k) => {
    let d = (k - at + n) % n; if (d > n / 2) d -= n;
    const far = Math.abs(d);
    s.classList.toggle("mid", !d);
    s.style.transform = `translateX(${d * 58}%) translateZ(${far * -260}px) rotateY(${d * -26}deg)`;
    s.style.zIndex = 5 - far;
    s.style.opacity = far > 1 ? 0 : 1;
    s.style.pointerEvents = far > 1 ? "none" : "";
    s.tabIndex = d ? -1 : 0;
  });
  const img = shots[at].querySelector("img");
  $("#shot-name").textContent = img.dataset.name;
  boxImg.src = img.getAttribute("src"); boxImg.alt = img.alt;
}
let dragged = false;
shots.forEach((s, i) => s.addEventListener("click", () => { if (dragged) return; i === at ? box.showModal() : flow(i); }));
$$(".flow-nav .arrow, #lightbox .arrow").forEach(b => b.addEventListener("click", () => flow(at + (b.classList.contains("back") ? -1 : 1))));
let x0 = null;
$(".flow").addEventListener("pointerdown", e => { x0 = e.clientX; dragged = false; });
addEventListener("pointerup", e => {
  if (x0 === null) return;
  const d = e.clientX - x0; x0 = null;
  if (Math.abs(d) > 45) { dragged = true; flow(at + (d < 0 ? 1 : -1)); setTimeout(() => dragged = false, 50); }
});
addEventListener("pointercancel", () => x0 = null);
$$(".flow img").forEach(i => i.draggable = false);
$("#gallery").addEventListener("keydown", e => { if (e.key === "ArrowRight") flow(at + 1); if (e.key === "ArrowLeft") flow(at - 1); });
$("#lightbox .close").addEventListener("click", () => box.close());
box.addEventListener("click", e => { if (e.target === box) box.close(); });
box.addEventListener("keydown", e => { if (e.key === "ArrowRight") flow(at + 1); if (e.key === "ArrowLeft") flow(at - 1); });
flow(0);

/* ---------- menu highlight ---------- */
const spots = $$("#top,#characters,#game,#gallery,#studio");
function mark() {
  const mid = innerHeight * .5;
  let id = "top";
  spots.forEach(s => { if (s.getBoundingClientRect().top < mid) id = s.id; });
  if (innerHeight + scrollY > document.documentElement.scrollHeight - 60) id = "studio";
  $$(".nav nav a,.rail a").forEach(a => a.classList.toggle("here", a.hash === "#" + id));
}
addEventListener("scroll", mark, { passive: true });
addEventListener("resize", mark);
mark();

/* ---------- floating flame embers ---------- */
(() => {
  const canvas = $("#embers"), ctx = canvas.getContext("2d");
  let w, h, bits = [], frame = 0, last = 0;
  const glow = (core, mid, edge) => {   // drawn once, then stamped, so it stays light
    const c = document.createElement("canvas"); c.width = c.height = 64;
    const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, core); r.addColorStop(.28, mid); r.addColorStop(1, edge);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    return c;
  };
  const flame = glow("rgba(8,8,24,1)", "rgba(62,128,255,.85)", "rgba(40,90,255,0)");
  const violet = glow("rgba(240,225,255,1)", "rgba(160,100,255,.7)", "rgba(130,70,255,0)");
  const make = y => {
    const f = Math.random() < .55;
    return { f, x: Math.random() * w, y: y ?? h + 20, s: f ? 5 + Math.random() * 9 : 3 + Math.random() * 6,
      v: f ? 22 + Math.random() * 34 : 9 + Math.random() * 16, t: Math.random() * 6.3, sway: 8 + Math.random() * 18 };
  };
  function size() {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    w = innerWidth; h = innerHeight;
    canvas.width = w * d; canvas.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    bits = Array.from({ length: Math.min(46, Math.round(w / 30)) }, () => make(Math.random() * h));
  }
  function draw(now) {
    const dt = Math.min((now - last) / 1000, .05); last = now;
    ctx.clearRect(0, 0, w, h);
    bits.forEach((b, i) => {
      b.y -= b.v * dt; b.t += dt;
      if (b.y < -20) { bits[i] = make(); return; }
      ctx.globalAlpha = Math.max(0, Math.min(1, b.y / (h * .4)) * (.5 + .3 * Math.sin(b.t * 3)));
      const tall = b.f ? 1.8 : 1;
      ctx.drawImage(b.f ? flame : violet, b.x + Math.sin(b.t) * b.sway - b.s / 2, b.y - b.s * tall / 2, b.s, b.s * tall);
    });
    frame = requestAnimationFrame(draw);
  }
  function run() {
    cancelAnimationFrame(frame); ctx.clearRect(0, 0, w, h);
    if (!calm.matches && !document.hidden) { last = performance.now(); frame = requestAnimationFrame(draw); }
  }
  let oldW = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== oldW || innerHeight > h) { oldW = innerWidth; size(); } });
  document.addEventListener("visibilitychange", run);
  calm.addEventListener("change", run);
  size(); run();
})();
