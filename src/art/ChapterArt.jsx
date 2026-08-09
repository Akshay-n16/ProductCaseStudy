import React, { memo, useMemo, useRef, useState, useEffect } from "react";
import { makeRng, r2 } from "./rng.js";
import { buildScene, W, H } from "./motifs.js";
import { getStock, gradeStock, stockForYear, mix } from "./palettes.js";

/**
 * ChapterArt — the illustration engine.
 *
 * Every picture on this platform is generated here: seed in, cinematic frame
 * out. Nothing is fetched, nothing is rasterised, and the same seed always
 * yields the same image, so the prerenderer and the browser agree.
 *
 * Swapping in real artwork later is a one-line change: pass `src` and the
 * component renders the image instead, keeping every layout and animation.
 */

const FILLS = {
  fore: (s) => s.fore,
  spark: (s) => s.spark,
  sun: (s) => s.sun,
  haze: (s) => s.haze
};

function fillFor(shape, stock) {
  if (shape.fill && FILLS[shape.fill]) return FILLS[shape.fill](stock);
  if (shape.fill) return shape.fill;
  return stock.depth[Math.min(3, shape.depth ?? 2)];
}

function Shape({ s, stock }) {
  const paint = fillFor(s, stock);
  const common = {
    opacity: s.op ?? 1,
    ...(s.stroke
      ? { fill: "none", stroke: paint, strokeWidth: s.sw ?? 1.5, strokeLinecap: "round", strokeLinejoin: "round" }
      : { fill: paint })
  };
  const transform = s.rot ? `rotate(${s.rot} ${s.rx} ${s.ry})` : undefined;

  switch (s.k) {
    case "circle":
      return <circle cx={s.cx} cy={s.cy} r={s.r} transform={transform} {...common} />;
    case "ellipse":
      return <ellipse cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} transform={transform} {...common} />;
    case "rect":
      return <rect x={s.x} y={s.y} width={s.width} height={s.height} transform={transform} {...common} />;
    case "path":
    default:
      return <path d={s.d} transform={transform} {...common} />;
  }
}

