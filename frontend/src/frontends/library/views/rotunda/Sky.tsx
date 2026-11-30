// The oculus: a turning starfield, armillary rings, an iris that opens on
// arrival, and the name of the library set around the brass rim.
import {
  forwardRef,
  memo,
  useEffect,
  useImperativeHandle,
  useRef,
  type ReactNode,
} from "react";
import { site } from "../../../../shared/site";

export type SkyHandle = {
  // rot: sky rotation in radians. streak: arc each star smears across.
  // iris: 0 closed to 1 open.
  draw: (rot: number, streak: number, iris: number, time: number) => void;
};

type Star = {
  x: number;
  y: number;
  s: number;
  b: number;
  p: number;
  hue: number;
};

function makeStars(count: number) {
  // A fixed seed keeps the sky the same on every visit.
  let seed = 20261;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const stars: Star[] = [];
  for (let i = 0; i < count; i++) {
    const big = rnd() > 0.93;
    const r = Math.sqrt(rnd()) * 1.02,
      a = rnd() * Math.PI * 2;
    stars.push({
      x: r * Math.cos(a),
      y: r * Math.sin(a),
      s: big ? 1.3 + rnd() * 0.9 : 0.45 + rnd() * 0.7,
      b: big ? 0.9 : 0.35 + rnd() * 0.5,
      p: rnd() * 6.28,
      hue: rnd(),
    });
  }
  return stars;
}

