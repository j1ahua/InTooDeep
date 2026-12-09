// Animated blob gradient, drawn on a tiny canvas and stretched to fill the screen.
// The browser smooths the upscale, so the blobs come out soft and blurry for free,
// and there's only one small layer to composite instead of several huge ones.

const canvas = document.getElementById("gradient-bg");
const ctx = canvas.getContext("2d");

const RES = 40;            // canvas width in pixels; lower = blurrier + cheaper
const BASE = "#271C36";    // colour that shows between blobs
const ALPHA = 0.8;         // strength at the very centre of each blob
const SIZE = 2;          // multiplies every blob's radius; bigger = more overlap/blending

// Smooth bell-shaped fade (no solid core, no hard edge): strength at each point
// from the centre (0) to the edge (1). Precomputed once as gradient stops.
const FALLOFF = Array.from({ length: 9 }, (_, i) => {
  const t = i / 8;
  return [t, Math.pow(1 - t * t, 3)]; // 1 at centre, eases to exactly 0 at the edge
});

// x, y: centre as a fraction of the screen width / height
// r: radius as a fraction of the screen width
// dx, dy: how far it drifts (fraction of width / height)
// s: scale at the far end of the drift
// t: seconds for one direction (it then eases back, like CSS "alternate")
// stretch: the most stretched it gets; 1 = circle, 2 = twice as long as it is tall (optional)
// pulse: seconds to go from circle to fully stretched (then it eases back, and repeats).
//        Leave it out to keep the stretch fixed. Pick values that differ from `t`
//        so the stretching doesn't line up with the drifting.
// angle: tilt of the stretch in degrees (optional)
// spin: degrees per second the tilt slowly turns, negative = other way (optional)
const blobs = [
  { color: [54, 28, 53], x: 0.20, y: 0.15, r: 0.35, dx:  0.28, dy:  0.25, s: 1.2, t: 9,  stretch: 1.8, pulse: 7,  angle: 20,  spin: 3  },
  { color: [224,  70, 162], x: 0.70, y: 0.60, r: 0.32, dx: -0.30, dy: -0.15, s: 0.8, t: 11, stretch: 2.2, pulse: 10, angle: -35, spin: -2 },
  { color: [ 78, 67, 140], x: 0.22, y: 0.80, r: 0.30, dx:  0.30, dy: -0.30, s: 1.3, t: 13, stretch: 1.5, pulse: 6,  angle: 70,  spin: 4  },
  { color: [142, 80,  161], x: 0.73, y: 0.20, r: 0.25, dx: -0.15, dy:  0.30, s: 1.1, t: 8,  stretch: 2.0, pulse: 12, angle: -10, spin: -3 },
];

function resize() {
  canvas.width = RES;
  canvas.height = Math.max(1, Math.round(RES * window.innerHeight / window.innerWidth));
}

// Colour amount, shared with ITD.js: 0 = fully grey (intro), 1 = full colour.
// ITD.js tweens this to 1 when the apple is clicked.
window.gradientBG = { saturation: 0 };

// blend a colour toward its own grey (perceived brightness) by the saturation amount
function desaturate([r, g, b], s) {
  const grey = 0.299 * r + 0.587 * g + 0.114 * b;
  return [r, g, b].map((c) => Math.round(grey + (c - grey) * s));
}

const BASE_RGB = [1, 3, 5].map((i) => parseInt(BASE.slice(i, i + 2), 16));

function draw(seconds) {
  const w = canvas.width, h = canvas.height;
  const sat = window.gradientBG.saturation;
  const [bR, bG, bB] = desaturate(BASE_RGB, sat);
  ctx.fillStyle = `rgb(${bR},${bG},${bB})`;
  ctx.fillRect(0, 0, w, h);

  for (const b of blobs) {
    // 0 -> 1 -> 0 with ease-in-out, like `animation: ease-in-out infinite alternate`
    const p = (1 - Math.cos((seconds / b.t) * Math.PI)) / 2;
    const cx = (b.x + b.dx * p) * w;
    const cy = (b.y + b.dy * p) * h;
    const r = b.r * SIZE * (1 + (b.s - 1) * p) * w;
    const [R, G, B] = desaturate(b.color, sat);

    // draw a circle at the origin, then stretch + rotate it into an oval
    // stretch breathes: circle -> fully stretched -> circle, eased like the drift
    const maxStretch = b.stretch ?? 1;
    const q = b.pulse ? (1 - Math.cos((seconds / b.pulse) * Math.PI)) / 2 : 1;
    const stretch = 1 + (maxStretch - 1) * q;
    const angle = ((b.angle ?? 0) + (b.spin ?? 0) * seconds) * Math.PI / 180;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.scale(stretch, 1 / stretch); // keeps roughly the same area, just reshaped

    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    for (const [t, a] of FALLOFF) g.addColorStop(t, `rgba(${R},${G},${B},${ALPHA * a})`);
    ctx.fillStyle = g;
    ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.restore();
  }
}

resize();
window.addEventListener("resize", () => { resize(); draw(performance.now() / 1000); });

// reduced motion: blobs hold still (time frozen at 0), but the loop keeps
// running so the grey -> colour fade after the intro still shows
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const loop = (now) => {
  draw(still ? 0 : now / 1000);
  requestAnimationFrame(loop);
};
requestAnimationFrame(loop);
