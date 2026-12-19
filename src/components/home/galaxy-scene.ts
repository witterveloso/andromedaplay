// Particle scene for the home page: a spiral galaxy that forms the Andromeda logo
// and dissolves back, on a fixed 12 s cycle (the headline word and the product bar
// follow the same rhythm in CSS). Canvas 2D, no dependencies.

type Layout = {
  mobile: boolean;
  cx: number; // galaxy centre, fraction of width
  cy: number; // galaxy centre, fraction of height
  s: number; // logo size, in units
  gr: number; // galaxy radius, in units
  n: number; // particles
  stars: number;
  mouse: boolean;
  mr: number; // cursor radius in px
};

const DESKTOP: Layout = {
  mobile: false,
  cx: 0.7,
  cy: 0.35,
  s: 50,
  gr: 56,
  n: 4400,
  stars: 420,
  mouse: true,
  mr: 110,
};
const MOBILE: Layout = {
  mobile: true,
  cx: 0.5,
  cy: 0.265,
  s: 32,
  gr: 46,
  n: 2600,
  stars: 220,
  mouse: false,
  mr: 0,
};

export const MOBILE_BREAKPOINT = 900;

// Cycle: the logo starts forming at T0, holds, and dissolves at T0 + OUT, every PER seconds.
const T0 = 3;
const PER = 12;
const IN = 1.6;
const OUT = 7.4;

const COLORS = [
  "rgba(120,205,255,.95)",
  "rgba(80,150,255,.95)",
  "rgba(95,110,255,.95)",
  "rgba(125,95,255,.95)",
  "rgba(160,110,255,.95)",
  "rgba(205,220,255,.95)",
  "rgba(185,140,255,.9)",
  "rgba(255,255,255,1)",
  "rgba(110,150,255,.55)",
  "rgba(150,120,255,.5)",
  "rgba(190,210,255,.5)",
  "rgba(90,110,255,.45)",
];

type Particles = {
  n: number;
  gr: Float32Array;
  gt: Float32Array;
  lx: Float32Array;
  ly: Float32Array;
  orb: Float32Array;
  x: Float32Array;
  y: Float32Array;
  dl: Float32Array;
  d0: Float32Array;
  s: Float32Array;
  k: Uint8Array;
  c: Uint8Array;
};

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOutQuart = (v: number) =>
  v < 0.5 ? 8 * v * v * v * v : 1 - Math.pow(-2 * v + 2, 4) / 2;
const easeOutExpo = (v: number) => (v >= 1 ? 1 : 1 - Math.pow(2, -10 * v));

export class GalaxyScene {
  private cv: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private root: HTMLElement;
  private copy: HTMLElement | null;
  private layout: Layout = DESKTOP;
  private P!: Particles;
  private stars: number[][] = [];
  private buckets: number[][] = COLORS.map(() => []);
  private bg!: CanvasGradient;
  private W = 1;
  private H = 1;
  private cx = 0;
  private cy = 0;
  private S = 1;
  private GR = 1;
  private rm: boolean;
  private raf = 0;
  private t0 = 0;
  private ro: ResizeObserver | null = null;
  private mx = -9999;
  private my = -9999;
  private mOn = false;
  private sx = -9999;
  private sy = -9999;
  private mAmt = 0;

  private desktop: Layout;
  private built = false;

  // `copy` is the text block the logo must stay above on phones.
  // `desktopPlacement` moves the galaxy on wide screens (fractions of width and height).
  constructor(
    canvas: HTMLCanvasElement,
    copy: HTMLElement | null,
    desktopPlacement?: { cx: number; cy: number },
  ) {
    this.desktop = desktopPlacement ? { ...DESKTOP, ...desktopPlacement } : DESKTOP;
    this.cv = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.root = canvas.parentElement ?? canvas;
    this.copy = copy;
    this.rm = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  }