// The deep sky is painted once onto a square disc: the dust of faint stars
// and the band of the Milky Way. Each frame turns it with a single draw, so
// the sky can be dense without costing anything per star.
function paintDeepSky(size: number, lite: boolean) {
  const disc = document.createElement("canvas");
  disc.width = disc.height = size;
  const g = disc.getContext("2d");
  if (!g) return null;
  let seed = 90317;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const gauss = () => (rnd() + rnd() + rnd() - 1.5) / 1.5;
  const half = size / 2;
  const at = (v: number) => half + v * (half / 1.04);
  // Where the band runs: a slow curve across the disc, off-centre.
  const band = (t: number) => 0.2 * Math.sin(t * 2.1 + 0.4) - 0.16;
  g.beginPath();
  g.arc(half, half, half, 0, 6.2832);
  g.clip();
  g.globalCompositeOperation = "lighter";
  const tints = ["120,146,255", "168,140,255", "255,206,160", "150,190,255"];
  const clouds = lite ? 90 : 170;
  for (let i = 0; i < clouds; i++) {
    const t = rnd() * 2.2 - 1.1;
    const x = at(t),
      y = at(band(t) + gauss() * 0.1);
    const r = (0.05 + rnd() * 0.13) * half;
    const tint = tints[Math.floor(rnd() * tints.length)];
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, `rgba(${tint},${0.035 + rnd() * 0.045})`);
    cloud.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = cloud;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // Two far nebulae away from the band.
  for (const [nx, ny, nr, tint] of [
    [-0.52, 0.55, 0.3, "214,120,190"],
    [0.6, -0.5, 0.24, "110,200,220"],
  ] as const) {
    const x = at(nx),
      y = at(ny),
      r = nr * half;
    const cloud = g.createRadialGradient(x, y, 0, x, y, r);
    cloud.addColorStop(0, `rgba(${tint},0.09)`);
    cloud.addColorStop(0.5, `rgba(${tint},0.035)`);
    cloud.addColorStop(1, `rgba(${tint},0)`);
    g.fillStyle = cloud;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  g.globalCompositeOperation = "source-over";
  const dust = lite ? 800 : 1700;
  const dot = Math.max(1, size / 620);
  for (let i = 0; i < dust; i++) {
    let x: number, y: number;
    if (rnd() < 0.55) {
      const t = rnd() * 2.2 - 1.1;
      x = t;
      y = band(t) + gauss() * 0.13;
    } else {
      const r = Math.sqrt(rnd()) * 1.03,
        a = rnd() * 6.2832;
      x = r * Math.cos(a);
      y = r * Math.sin(a);
    }
    const warm = rnd();
    g.fillStyle = `rgba(${warm > 0.85 ? "255,226,190" : warm < 0.25 ? "190,208,255" : "232,238,255"},${0.18 + rnd() * 0.5})`;
    const d = dot * (0.6 + rnd() * 0.8);
    g.fillRect(at(x), at(y), d, d);
  }
  return disc;
}

// The moon: a lit disc with its seas, inside a soft double halo.
function paintMoon(radius: number, ratio: number) {
  const span = Math.ceil(radius * 9 * ratio);
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = span;
  const g = sprite.getContext("2d");
  if (!g) return null;
  const c = span / 2,
    r = radius * ratio;
  const halo = g.createRadialGradient(c, c, r * 0.9, c, c, c);
  halo.addColorStop(0, "rgba(226,234,255,0.5)");
  halo.addColorStop(0.16, "rgba(190,206,255,0.2)");
  halo.addColorStop(0.42, "rgba(150,172,255,0.07)");
  halo.addColorStop(0.44, "rgba(206,218,255,0.1)");
  halo.addColorStop(0.5, "rgba(150,172,255,0.04)");
  halo.addColorStop(1, "rgba(150,172,255,0)");
  g.fillStyle = halo;
  g.fillRect(0, 0, span, span);
  const face = g.createRadialGradient(
    c - r * 0.35,
    c - r * 0.4,
    r * 0.1,
    c,
    c,
    r,
  );
  face.addColorStop(0, "#ffffff");
  face.addColorStop(0.55, "#eef2ff");
  face.addColorStop(1, "#b9c6ee");
  g.fillStyle = face;
  g.beginPath();
  g.arc(c, c, r, 0, 6.2832);
  g.fill();
  g.save();
  g.clip();
  g.fillStyle = "rgba(96,112,170,0.2)";
  for (const [sx, sy, sr] of [
    [-0.28, -0.22, 0.34],
    [0.24, -0.38, 0.22],
    [0.3, 0.2, 0.3],
    [-0.2, 0.42, 0.2],
    [0.02, 0.02, 0.16],
  ]) {
    g.beginPath();
    g.arc(c + sx * r, c + sy * r, sr * r, 0, 6.2832);
    g.fill();
  }
  g.restore();
  return sprite;
}

// The dome's coffers, seen from below: rings of recessed panels between
// gilded ribs, each with a rosette, shrinking toward the oculus.
const RIBS = 32;
const RINGS: [number, number][] = [
  [600, 266],
  [704, 330],
  [830, 408],
  [984, 504],
  [1172, 622],
  [1402, 766],
];
const coffers = (() => {
  const out: ReactNode[] = [];
  const n = (v: number) => v.toFixed(1);
  const panel = (
    rx0: number,
    ry0: number,
    rx1: number,
    ry1: number,
    a0: number,
    a1: number,
  ) =>
    `M${n(Math.cos(a0) * rx0)} ${n(Math.sin(a0) * ry0)}` +
    `A${n(rx0)} ${n(ry0)} 0 0 1 ${n(Math.cos(a1) * rx0)} ${n(Math.sin(a1) * ry0)}` +
    `L${n(Math.cos(a1) * rx1)} ${n(Math.sin(a1) * ry1)}` +
    `A${n(rx1)} ${n(ry1)} 0 0 0 ${n(Math.cos(a0) * rx1)} ${n(Math.sin(a0) * ry1)}Z`;
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
  for (let ring = 0; ring < RINGS.length - 1; ring++) {
    const [ax, ay] = RINGS[ring],
      [bx, by] = RINGS[ring + 1];
    let frames = "",
      wells = "";
    for (let rib = 0; rib < RIBS; rib++) {
      const a0 = ((rib + 0.5) / RIBS) * Math.PI * 2,
        step = (Math.PI * 2) / RIBS;
      frames += panel(
        lerp(ax, bx, 0.1),
        lerp(ay, by, 0.1),
        lerp(ax, bx, 0.9),
        lerp(ay, by, 0.9),
        a0 + step * 0.1,
        a0 + step * 0.9,
      );
      wells += panel(
        lerp(ax, bx, 0.26),
        lerp(ay, by, 0.26),
        lerp(ax, bx, 0.74),
        lerp(ay, by, 0.74),
        a0 + step * 0.26,
        a0 + step * 0.74,
      );
      const mid = a0 + step / 2;
      out.push(
        <circle
          key={ring + "r" + rib}
          className="coffer-rose"
          cx={n(Math.cos(mid) * lerp(ax, bx, 0.5))}
          cy={n(Math.sin(mid) * lerp(ay, by, 0.5))}
          r={n(3.5 + ring * 1.7)}
        />,
      );
    }
    out.unshift(
      <path key={"f" + ring} className="coffer-frame" d={frames} />,
      <path key={"w" + ring} className="coffer-well" d={wells} />,
    );
  }
  return out;
})();
const ribs = Array.from({ length: RIBS }, (_, i) => {
  const a = ((i + 0.5) / RIBS) * Math.PI * 2;
  const [ax, ay] = RINGS[0],
    [bx, by] = RINGS[RINGS.length - 1];
  return (
    <line
      key={i}
      x1={Math.cos(a) * ax}
      y1={Math.sin(a) * ay}
      x2={Math.cos(a) * bx}
      y2={Math.sin(a) * by}
    />
  );
});

const BLADES = 9;
const ticks = Array.from({ length: 120 }, (_, i) => {
  const a = (i / 120) * Math.PI * 2;
  const long = i % 10 === 0;
  const r0 = 1.03,
    r1 = long ? 1.085 : 1.055;
  return (
    <line
      key={i}
      x1={Math.cos(a) * 500 * r0}
      y1={Math.sin(a) * 180 * r0}
      x2={Math.cos(a) * 500 * r1}
      y2={Math.sin(a) * 180 * r1}
      opacity={long ? 0.95 : 0.5}
    />
  );
});

export const Sky = memo(
  forwardRef<SkyHandle, { width: number; lite: boolean }>(function Sky(
    { width, lite },
    ref,
  ) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const skyGlow = useRef<HTMLCanvasElement | null>(null);
    const deepSky = useRef<HTMLCanvasElement | null>(null);
    const moon = useRef<HTMLCanvasElement | null>(null);
    const ringA = useRef<SVGGElement>(null);
    const ringB = useRef<SVGGElement>(null);
    const ringC = useRef<SVGGElement>(null);
    const irisHole = useRef<SVGPathElement>(null);
    const irisEdges = useRef<SVGPathElement>(null);
    const irisSvg = useRef<SVGSVGElement>(null);
    const stars = useRef<Star[]>([]);
    const lastIris = useRef(-1);
    const angles = useRef({
      cosines: new Float64Array(5),
      sines: new Float64Array(5),
    });
    const w = Math.round(width),
      h = Math.round(width * 0.36);

    useEffect(() => {
      stars.current = makeStars(lite ? 120 : 240);
    }, [lite]);

    useImperativeHandle(
      ref,
      () => ({
        draw(rot, streak, iris, time) {
          const cv = canvas.current;
          const ctx = cv?.getContext("2d");
          if (cv && ctx) {
            const ratio = cv.width / w;
            ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
            ctx.clearRect(0, 0, w, h);
            const cx = w / 2,
              cy = h / 2,
              rx = w / 2,
              ry = h / 2;
            // The moon sits still while the stars wheel past it.
            const mx = cx + rx * 0.16,
              my = cy + ry * 0.56;
            // The baked deep sky turns under the same angle as the stars.
            let deep = deepSky.current;
            const deepSize = Math.min(lite ? 768 : 1280, cv.width);
            if (!deep || deep.width !== deepSize)
              deep = deepSky.current = paintDeepSky(deepSize, lite);
            if (deep) {
              ctx.save();
              ctx.translate(cx, cy);
              ctx.scale(rx, ry);
              ctx.rotate(rot);
              ctx.drawImage(deep, -1.04, -1.04, 2.08, 2.08);
              ctx.restore();
            }
            let layer = skyGlow.current;
            if (
              !layer ||
              layer.width !== cv.width ||
              layer.height !== cv.height
            ) {
              layer = document.createElement("canvas");
              layer.width = cv.width;
              layer.height = cv.height;
              const cachedPaint = layer.getContext("2d");
              const paint = cachedPaint ?? ctx;
              paint.setTransform(ratio, 0, 0, ratio, 0, 0);
              const glow = paint.createRadialGradient(
                mx,
                my,
                0,
                mx,
                my,
                rx * 0.5,
              );
              glow.addColorStop(0, "rgba(214,226,255,0.5)");
              glow.addColorStop(0.12, "rgba(170,190,240,0.2)");
              glow.addColorStop(1, "rgba(120,140,220,0)");
              paint.fillStyle = glow;
              paint.fillRect(0, 0, w, h);
              layer = cachedPaint ? layer : null;
              skyGlow.current = layer;
            }
            if (layer) {
              ctx.save();
              ctx.setTransform(1, 0, 0, 1, 0, 0);
              ctx.drawImage(layer, 0, 0);
              ctx.restore();
            }
            ctx.lineCap = "round";
            const smear = Math.abs(streak) > 0.006;
            const { cosines, sines } = angles.current;
            const steps = smear ? (Math.abs(streak) > 0.14 ? 4 : 2) : 0;
            // Every star turns through the same angles, including its trail.
            for (let k = 0; k <= steps; k++) {
              const angle = steps ? rot - (streak * k) / steps : rot;
              cosines[k] = Math.cos(angle);
              sines[k] = Math.sin(angle);
            }
            for (const s of stars.current) {
              const x = cx + (s.x * cosines[0] - s.y * sines[0]) * rx;
              const y = cy + (s.x * sines[0] + s.y * cosines[0]) * ry;
              const tone =
                s.hue > 0.82
                  ? "255,224,186"
                  : s.hue < 0.2
                    ? "186,206,255"
                    : "236,240,255";
              if (smear) {
                ctx.strokeStyle = `rgba(${tone},${s.b * 0.8})`;
                ctx.lineWidth = s.s * 1.25;
                ctx.beginPath();
                ctx.moveTo(x, y);
                for (let k = 1; k <= steps; k++) {
                  ctx.lineTo(
                    cx + (s.x * cosines[k] - s.y * sines[k]) * rx,
                    cy + (s.x * sines[k] + s.y * cosines[k]) * ry,
                  );
                }
                ctx.stroke();
              } else {
                const twinkle = 0.72 + 0.28 * Math.sin(time * 0.0013 + s.p);
                ctx.fillStyle = `rgba(${tone},${s.b * twinkle})`;
                ctx.beginPath();
                ctx.arc(x, y, s.s, 0, 6.2832);
                ctx.fill();
              }
            }
            const moonR = Math.max(6, w * 0.014);
            let sprite = moon.current;
            const span = Math.ceil(moonR * 9 * ratio);
            if (!sprite || sprite.width !== span)
              sprite = moon.current = paintMoon(moonR, ratio);
            if (sprite)
              ctx.drawImage(
                sprite,
                mx - moonR * 4.5,
                my - moonR * 4.5,
                moonR * 9,
                moonR * 9,
              );
          }
          const deg = (rot * 180) / Math.PI;
          ringA.current?.setAttribute("transform", `rotate(${deg * 1.6})`);
          ringB.current?.setAttribute(
            "transform",
            `rotate(${-deg * 2.3 + 40})`,
          );
          ringC.current?.setAttribute(
            "transform",
            `rotate(${deg * 3.1 + 110})`,
          );
          if (iris !== lastIris.current) {
            lastIris.current = iris;
            const svg = irisSvg.current;
            if (svg) svg.style.display = iris >= 1 ? "none" : "";
            if (iris < 1 && irisHole.current && irisEdges.current) {
              const r = iris * 128;
              const spin = iris * 1.1;
              const pts: [number, number][] = [];
              for (let k = 0; k < BLADES; k++) {
                const a = spin + (k / BLADES) * Math.PI * 2;
                pts.push([Math.cos(a) * r, Math.sin(a) * r]);
              }
              irisHole.current.setAttribute(
                "d",
                "M-140-140H140V140H-140Z M" +
                  pts
                    .map((p) => p[0].toFixed(2) + " " + p[1].toFixed(2))
                    .join("L") +
                  "Z",
              );
              let edges = "";
              for (let k = 0; k < BLADES; k++) {
                const p = pts[k],
                  q = pts[(k + 1) % BLADES];
                const dx = q[0] - p[0],
                  dy = q[1] - p[1];
                const len = Math.hypot(dx, dy) || 1;
                // Each blade edge runs on past the opening to the rim.
                const ex = q[0] + (dx / len) * 190,
                  ey = q[1] + (dy / len) * 190;
                edges += `M${p[0].toFixed(2)} ${p[1].toFixed(2)}L${ex.toFixed(2)} ${ey.toFixed(2)}`;
              }
              irisEdges.current.setAttribute("d", edges);
            }
          }
        },
      }),
      [w, h],
    );

    const dpr =
      typeof window === "undefined"
        ? 1
        : Math.min(lite ? 1.5 : 2, window.devicePixelRatio || 1);
    return (
      <>
        <div className="dome-shell">
          <svg
            className="coffers"
            viewBox="-1600 -900 3200 1800"
            aria-hidden="true"
          >
            <defs>
              <radialGradient
                id="fx-rotunda-spill"
                gradientUnits="userSpaceOnUse"
                cx="0"
                cy="0"
                r="1500"
                gradientTransform="scale(1 0.5)"
              >
                <stop offset="0.36" stopColor="#3a4696" stopOpacity="0.55" />
                <stop offset="0.6" stopColor="#1c2254" stopOpacity="0.3" />
                <stop offset="1" stopColor="#0a0c20" stopOpacity="0" />
              </radialGradient>
              <radialGradient
                id="fx-rotunda-gilt"
                gradientUnits="userSpaceOnUse"
                cx="0"
                cy="0"
                r="1500"
                gradientTransform="scale(1 0.5)"
              >
                <stop offset="0.38" stopColor="#f1dca4" />
                <stop offset="0.6" stopColor="#b98f45" />
                <stop offset="1" stopColor="#5d4418" />
              </radialGradient>
            </defs>
            <ellipse rx="1500" ry="820" fill="url(#fx-rotunda-spill)" />
            <g className="coffer-ribs">{ribs}</g>
            {RINGS.map(([rx, ry], i) => (
              <ellipse key={i} className="coffer-ring" rx={rx} ry={ry} />
            ))}
            {coffers}
          </svg>
          <svg
            className="cornice"
            viewBox="0 0 1000 300"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <ellipse cx="500" cy="150" rx="498.6" ry="148.6" className="dentil" />
            <ellipse cx="500" cy="150" rx="497" ry="147" className="fillet" />
          </svg>
        </div>
        <div className="oculus" style={{ width: w, height: h }}>
          <canvas
            ref={canvas}
            width={Math.round(w * dpr)}
            height={Math.round(h * dpr)}
            style={{ width: w, height: h }}
            aria-hidden="true"
          />
          <svg
            className="armillary"
            viewBox="-100 -100 200 200"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <g ref={ringA}>
              <circle r="82" />
              <ellipse rx="82" ry="27" />
              <line x1="-90" y1="0" x2="90" y2="0" />
              {Array.from({ length: 36 }, (_, i) => {
                const a = (i / 36) * Math.PI * 2;
                return (
                  <line
                    key={i}
                    x1={Math.cos(a) * 82}
                    y1={Math.sin(a) * 82}
                    x2={Math.cos(a) * (i % 3 ? 79.5 : 77)}
                    y2={Math.sin(a) * (i % 3 ? 79.5 : 77)}
                  />
                );
              })}
            </g>
            <g ref={ringB}>
              <ellipse rx="68" ry="68" />
              <ellipse rx="22" ry="68" />
              <circle cx="0" cy="-68" r="1.6" className="bead" />
              <circle cx="0" cy="68" r="1.6" className="bead" />
            </g>
            <g ref={ringC}>
              <ellipse rx="52" ry="15" />
              <ellipse rx="52" ry="40" />
              <circle cx="52" cy="0" r="1.8" className="bead" />
            </g>
            <circle r="3.2" className="bead" />
          </svg>
          <i className="oculus-depth" aria-hidden="true" />
          <svg
            ref={irisSvg}
            className="iris"
            viewBox="-100 -100 200 200"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              ref={irisHole}
              fillRule="evenodd"
              d="M-140-140H140V140H-140Z"
            />
            <path ref={irisEdges} className="iris-edge" d="" />
          </svg>
        </div>
        <h1 className="rim">
          <span className="sr-only">{site.name}</span>
          <svg viewBox="-600 -270 1200 540" aria-hidden="true">
            <defs>
              <path id="fx-rotunda-rim-arc" d="M-566 0A566 240 0 0 0 566 0" />
              <linearGradient id="fx-rotunda-brass" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#f4dfa6" />
                <stop offset="0.45" stopColor="#b98f45" />
                <stop offset="1" stopColor="#6d4f1f" />
              </linearGradient>
              <linearGradient id="fx-rotunda-lip" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#5d4418" />
                <stop offset="0.5" stopColor="#c9a35a" />
                <stop offset="0.82" stopColor="#fff1c8" />
                <stop offset="1" stopColor="#b98f45" />
              </linearGradient>
              <linearGradient id="fx-rotunda-gold" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0.5" stopColor="#c9a35a" />
                <stop offset="0.86" stopColor="#fff3cf" />
                <stop offset="1" stopColor="#d9b872" />
              </linearGradient>
              <radialGradient id="fx-rotunda-enamel" cx="0.5" cy="0.5" r="0.5">
                <stop offset="0.8" stopColor="#1a2156" />
                <stop offset="0.92" stopColor="#10143a" />
                <stop offset="1" stopColor="#080a1e" />
              </radialGradient>
            </defs>
            <ellipse rx="594" ry="264" className="rim-shadow" />
            <path
              className="rim-band"
              fillRule="evenodd"
              d="M-582 0A582 254 0 1 0 582 0A582 254 0 1 0-582 0ZM-500 0A500 180 0 1 0 500 0A500 180 0 1 0-500 0Z"
            />
            <ellipse rx="582" ry="254" className="rim-line" />
            <ellipse rx="593" ry="263" className="rim-pearls" />
            <ellipse rx="522" ry="198" className="rim-hair" />
            <ellipse rx="507" ry="186" className="rim-lip" />
            <ellipse rx="498.5" ry="179" className="rim-reveal" />
            <g className="rim-ticks">{ticks}</g>
            <text className="rim-name">
              <textPath
                href="#fx-rotunda-rim-arc"
                startOffset="50%"
                textAnchor="middle"
              >
                {site.name}
              </textPath>
            </text>
          </svg>
        </h1>
      </>
    );
  }),
);