function Scene({ seed, motif, era, brandColor, grade = 0.22 }) {
  const { scene, stock, id } = useMemo(() => {
    const rng = makeRng(seed);
    const built = buildScene(motif, rng);
    const base = getStock(era || stockForYear(era));
    return {
      scene: built,
      stock: gradeStock(base, brandColor, grade),
      id: `a${Math.abs(hash(seed)) % 1e9}`
    };
  }, [seed, motif, era, brandColor, grade]);

  const { shapes, windows = [], smoke = [], motes = 0, glow, horizon } = scene;
  const sorted = useMemo(() => [...shapes].sort((a, b) => (a.depth ?? 2) - (b.depth ?? 2)), [shapes]);

  // Dust motes float in the key light. Seeded, so they never reflow.
  const dust = useMemo(() => {
    const rng = makeRng(seed + ":dust");
    return Array.from({ length: motes }, (_, i) => ({
      cx: r2(rng.range(0, W)),
      cy: r2(rng.range(0, H)),
      r: r2(rng.range(0.8, 2.8)),
      o: r2(rng.range(0.12, 0.6)),
      dur: r2(rng.range(9, 26)),
      delay: r2(-rng.range(0, 26)),
      dx: r2(rng.range(-40, 40)),
      dy: r2(-rng.range(20, 90)),
      i
    }));
  }, [seed, motes]);

  // Volumetric shafts from the key light toward the ground.
  const beams = useMemo(() => {
    const rng = makeRng(seed + ":beams");
    return Array.from({ length: rng.int(2, 4) }, () => {
      const spread = rng.range(60, 190);
      const drift = rng.range(-360, 360);
      return {
        d: `M${r2(glow.x - spread * 0.14)},${r2(glow.y)} L${r2(glow.x + spread * 0.14)},${r2(glow.y)} L${r2(glow.x + spread + drift)},${H + 40} L${r2(glow.x - spread + drift)},${H + 40} Z`,
        o: r2(rng.range(0.05, 0.14))
      };
    });
  }, [seed, glow]);

  return (
    <svg
      className="art"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="xMidYMid slice"
      role="presentation"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${id}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stock.sky[0]} />
          <stop offset="55%" stopColor={stock.sky[1]} />
          <stop offset="100%" stopColor={stock.sky[2]} />
        </linearGradient>

        <radialGradient id={`${id}-glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={stock.sun} stopOpacity="0.85" />
          <stop offset="45%" stopColor={stock.haze} stopOpacity="0.34" />
          <stop offset="100%" stopColor={stock.haze} stopOpacity="0" />
        </radialGradient>

        <linearGradient id={`${id}-haze`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stock.haze} stopOpacity="0" />
          <stop offset="100%" stopColor={stock.haze} stopOpacity="0.55" />
        </linearGradient>

        <radialGradient id={`${id}-vig`} cx="50%" cy="42%" r="72%">
          <stop offset="55%" stopColor="#000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000" stopOpacity="0.62" />
        </radialGradient>

        <filter id={`${id}-blur`} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>

      {/* Sky */}
      <rect width={W} height={H} fill={`url(#${id}-sky)`} />

      {/* Key light */}
      <circle cx={glow.x} cy={glow.y} r={glow.r} fill={`url(#${id}-glow)`} />
      <circle cx={glow.x} cy={glow.y} r={r2(glow.r * 0.075)} fill={stock.sun} opacity="0.85" />

      {/* Volumetric shafts */}
      <g style={{ mixBlendMode: "screen" }}>
        {beams.map((b, i) => (
          <path key={i} d={b.d} fill={stock.sun} opacity={b.o} />
        ))}
      </g>

      {/* Atmospheric haze sitting on the horizon */}
      <rect y={r2((horizon ?? H * 0.7) - 240)} width={W} height="260" fill={`url(#${id}-haze)`} />

      {/* Smoke and steam, behind the near silhouettes */}
      <g filter={`url(#${id}-blur)`}>
        {smoke.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={p.r} fill={stock.haze} opacity={p.op} />
        ))}
      </g>

      {/* Silhouette stack, far to near */}
      {sorted.map((s, i) => (
        <Shape key={i} s={s} stock={stock} />
      ))}

      {/* Lit apertures */}
      <g style={{ mixBlendMode: "screen" }}>
        {windows.map((w, i) => (
          <rect key={i} x={w.x} y={w.y} width={w.w} height={w.h} fill={stock.spark} opacity={w.op} />
        ))}
      </g>

      {/* Airborne dust */}
      <g className="art-dust">
        {dust.map((d) => (
          <circle key={d.i} cx={d.cx} cy={d.cy} r={d.r} fill={stock.spark} opacity={d.o}>
            <animateTransform
              attributeName="transform"
              type="translate"
              from="0 0"
              to={`${d.dx} ${d.dy}`}
              dur={`${d.dur}s`}
              begin={`${d.delay}s`}
              repeatCount="indefinite"
            />
          </circle>
        ))}
      </g>

      {/* Grade + vignette */}
      <rect
        width={W}
        height={H}
        fill={mix(stock.sky[1], stock.spark, 0.25)}
        opacity="0.1"
        style={{ mixBlendMode: "soft-light" }}
      />
      <rect width={W} height={H} fill={`url(#${id}-vig)`} />
    </svg>
  );
}

function hash(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) h = (Math.imul(31, h) + str.charCodeAt(i)) | 0;
  return h;
}

/**
 * Public component.
 *
 * @param seed        stable string; identical seeds render identical art
 * @param motif       motif name or alias (see motifs.js ALIASES)
 * @param era         year, year-ish string, or explicit film-stock key
 * @param brandColor  story signature colour to grade the stock toward
 * @param src         real image URL; when present it replaces generated art
 * @param defer       only render once scrolled near the viewport
 * @param ratio       CSS aspect-ratio for the frame
 */
function ChapterArtBase({
  seed,
  motif = "abstract",
  era,
  brandColor,
  grade,
  src,
  alt = "",
  defer = true,
  ratio = "16 / 10",
  className = "",
  children
}) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(!defer);

  useEffect(() => {
    if (!defer || visible || !ref.current) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [defer, visible]);

  return (
    <figure ref={ref} className={`artframe ${className}`} style={{ aspectRatio: ratio }}>
      {src ? (
        <img className="art" src={src} alt={alt} loading="lazy" decoding="async" />
      ) : visible ? (
        <Scene seed={seed} motif={motif} era={era} brandColor={brandColor} grade={grade} />
      ) : (
        <div className="art art--placeholder" />
      )}
      {children}
    </figure>
  );
}

export const ChapterArt = memo(ChapterArtBase);
export default ChapterArt;