  start() {
    this.resize();
    if (window.ResizeObserver) {
      this.ro = new ResizeObserver(() => {
        this.resize();
        if (this.rm) this.draw(60);
      });
      this.ro.observe(this.cv);
      if (this.copy) this.ro.observe(this.copy);
    }
    this.root.addEventListener("mousemove", this.onMove);
    this.root.addEventListener("mouseleave", this.onLeave);
    if (this.rm) {
      this.draw(60);
      return;
    }
    this.t0 = performance.now();
    let last = this.t0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.ease(dt);
      this.draw((now - this.t0) / 1000);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  stop() {
    cancelAnimationFrame(this.raf);
    this.ro?.disconnect();
    this.root.removeEventListener("mousemove", this.onMove);
    this.root.removeEventListener("mouseleave", this.onLeave);
  }

  private onMove = (e: MouseEvent) => {
    if (!this.layout.mouse || this.rm) return;
    const r = this.cv.getBoundingClientRect();
    this.mx = e.clientX - r.left;
    this.my = e.clientY - r.top;
    this.mOn = true;
  };

  private onLeave = () => {
    this.mOn = false;
    this.mx = -9999;
    this.my = -9999;
  };

  private build() {
    const L = this.layout;
    let seed = 21;
    const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const g = () => (r() + r() + r() + r() - 2) / 2;
    const N = L.n;
    const A = (n: number) => new Float32Array(n);
    const P: Particles = {
      n: N,
      gr: A(N),
      gt: A(N),
      lx: A(N),
      ly: A(N),
      orb: A(N),
      x: A(N),
      y: A(N),
      dl: A(N),
      d0: A(N),
      s: A(N),
      k: new Uint8Array(N),
      c: new Uint8Array(N),
    };
    for (let i = 0; i < N; i++) {
      // Home position in the galaxy: core, two logarithmic arms, halo.
      const q = r();
      if (q < 0.2) {
        P.gr[i] = Math.abs(g()) * 0.22;
        P.gt[i] = r() * 6.283;
      } else if (q < 0.8) {
        const arm = r() < 0.5 ? 0 : 1,
          t = Math.pow(r(), 0.85),
          rad = 0.07 + t * 0.93;
        P.gr[i] = rad + g() * 0.03;
        P.gt[i] = arm * Math.PI + Math.log(rad / 0.07) * 2.3 + g() * 0.55;
      } else {
        P.gr[i] = 0.15 + r() * 0.95;
        P.gt[i] = r() * 6.283;
      }
      P.d0[i] = Math.min(0.55, P.gr[i] * 0.55) + r() * 0.05;
      P.orb[i] = -1;
      const morph = r() < 0.64;
      P.k[i] = morph ? 1 : 0;
      if (!morph) {
        P.c[i] = 8 + Math.floor(r() * 4);
        P.s[i] = 0.7 + r() * 1.1;
        continue;
      }
      // Target position in the logo: the two legs of the "A", the orbit ring, the play triangle.
      P.s[i] = 1.3 + r() * 1.3;
      const z = r();
      if (z < 0.56) {
        const left = r() < 0.46,
          bx = left ? -0.37 : 0.37,
          t = r(),
          th = left ? 0.12 : 0.16;
        const ax = 0,
          ay = -0.5,
          by = 0.47;
        const px = ax + (bx - ax) * t,
          py = ay + (by - ay) * t,
          len = Math.hypot(bx - ax, by - ay);
        const nx = -(by - ay) / len,
          ny = (bx - ax) / len,
          o = (r() - 0.5) * th * (0.45 + 0.55 * t);
        P.lx[i] = px + nx * o;
        P.ly[i] = py + ny * o;
        P.c[i] = t < 0.3 ? 0 : t < 0.55 ? 1 : t < 0.8 ? 2 : 3;
        if (!left && r() < 0.3) P.c[i] = Math.min(4, P.c[i] + 1);
      } else if (z < 0.82) {
        P.orb[i] = r() * 6.283;
        P.lx[i] = (r() - 0.5) * 0.016;
        P.ly[i] = (r() - 0.5) * 0.012;
        P.c[i] = r() < 0.5 ? 5 : 1;
        P.s[i] = 0.9 + r() * 1.1;
      } else {
        const V = [
          [-0.06, 0.07],
          [-0.06, 0.33],
          [0.17, 0.2],
        ];
        if (r() < 0.65) {
          const e = Math.floor(r() * 3),
            a = V[e],
            b = V[(e + 1) % 3],
            t = r();
          P.lx[i] = a[0] + (b[0] - a[0]) * t + (r() - 0.5) * 0.012;
          P.ly[i] = a[1] + (b[1] - a[1]) * t + (r() - 0.5) * 0.012;
        } else {
          let u1 = r(),
            u2 = r();
          if (u1 + u2 > 1) {
            u1 = 1 - u1;
            u2 = 1 - u2;
          }
          P.lx[i] = V[0][0] + (V[1][0] - V[0][0]) * u1 + (V[2][0] - V[0][0]) * u2;
          P.ly[i] = V[0][1] + (V[1][1] - V[0][1]) * u1 + (V[2][1] - V[0][1]) * u2;
        }
        P.c[i] = r() < 0.5 ? 4 : 6;
      }
    }
    // Forming order: a top-to-bottom sweep; the ring fills in along its direction.
    for (let i = 0; i < N; i++) {
      P.dl[i] =
        P.orb[i] >= 0 ? 0.3 + ((P.orb[i] / 6.283) % 1) * 0.25 : clamp01(P.ly[i] + 0.5) * 0.5;
    }
    this.P = P;
    this.stars = [];
    for (let i = 0; i < L.stars; i++) {
      this.stars.push([
        r(),
        r(),
        r() < 0.92 ? 0.7 + r() * 0.6 : 1.4 + r(),
        0.2 + r() * 0.6,
        0.5 + r() * 2.5,
        r() * 6.3,
      ]);
    }
  }

  private resize() {
    const cv = this.cv;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = cv.clientWidth || 1,
      H = cv.clientHeight || 1;
    const next = W < MOBILE_BREAKPOINT ? MOBILE : this.desktop;
    if (next !== this.layout || !this.built) {
      this.built = true;
      this.layout = next;
      this.build();
    }
    const L = this.layout;
    this.W = W;
    this.H = H;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (L.mobile) {
      // Fit the logo between the header and the headline on any phone height.
      const u = Math.min(W / 46.2, H / 100);
      let S = L.s * u;
      const copyTop = this.copy
        ? this.copy.getBoundingClientRect().top - cv.getBoundingClientRect().top
        : H * 0.48;
      const top = 78,
        room = copyTop - 16 - top;
      if (room < S * 0.97) S = Math.max(100, room / 0.97);
      this.S = S;
      this.GR = L.gr * u * (S / (L.s * u));
      this.cx = W * L.cx;
      this.cy = Math.min(H * L.cy, top + S * 0.5 + Math.max(0, (room - S * 0.97) / 2));
    } else {
      const u = Math.max(H / 100, 8.2);
      this.S = L.s * u;
      this.GR = L.gr * u;
      this.cx = W * L.cx;
      this.cy = H * L.cy;
    }
    const bg = this.ctx.createRadialGradient(
      this.cx,
      this.cy,
      0,
      this.cx,
      this.cy,
      Math.max(W, H) * 0.75,
    );
    bg.addColorStop(0, "#0D0D33");
    bg.addColorStop(0.3, "#080820");
    bg.addColorStop(0.6, "#05050F");
    bg.addColorStop(1, "#030307");
    this.bg = bg;
  }

  private ease(dt: number) {
    const k = 1 - Math.exp(-dt * 9);
    if (this.mOn) {
      if (this.sx < -9000) {
        this.sx = this.mx;
        this.sy = this.my;
      }
      this.sx += (this.mx - this.sx) * k;
      this.sy += (this.my - this.sy) * k;
    }
    this.mAmt += ((this.mOn ? 1 : 0) - this.mAmt) * (1 - Math.exp(-dt * 5));
  }

  private draw(t: number) {
    const c = this.ctx,
      W = this.W,
      H = this.H,
      P = this.P,
      S = this.S,
      GR = this.GR,
      cx = this.cx,
      cy = this.cy;
    const rm = this.rm;
    c.globalCompositeOperation = "source-over";
    c.fillStyle = this.bg;
    c.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      const a = s[3] * (0.75 + 0.25 * Math.sin(t * s[4] * 0.6 + s[5]));
      c.fillStyle = "rgba(215,222,255," + a.toFixed(3) + ")";
      c.fillRect(s[0] * W, s[1] * H, s[2], s[2]);
    }
    const local = t < T0 ? -1 : (t - T0) % PER;
    const mOf = (d: number) => {
      if (rm) return 1;
      if (local < 0) return 0;
      return local < OUT
        ? easeInOutQuart(clamp01((local - d) / IN))
        : 1 - easeInOutQuart(clamp01((local - OUT - d) / IN));
    };
    const mG = mOf(0.3);
    c.globalCompositeOperation = "lighter";
    const bl = c.createRadialGradient(cx, cy, 0, cx, cy, S * 0.9);
    bl.addColorStop(0, "rgba(90,110,255," + (0.06 + 0.08 * mG) + ")");
    bl.addColorStop(1, "rgba(60,60,255,0)");
    c.fillStyle = bl;
    c.fillRect(cx - S, cy - S, S * 2, S * 2);

    const tilt = -0.32,
      ct = Math.cos(tilt),
      st = Math.sin(tilt),
      ry = 0.36,
      rot = rm ? 0 : t * 0.045;
    const oRot = -0.24,
      co = Math.cos(oRot),
      so = Math.sin(oRot),
      oph = rm ? 0 : t * 0.5;
    const mx = this.sx,
      my = this.sy,
      MR = this.layout.mr,
      MR2 = MR * MR,
      useM = MR > 0 && this.mAmt > 0.001;
    const buckets = this.buckets;
    for (const b of buckets) b.length = 0;

    for (let i = 0; i < P.n; i++) {
      const rr = P.gr[i],
        ang = P.gt[i] + rot;
      const gx0 = Math.cos(ang) * rr * GR,
        gy0 = Math.sin(ang) * rr * GR * ry;
      let x = gx0 * ct - gy0 * st,
        y = gx0 * st + gy0 * ct,
        a = 1;
      const e = rm ? 1 : easeOutExpo(clamp01((t - 0.25 - P.d0[i]) / 1.9));
      x *= e;
      y *= e;
      if (P.k[i]) {
        const m = mOf(P.dl[i]);
        if (m > 0) {
          let lx: number, ly: number;
          if (P.orb[i] >= 0) {
            const ph = P.orb[i] + oph,
              ex = Math.cos(ph) * 0.62,
              ey = Math.sin(ph) * 0.13;
            lx = ex * co - ey * so + P.lx[i];
            ly = 0.12 + ex * so + ey * co + P.ly[i];
            if (Math.sin(ph) < 0 && Math.abs(lx) < 0.2) a = 0.35; // ring passes behind the "A"
          } else {
            lx = P.lx[i];
            ly = P.ly[i];
          }
          const tx = lx * S,
            ty = ly * S,
            dx = tx - x,
            dy = ty - y,
            k = Math.sin(m * Math.PI) * 0.22;
          x = x + dx * m - dy * k;
          y = y + dy * m + dx * k;
        }
      }
      x += cx;
      y += cy;
      if (useM) {
        const dx = x - mx,
          dy = y - my,
          d2 = dx * dx + dy * dy;
        if (d2 < MR2 && d2 > 0.01) {
          const d = Math.sqrt(d2),
            f = 1 - d / MR,
            push = f * f * MR * 0.55 * this.mAmt;
          x += (dx / d) * push;
          y += (dy / d) * push;
        }
      }
      P.x[i] = x;
      P.y[i] = y;
      buckets[P.c[i]].push(i, a);
    }
    for (let b = 0; b < buckets.length; b++) {
      const L = buckets[b];
      if (!L.length) continue;
      c.fillStyle = COLORS[b];
      for (let j = 0; j < L.length; j += 2) {
        const i = L[j],
          s = P.s[i] * (L[j + 1] < 1 ? 0.6 : 1);
        c.fillRect(P.x[i] - s / 2, P.y[i] - s / 2, s, s);
      }
    }
    const fa = mOf(0.45),
      fx = cx + 0.24 * S,
      fy = cy + 0.07 * S,
      fr = S * 0.085 * (0.92 + 0.08 * Math.sin(t * 2.0944));
    if (fa > 0.02) {
      const f = c.createRadialGradient(fx, fy, 0, fx, fy, fr);
      f.addColorStop(0, "rgba(255,255,255," + 0.9 * fa + ")");
      f.addColorStop(0.25, "rgba(160,190,255," + 0.5 * fa + ")");
      f.addColorStop(1, "rgba(100,120,255,0)");
      c.fillStyle = f;
      c.fillRect(fx - fr, fy - fr, fr * 2, fr * 2);
    }
    if (useM) {
      const h = c.createRadialGradient(mx, my, 0, mx, my, MR * 1.3);
      h.addColorStop(0, "rgba(120,140,255," + 0.1 * this.mAmt + ")");
      h.addColorStop(1, "rgba(120,140,255,0)");
      c.fillStyle = h;
      c.fillRect(mx - MR * 1.3, my - MR * 1.3, MR * 2.6, MR * 2.6);
    }
    c.globalCompositeOperation = "source-over";
  }
}
