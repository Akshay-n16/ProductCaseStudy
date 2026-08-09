/**
 * Motif library.
 *
 * Each motif is a generator: given a seeded RNG it returns a scene description
 * of layered silhouettes. The renderer (ChapterArt) turns that into SVG and
 * grades it with a film stock from palettes.js.
 *
 * Scene shape:
 *   shapes  [{ k, depth, fill?, op?, ...geometry }]  k: path|circle|rect|ellipse|poly|line
 *   windows [{ x, y, w, h, op }]   lit apertures, drawn in the stock's spark colour
 *   motes   number of floating dust particles
 *   glow    { x, y, r }  position of the key light
 *   horizon number  y of the ground line, used for the atmospheric gradient
 *
 * depth 0 = furthest (lightest, most atmospheric) … 3 = nearest. `fill: "fore"`
 * paints the near-black foreground colour.
 */

import { r2 } from "./rng.js";

export const W = 1200;
export const H = 750;

/* ========================================================================== */
/* Drawing primitives                                                          */
/* ========================================================================== */

/** Jagged natural silhouette via midpoint displacement. */
function ridge(rng, { y, amp, steps = 5, tilt = 0 }) {
  let pts = [
    [-40, y + rng.range(-amp * 0.2, amp * 0.2)],
    [W + 40, y + tilt + rng.range(-amp * 0.2, amp * 0.2)]
  ];
  for (let s = 0; s < steps; s++) {
    const next = [];
    for (let i = 0; i < pts.length - 1; i++) {
      next.push(pts[i]);
      next.push([
        (pts[i][0] + pts[i + 1][0]) / 2,
        (pts[i][1] + pts[i + 1][1]) / 2 + rng.range(-amp, amp) / (s + 1.35)
      ]);
    }
    next.push(pts[pts.length - 1]);
    pts = next;
  }
  return (
    `M-40,${H + 10} L` +
    pts.map(([x, y2]) => `${r2(x)},${r2(y2)}`).join(" L") +
    ` L${W + 40},${H + 10} Z`
  );
}

/** Soft rolling hills (smooth, for pastoral scenes). */
function hills(rng, { y, amp, lobes = 5 }) {
  let d = `M-40,${H + 10} L-40,${r2(y)}`;
  const seg = (W + 80) / lobes;
  let x = -40;
  for (let i = 0; i < lobes; i++) {
    const cx = x + seg / 2;
    const peak = y - rng.range(amp * 0.35, amp);
    d += ` Q${r2(cx)},${r2(peak)} ${r2(x + seg)},${r2(y + rng.range(-amp * 0.15, amp * 0.15))}`;
    x += seg;
  }
  return d + ` L${W + 40},${H + 10} Z`;
}

/** Rectilinear building run. Returns { d, windows }. */
function skyline(rng, opts) {
  const {
    y,
    minW = 40,
    maxW = 110,
    minH = 60,
    maxH = 230,
    from = -40,
    to = W + 40,
    windowChance = 0.55,
    windowSize = 6,
    spires = 0.12,
    setbacks = false
  } = opts;

  let x = from;
  let d = `M${from},${H + 10} L${from},${r2(y)}`;
  const windows = [];

  while (x < to) {
    const w = rng.range(minW, maxW);
    const h = rng.range(minH, maxH);
    const top = y - h;
    d += ` L${r2(x)},${r2(top)} L${r2(x + w)},${r2(top)}`;

    // Art-deco style stepped crown
    if (setbacks && h > (minH + maxH) / 2 && rng.chance(0.45)) {
      const iw = w * rng.range(0.35, 0.6);
      const ih = h * rng.range(0.12, 0.28);
      const ix = x + (w - iw) / 2;
      d = d.slice(0, d.lastIndexOf(" L")) +
        ` L${r2(ix)},${r2(top)} L${r2(ix)},${r2(top - ih)} L${r2(ix + iw)},${r2(top - ih)} L${r2(ix + iw)},${r2(top)} L${r2(x + w)},${r2(top)}`;
    }

    if (rng.chance(spires)) {
      const sx = x + w / 2;
      d += ` L${r2(sx + 3)},${r2(top)} L${r2(sx)},${r2(top - rng.range(30, 90))} L${r2(sx - 3)},${r2(top)}`;
    }

    if (rng.chance(windowChance)) {
      const cols = Math.max(1, Math.floor(w / (windowSize * 2.6)));
      const rows = Math.max(1, Math.floor(h / (windowSize * 3.1)));
      for (let c = 0; c < cols; c++) {
        for (let rIdx = 0; rIdx < rows; rIdx++) {
          if (!rng.chance(0.42)) continue;
          windows.push({
            x: r2(x + w * 0.14 + c * ((w * 0.72) / cols)),
            y: r2(top + h * 0.1 + rIdx * ((h * 0.78) / rows)),
            w: windowSize,
            h: windowSize * 1.45,
            op: rng.range(0.25, 0.9)
          });
        }
      }
    }
    x += w;
  }
  return { d: d + ` L${r2(x)},${H + 10} Z`, windows };
}

/** Human silhouette. Returns shapes for body + head. */
function figure(x, baseY, h, rng, depth = 3, pose = "stand") {
  const headR = h * 0.1;
  const shoulder = h * (pose === "coat" ? 0.4 : 0.3);
  const neckY = baseY - h + headR * 2.3;
  const lean = rng ? rng.range(-h * 0.04, h * 0.04) : 0;
  const hip = pose === "coat" ? shoulder * 1.05 : shoulder * 0.78;

  const body =
    `M${r2(x - hip)},${r2(baseY)} ` +
    `C${r2(x - hip)},${r2(neckY + h * 0.22)} ${r2(x - shoulder * 0.95)},${r2(neckY + h * 0.05)} ${r2(x - shoulder * 0.5 + lean)},${r2(neckY)} ` +
    `L${r2(x + shoulder * 0.5 + lean)},${r2(neckY)} ` +
    `C${r2(x + shoulder * 0.95)},${r2(neckY + h * 0.05)} ${r2(x + hip)},${r2(neckY + h * 0.22)} ${r2(x + hip)},${r2(baseY)} Z`;

  return [
    { k: "path", d: body, depth },
    { k: "circle", cx: r2(x + lean), cy: r2(neckY - headR * 0.85), r: r2(headR), depth }
  ];
}

/** Bare/leafy tree silhouette. */
function tree(x, baseY, h, rng, depth = 2) {
  const trunkW = h * 0.07;
  const shapes = [
    {
      k: "path",
      d: `M${r2(x - trunkW)},${r2(baseY)} L${r2(x - trunkW * 0.45)},${r2(baseY - h * 0.62)} L${r2(x + trunkW * 0.45)},${r2(baseY - h * 0.62)} L${r2(x + trunkW)},${r2(baseY)} Z`,
      depth
    }
  ];
  const blobs = rng.int(3, 5);
  for (let i = 0; i < blobs; i++) {
    shapes.push({
      k: "ellipse",
      cx: r2(x + rng.range(-h * 0.24, h * 0.24)),
      cy: r2(baseY - h * rng.range(0.62, 0.88)),
      rx: r2(h * rng.range(0.15, 0.27)),
      ry: r2(h * rng.range(0.12, 0.2)),
      depth
    });
  }
  return shapes;
}

/** Factory chimney with an optional smoke plume. */
function chimney(x, baseY, h, rng, depth = 2) {
  const w = h * 0.1;
  return {
    k: "path",
    d: `M${r2(x - w)},${r2(baseY)} L${r2(x - w * 0.62)},${r2(baseY - h)} L${r2(x + w * 0.62)},${r2(baseY - h)} L${r2(x + w)},${r2(baseY)} Z`,
    depth
  };
}

/** Sawtooth factory roof (the classic north-light shed). */
function sawtooth(x, y, width, teeth, toothH, depth = 2) {
  const tw = width / teeth;
  let d = `M${r2(x)},${r2(H + 10)} L${r2(x)},${r2(y)}`;
  for (let i = 0; i < teeth; i++) {
    const tx = x + i * tw;
    d += ` L${r2(tx)},${r2(y)} L${r2(tx + tw * 0.62)},${r2(y - toothH)} L${r2(tx + tw * 0.62)},${r2(y)} L${r2(tx + tw)},${r2(y)}`;
  }
  return { k: "path", d: d + ` L${r2(x + width)},${r2(H + 10)} Z`, depth };
}

/** Pitched-roof building block. */
function house(x, baseY, w, h, rng, depth = 2, roof = 0.32) {
  const rh = h * roof;
  return {
    k: "path",
    d:
      `M${r2(x)},${r2(baseY)} L${r2(x)},${r2(baseY - h + rh)} ` +
      `L${r2(x + w / 2)},${r2(baseY - h)} L${r2(x + w)},${r2(baseY - h + rh)} ` +
      `L${r2(x + w)},${r2(baseY)} Z`,
    depth
  };
}

/** Arched opening (doorway, kiln mouth, tunnel). */
function arch(x, baseY, w, h, depth = 3) {
  const r = w / 2;
  return {
    k: "path",
    d:
      `M${r2(x)},${r2(baseY)} L${r2(x)},${r2(baseY - h + r)} ` +
      `A${r2(r)},${r2(r)} 0 0 1 ${r2(x + w)},${r2(baseY - h + r)} ` +
      `L${r2(x + w)},${r2(baseY)} Z`,
    depth
  };
}

/** Gear wheel as a polygon path. */
function gear(cx, cy, rOuter, teeth, depth = 3, op = 1) {
  const rInner = rOuter * 0.78;
  const pts = [];
  for (let i = 0; i < teeth * 2; i++) {
    const a = (i / (teeth * 2)) * Math.PI * 2;
    const rad = i % 2 === 0 ? rOuter : rInner;
    pts.push(`${r2(cx + Math.cos(a) * rad)},${r2(cy + Math.sin(a) * rad)}`);
  }
  return { k: "path", d: `M${pts.join(" L")} Z`, depth, op };
}

/** Vertical shelving unit with product rows — used for retail scenes. */
function shelfUnit(rng, x, baseY, w, h, rows, depth = 3) {
  const shapes = [
    { k: "rect", x: r2(x), y: r2(baseY - h), width: r2(w), height: r2(h), depth, op: 0.9 }
  ];
  const rowH = h / rows;
  for (let i = 0; i < rows; i++) {
    const ry = baseY - h + i * rowH;
    shapes.push({
      k: "rect",
      x: r2(x + 3),
      y: r2(ry + rowH - 5),
      width: r2(w - 6),
      height: 4,
      depth: Math.max(0, depth - 1),
      op: 0.75
    });
    let px = x + 7;
    while (px < x + w - 12) {
      const pw = rng.range(9, 17);
      const ph = rowH * rng.range(0.42, 0.72);
      shapes.push({
        k: "rect",
        x: r2(px),
        y: r2(ry + rowH - 5 - ph),
        width: r2(pw),
        height: r2(ph),
        depth: Math.max(0, depth - 1),
        op: rng.range(0.5, 0.95)
      });
      px += pw + rng.range(3, 7);
    }
  }
  return shapes;
}

/* ========================================================================== */
/* Motifs                                                                      */
/* ========================================================================== */

const MOTIFS = {
  /* ---- The world before: a street, a shopfront, ordinary life ----------- */
  storefront(rng) {
    const horizon = H * 0.78;
    const shapes = [];
    const far = skyline(rng, { y: horizon - 40, minH: 70, maxH: 200, minW: 55, maxW: 130 });
    shapes.push({ k: "path", d: far.d, depth: 0, op: 0.7 });

    // The shop row itself
    const baseY = horizon + 70;
    let x = -30;
    const facades = [];
    while (x < W + 30) {
      const w = rng.range(150, 250);
      const h = rng.range(210, 300);
      shapes.push({ k: "rect", x: r2(x), y: r2(baseY - h), width: r2(w), height: r2(h), depth: 2 });
      // awning
      shapes.push({
        k: "path",
        d: `M${r2(x + 8)},${r2(baseY - h * 0.42)} L${r2(x + w - 8)},${r2(baseY - h * 0.42)} L${r2(x + w - 22)},${r2(baseY - h * 0.28)} L${r2(x + 22)},${r2(baseY - h * 0.28)} Z`,
        depth: 3
      });
      facades.push({ x, w, h });
      x += w + rng.range(4, 12);
    }

    // Lit shop windows: the emotional centre of the frame
    const windows = [];
    facades.forEach(({ x: fx, w, h }) => {
      const wy = baseY - h * 0.26;
      const ww = w * 0.36;
      windows.push({ x: r2(fx + w * 0.09), y: r2(wy), w: r2(ww), h: r2(h * 0.2), op: rng.range(0.5, 0.85) });
      windows.push({ x: r2(fx + w * 0.55), y: r2(wy), w: r2(ww), h: r2(h * 0.2), op: rng.range(0.4, 0.8) });
    });

    // Passers-by
    const n = rng.int(2, 4);
    for (let i = 0; i < n; i++) {
      shapes.push(...figure(rng.range(60, W - 60), baseY + rng.range(-4, 14), rng.range(90, 130), rng, 3, "coat"));
    }

    return { shapes, windows, horizon, motes: 22, glow: { x: W * 0.5, y: horizon - 130, r: 420 } };
  },

  /* ---- The apothecary / soda fountain ---------------------------------- */
  pharmacy(rng) {
    const horizon = H * 0.82;
    const shapes = [];
    // Interior back wall
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 1, op: 0.5 });

    // Rows of apothecary jars on shelves
    for (let row = 0; row < 4; row++) {
      const y = H * 0.2 + row * (H * 0.14);
      shapes.push({ k: "rect", x: 60, y: r2(y), width: W - 120, height: 6, depth: 2, op: 0.85 });
      let x = 80;
      while (x < W - 90) {
        const jw = rng.range(16, 30);
        const jh = rng.range(30, 62);
        shapes.push({
          k: "path",
          d: `M${r2(x)},${r2(y)} L${r2(x)},${r2(y - jh + 8)} Q${r2(x)},${r2(y - jh)} ${r2(x + jw / 2)},${r2(y - jh)} Q${r2(x + jw)},${r2(y - jh)} ${r2(x + jw)},${r2(y - jh + 8)} L${r2(x + jw)},${r2(y)} Z`,
          depth: 2,
          op: rng.range(0.55, 0.95)
        });
        x += jw + rng.range(8, 20);
      }
    }

    // Marble counter in the foreground
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: r2(H - horizon), depth: 3 });
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: 8, depth: 2, op: 0.6, fill: "spark" });

    // The soda fountain tap
    const tx = W * rng.range(0.6, 0.76);
    shapes.push({ k: "rect", x: r2(tx - 9), y: r2(horizon - 96), width: 18, height: 96, depth: 3 });
    shapes.push({
      k: "path",
      d: `M${r2(tx - 8)},${r2(horizon - 96)} Q${r2(tx - 8)},${r2(horizon - 128)} ${r2(tx - 46)},${r2(horizon - 122)} L${r2(tx - 46)},${r2(horizon - 104)} Q${r2(tx - 24)},${r2(horizon - 108)} ${r2(tx - 24)},${r2(horizon - 96)} Z`,
      depth: 3
    });
    // A single glass, catching the light
    shapes.push({
      k: "path",
      d: `M${r2(tx - 56)},${r2(horizon)} L${r2(tx - 52)},${r2(horizon - 44)} L${r2(tx - 30)},${r2(horizon - 44)} L${r2(tx - 26)},${r2(horizon)} Z`,
      depth: 3,
      fill: "spark",
      op: 0.5
    });

    return {
      shapes,
      windows: [{ x: 60, y: r2(H * 0.06), w: r2(W * 0.34), h: r2(H * 0.1), op: 0.35 }],
      horizon,
      motes: 40,
      glow: { x: W * 0.28, y: H * 0.18, r: 360 }
    };
  },

  /* ---- Industry: the sawtooth-roofed works ----------------------------- */
  factory(rng) {
    const horizon = H * 0.76;
    const shapes = [];
    shapes.push({ k: "path", d: ridge(rng, { y: horizon - 120, amp: 34 }), depth: 0, op: 0.55 });

    const nSheds = rng.int(2, 3);
    let x = -20;
    for (let i = 0; i < nSheds; i++) {
      const w = (W + 60) / nSheds;
      shapes.push(sawtooth(x, horizon - rng.range(70, 120), w - 14, rng.int(4, 7), rng.range(30, 52), 2));
      x += w;
    }

    const smoke = [];
    const nChim = rng.int(2, 4);
    for (let i = 0; i < nChim; i++) {
      const cx = rng.range(80, W - 80);
      const ch = rng.range(150, 260);
      shapes.push(chimney(cx, horizon - 60, ch, rng, 2));
      let sy = horizon - 60 - ch;
      let sr = rng.range(16, 26);
      for (let p = 0; p < 7; p++) {
        smoke.push({ x: r2(cx + rng.range(-14, 34) - p * rng.range(2, 9)), y: r2(sy), r: r2(sr), op: r2(0.2 - p * 0.024) });
        sy -= sr * rng.range(0.9, 1.4);
        sr *= rng.range(1.14, 1.34);
      }
    }

    // Foreground yard wall + gate
    shapes.push({ k: "rect", x: -20, y: r2(horizon + 40), width: W + 40, height: r2(H - horizon), depth: 3 });
    shapes.push(arch(W * rng.range(0.34, 0.6), horizon + 46, 130, 108, 3));

    const windows = [];
    for (let i = 0; i < 26; i++) {
      windows.push({
        x: r2(rng.range(20, W - 40)),
        y: r2(horizon - rng.range(10, 62)),
        w: 11,
        h: 15,
        op: rng.range(0.25, 0.85)
      });
    }

    return { shapes, windows, smoke, horizon, motes: 34, glow: { x: W * 0.68, y: horizon - 220, r: 400 } };
  },

  /* ---- The laboratory / bench where it was figured out ------------------ */
  laboratory(rng) {
    const horizon = H * 0.74;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 1, op: 0.42 });

    // Tall window behind the bench
    const wx = W * rng.range(0.08, 0.2);
    const windows = [
      { x: r2(wx), y: r2(H * 0.08), w: r2(W * 0.2), h: r2(H * 0.46), op: 0.6 },
      { x: r2(wx + W * 0.23), y: r2(H * 0.08), w: r2(W * 0.2), h: r2(H * 0.46), op: 0.42 }
    ];

    // Bench
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: 16, depth: 3 });
    shapes.push({ k: "rect", x: -20, y: r2(horizon + 16), width: W + 40, height: r2(H - horizon), depth: 3, op: 0.9 });

    // Glassware: flasks, beakers, a retort stand
    let x = W * 0.44;
    while (x < W - 70) {
      const kind = rng.int(0, 2);
      const hgt = rng.range(48, 96);
      if (kind === 0) {
        const bw = rng.range(40, 62);
        shapes.push({
          k: "path",
          d: `M${r2(x + bw * 0.42)},${r2(horizon - hgt)} L${r2(x + bw * 0.58)},${r2(horizon - hgt)} L${r2(x + bw)},${r2(horizon)} L${r2(x)},${r2(horizon)} Z`,
          depth: 3,
          fill: "spark",
          op: rng.range(0.28, 0.5)
        });
        x += bw + rng.range(14, 30);
      } else if (kind === 1) {
        const bw = rng.range(26, 40);
        shapes.push({ k: "rect", x: r2(x), y: r2(horizon - hgt), width: r2(bw), height: r2(hgt), depth: 3, fill: "spark", op: rng.range(0.22, 0.42) });
        x += bw + rng.range(14, 30);
      } else {
        shapes.push({ k: "rect", x: r2(x), y: r2(horizon - 130), width: 6, height: 130, depth: 3 });
        shapes.push({ k: "rect", x: r2(x - 26), y: r2(horizon - 96), width: 60, height: 5, depth: 3 });
        shapes.push({ k: "circle", cx: r2(x + 22), cy: r2(horizon - 74), r: r2(rng.range(15, 22)), depth: 3, fill: "spark", op: 0.34 });
        x += 70;
      }
    }

    // The researcher, hunched over the bench
    shapes.push(...figure(W * rng.range(0.2, 0.34), horizon + 4, rng.range(190, 230), rng, 3, "coat"));

    return { shapes, windows, horizon, motes: 55, glow: { x: wx + W * 0.14, y: H * 0.26, r: 380 } };
  },

  /* ---- The kitchen / hearth: where domestic products are born ----------- */
  kitchen(rng) {
    const horizon = H * 0.68;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: H, depth: 1, op: 0.5 });

    // A tall hearth dominating one side, with the fire as the key light
    const hx = W * rng.range(0.56, 0.66);
    const hw = 330;
    shapes.push(arch(hx, horizon + 40, hw, 330, 2));
    shapes.push({ k: "circle", cx: r2(hx + hw / 2), cy: r2(horizon - 40), r: 150, depth: 1, fill: "sun", op: 0.28 });
    // Logs and flame
    shapes.push({ k: "ellipse", cx: r2(hx + hw / 2), cy: r2(horizon + 30), rx: 88, ry: 22, depth: 3 });
    for (let i = 0; i < rng.int(3, 5); i++) {
      const fx = hx + hw / 2 + rng.range(-56, 56);
      const fh = rng.range(60, 130);
      shapes.push({
        k: "path",
        d: `M${r2(fx - 20)},${r2(horizon + 26)} Q${r2(fx - 5)},${r2(horizon + 26 - fh * 0.55)} ${r2(fx)},${r2(horizon + 26 - fh)} Q${r2(fx + 11)},${r2(horizon + 26 - fh * 0.5)} ${r2(fx + 20)},${r2(horizon + 26)} Z`,
        depth: 3,
        fill: "sun",
        op: rng.range(0.45, 0.9)
      });
    }

    // Copper pots hanging from a rail — hemispheres, not bars
    shapes.push({ k: "rect", x: r2(W * 0.03), y: r2(H * 0.14), width: r2(W * 0.44), height: 5, depth: 2, op: 0.8 });
    const nPots = rng.int(4, 6);
    for (let i = 0; i < nPots; i++) {
      const px = W * 0.07 + i * (W * 0.075) + rng.range(-6, 6);
      const pr = rng.range(20, 34);
      const py = H * 0.14 + rng.range(14, 30);
      shapes.push({ k: "rect", x: r2(px - 1.5), y: r2(H * 0.14), width: 3, height: r2(py - H * 0.14), depth: 2, op: 0.8 });
      shapes.push({
        k: "path",
        d: `M${r2(px - pr)},${r2(py)} A${r2(pr)},${r2(pr * 0.92)} 0 0 0 ${r2(px + pr)},${r2(py)} Z`,
        depth: 2
      });
      shapes.push({ k: "rect", x: r2(px + pr - 2), y: r2(py - 4), width: r2(pr * 0.7), height: 5, depth: 2 });
    }

    // Long worktable across the foreground
    const ty = H * 0.82;
    shapes.push({ k: "rect", x: -30, y: r2(ty), width: W + 60, height: 26, depth: 3 });
    shapes.push({ k: "rect", x: -30, y: r2(ty), width: W + 60, height: 6, depth: 2, fill: "spark", op: 0.3 });
    shapes.push({ k: "rect", x: 90, y: r2(ty + 26), width: 26, height: r2(H - ty), depth: 3 });
    shapes.push({ k: "rect", x: r2(W - 150), y: r2(ty + 26), width: 26, height: r2(H - ty), depth: 3 });

    // Jars, a mixing bowl, a rolling pin
    let jx = 60;
    while (jx < W - 180) {
      const kind = rng.int(0, 2);
      if (kind === 0) {
        const jw = rng.range(30, 50);
        const jh = rng.range(46, 92);
        shapes.push({ k: "rect", x: r2(jx), y: r2(ty - jh), width: r2(jw), height: r2(jh), depth: 3 });
        shapes.push({ k: "rect", x: r2(jx - 3), y: r2(ty - jh - 8), width: r2(jw + 6), height: 9, depth: 3 });
        jx += jw + rng.range(28, 66);
      } else if (kind === 1) {
        const br = rng.range(34, 52);
        shapes.push({
          k: "path",
          d: `M${r2(jx)},${r2(ty - br * 0.8)} A${r2(br)},${r2(br * 0.8)} 0 0 0 ${r2(jx + br * 2)},${r2(ty - br * 0.8)} Z`,
          depth: 3
        });
        jx += br * 2 + rng.range(30, 60);
      } else {
        shapes.push({ k: "rect", x: r2(jx), y: r2(ty - 14), width: r2(rng.range(90, 140)), height: 14, depth: 3 });
        jx += 160;
      }
    }

    return {
      shapes,
      windows: [{ x: r2(W * 0.04), y: r2(H * 0.24), w: r2(W * 0.18), h: r2(H * 0.34), op: 0.5 }],
      horizon,
      motes: 55,
      glow: { x: hx + hw / 2, y: horizon - 30, r: 380 }
    };
  },

  /* ---- Portrait: the founder ------------------------------------------- */
  portrait(rng) {
    const horizon = H * 1.1;
    const shapes = [];
    // Studio backdrop falloff
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: H, depth: 0, op: 0.35 });

    const cx = W * rng.range(0.42, 0.58);
    const baseY = H + 40;
    const height = H * 1.18;
    const headR = height * 0.088;
    const neckY = baseY - height + headR * 2.4;
    const shoulder = height * 0.4;

    // Rim light behind the head
    shapes.push({ k: "circle", cx: r2(cx), cy: r2(neckY - headR * 0.7), r: r2(headR * 2.3), depth: 1, fill: "haze", op: 0.4 });

    // Rim light: a bright crescent offset from the head, drawn *under* the
    // head so only the sliver shows. This is what stops the portrait reading
    // as one undifferentiated blob.
    shapes.push({
      k: "circle",
      cx: r2(cx - headR * 0.16),
      cy: r2(neckY - headR * 1.02),
      r: r2(headR * 1.1),
      depth: 3,
      fill: "spark",
      op: 0.55
    });

    // Shoulders: narrower, with a visible neck so the head separates
    shapes.push({
      k: "path",
      d:
        `M${r2(cx - shoulder * 1.3)},${r2(baseY)} ` +
        `C${r2(cx - shoulder * 1.2)},${r2(neckY + height * 0.19)} ${r2(cx - shoulder * 0.78)},${r2(neckY + height * 0.07)} ${r2(cx - headR * 0.62)},${r2(neckY + height * 0.012)} ` +
        `L${r2(cx + headR * 0.62)},${r2(neckY + height * 0.012)} ` +
        `C${r2(cx + shoulder * 0.78)},${r2(neckY + height * 0.07)} ${r2(cx + shoulder * 1.2)},${r2(neckY + height * 0.19)} ${r2(cx + shoulder * 1.3)},${r2(baseY)} Z`,
      depth: 3
    });
    shapes.push({ k: "circle", cx: r2(cx), cy: r2(neckY - headR * 0.9), r: r2(headR), depth: 3 });

    // Period headwear or a high collar, chosen by seed
    const look = rng.int(0, 2);
    if (look === 0) {
      const brim = headR * 2.2;
      shapes.push({ k: "ellipse", cx: r2(cx), cy: r2(neckY - headR * 1.86), rx: r2(brim), ry: r2(headR * 0.26), depth: 3 });
      shapes.push({ k: "rect", x: r2(cx - headR * 0.86), y: r2(neckY - headR * 3.1), width: r2(headR * 1.72), height: r2(headR * 1.3), depth: 3 });
    } else if (look === 1) {
      // Wing collar and lapels
      shapes.push({
        k: "path",
        d: `M${r2(cx - headR * 0.9)},${r2(neckY + height * 0.012)} L${r2(cx)},${r2(neckY + height * 0.1)} L${r2(cx + headR * 0.9)},${r2(neckY + height * 0.012)} L${r2(cx + headR * 0.4)},${r2(neckY + height * 0.09)} L${r2(cx - headR * 0.4)},${r2(neckY + height * 0.09)} Z`,
        depth: 3,
        fill: "spark",
        op: 0.45
      });
    } else {
      // Swept hair mass
      shapes.push({
        k: "path",
        d: `M${r2(cx - headR * 1.05)},${r2(neckY - headR * 0.95)} Q${r2(cx - headR * 0.3)},${r2(neckY - headR * 2.5)} ${r2(cx + headR * 1.15)},${r2(neckY - headR * 1.35)} Q${r2(cx + headR * 0.4)},${r2(neckY - headR * 1.6)} ${r2(cx - headR * 1.05)},${r2(neckY - headR * 0.95)} Z`,
        depth: 3
      });
    }

    return { shapes, windows: [], horizon, motes: 30, glow: { x: W * 0.24, y: H * 0.2, r: 460 } };
  },

  /* ---- The lone lit window: doubt, obsession, the late shift ------------ */
  window(rng) {
    const horizon = H * 0.86;
    const shapes = [];
    const { d, windows: w } = skyline(rng, { y: horizon, minH: 120, maxH: 380, minW: 70, maxW: 150, windowChance: 0.9, windowSize: 7 });
    shapes.push({ k: "path", d, depth: 1, op: 0.9 });

    // The hero window, oversized and warm
    const hx = W * rng.range(0.3, 0.62);
    const hy = H * rng.range(0.26, 0.44);
    const hw = 150;
    const hh = 190;
    const windows = [...w.map((x) => ({ ...x, op: x.op * 0.4 })), { x: r2(hx), y: r2(hy), w: hw, h: hh, op: 0.92 }];

    // Mullions and a figure inside it
    shapes.push({ k: "rect", x: r2(hx + hw / 2 - 3), y: r2(hy), width: 6, height: hh, depth: 3 });
    shapes.push({ k: "rect", x: r2(hx), y: r2(hy + hh * 0.46), width: hw, height: 6, depth: 3 });
    shapes.push(...figure(hx + hw * 0.32, hy + hh * 0.9, hh * 0.62, rng, 3, "coat"));

    return { shapes, windows, horizon, motes: 20, glow: { x: hx + hw / 2, y: hy + hh / 2, r: 300 } };
  },

  /* ---- The desk: the plan, the ledger, the rejection letter ------------- */
  desk(rng) {
    const horizon = H * 0.62;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 0, op: 0.4 });

    // Chair back, looming behind
    const chx = W * rng.range(0.72, 0.86);
    shapes.push({
      k: "path",
      d: `M${r2(chx - 110)},${r2(H)} L${r2(chx - 100)},${r2(horizon - 150)} Q${r2(chx)},${r2(horizon - 195)} ${r2(chx + 100)},${r2(horizon - 150)} L${r2(chx + 110)},${r2(H)} Z`,
      depth: 2,
      op: 0.85
    });

    // Desktop
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: r2(H - horizon + 20), depth: 3 });
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: 7, depth: 2, fill: "spark", op: 0.26 });

    // Banker's lamp with a real pool of light
    const lx = W * rng.range(0.14, 0.26);
    shapes.push({ k: "circle", cx: r2(lx + 40), cy: r2(horizon - 60), r: 260, depth: 1, fill: "sun", op: 0.2 });
    shapes.push({ k: "rect", x: r2(lx - 7), y: r2(horizon - 150), width: 14, height: 150, depth: 3 });
    shapes.push({ k: "ellipse", cx: r2(lx), cy: r2(horizon), rx: 46, ry: 12, depth: 3 });
    shapes.push({
      k: "path",
      d: `M${r2(lx - 84)},${r2(horizon - 148)} L${r2(lx + 84)},${r2(horizon - 148)} L${r2(lx + 52)},${r2(horizon - 196)} L${r2(lx - 52)},${r2(horizon - 196)} Z`,
      depth: 3
    });
    shapes.push({
      k: "path",
      d: `M${r2(lx - 84)},${r2(horizon - 148)} L${r2(lx + 84)},${r2(horizon - 148)} L${r2(lx + 210)},${r2(H + 20)} L${r2(lx - 210)},${r2(H + 20)} Z`,
      depth: 2,
      fill: "sun",
      op: 0.16
    });

    // Ledger open under the lamp
    shapes.push({
      k: "path",
      d: `M${r2(lx - 130)},${r2(horizon + 76)} L${r2(lx + 4)},${r2(horizon + 52)} L${r2(lx + 142)},${r2(horizon + 76)} L${r2(lx + 152)},${r2(H)} L${r2(lx - 140)},${r2(H)} Z`,
      depth: 3,
      fill: "spark",
      op: 0.62
    });
    for (let i = 0; i < 7; i++) {
      shapes.push({
        k: "rect",
        x: r2(lx + 16),
        y: r2(horizon + 74 + i * 15),
        width: r2(rng.range(40, 118)),
        height: 3,
        depth: 3,
        op: 0.5
      });
    }

    // Scattered correspondence
    for (let i = 0; i < rng.int(4, 7); i++) {
      const px = rng.range(W * 0.34, W * 0.9);
      const py = horizon + rng.range(10, 90);
      const pw = rng.range(120, 210);
      shapes.push({
        k: "rect",
        x: r2(px),
        y: r2(py),
        width: r2(pw),
        height: r2(pw * 0.68),
        depth: 3,
        fill: "spark",
        op: rng.range(0.3, 0.6),
        rot: r2(rng.range(-14, 14)),
        rx: r2(px + pw / 2),
        ry: r2(py + pw * 0.34)
      });
    }

    // Stack of books, inkwell, pen
    let by = horizon;
    for (let i = 0; i < rng.int(2, 4); i++) {
      const bw = rng.range(130, 175);
      shapes.push({ k: "rect", x: r2(W * 0.55 + rng.range(-10, 10)), y: r2(by - 20), width: r2(bw), height: 20, depth: 3 });
      by -= 22;
    }
    shapes.push({ k: "rect", x: r2(W * 0.44), y: r2(horizon - 38), width: 44, height: 38, depth: 3 });
    shapes.push({
      k: "path",
      d: `M${r2(W * 0.455)},${r2(horizon - 38)} L${r2(W * 0.52)},${r2(horizon - 150)} L${r2(W * 0.535)},${r2(horizon - 147)} L${r2(W * 0.47)},${r2(horizon - 35)} Z`,
      depth: 3
    });

    return { shapes, windows: [], horizon, motes: 70, glow: { x: lx, y: horizon - 176, r: 340 } };
  },

  /* ---- The city: scale, arrival, ambition ------------------------------ */
  city(rng) {
    const horizon = H * 0.8;
    const shapes = [];
    const a = skyline(rng, { y: horizon - 30, minH: 130, maxH: 430, minW: 48, maxW: 120, setbacks: true, spires: 0.3, windowChance: 0.85, windowSize: 5 });
    const b = skyline(rng, { y: horizon + 20, minH: 80, maxH: 250, minW: 60, maxW: 150, windowChance: 0.7, windowSize: 6 });
    shapes.push({ k: "path", d: a.d, depth: 1, op: 0.8 });
    shapes.push({ k: "path", d: b.d, depth: 2 });
    shapes.push({ k: "rect", x: -20, y: r2(horizon + 90), width: W + 40, height: r2(H - horizon), depth: 3 });

    return {
      shapes,
      windows: [...a.windows.map((x) => ({ ...x, op: x.op * 0.55 })), ...b.windows],
      horizon,
      motes: 18,
      glow: { x: W * 0.5, y: horizon - 60, r: 500 }
    };
  },

  /* ---- The village / small town it started in -------------------------- */
  village(rng) {
    const horizon = H * 0.74;
    const shapes = [];
    shapes.push({ k: "path", d: ridge(rng, { y: horizon - 150, amp: 60 }), depth: 0, op: 0.5 });
    shapes.push({ k: "path", d: hills(rng, { y: horizon - 40, amp: 55, lobes: 4 }), depth: 1, op: 0.85 });

    let x = rng.range(20, 90);
    while (x < W - 60) {
      const w = rng.range(70, 140);
      shapes.push(house(x, horizon + rng.range(0, 30), w, rng.range(70, 130), rng, 2));
      x += w + rng.range(12, 60);
    }
    // Spire or temple tower
    const sx = W * rng.range(0.5, 0.78);
    shapes.push({ k: "rect", x: r2(sx - 22), y: r2(horizon - 150), width: 44, height: 172, depth: 2 });
    shapes.push({
      k: "path",
      d: `M${r2(sx - 26)},${r2(horizon - 150)} L${r2(sx)},${r2(horizon - 232)} L${r2(sx + 26)},${r2(horizon - 150)} Z`,
      depth: 2
    });

    shapes.push({ k: "path", d: hills(rng, { y: horizon + 90, amp: 40, lobes: 3 }), depth: 3 });
    for (let i = 0; i < rng.int(2, 4); i++) {
      shapes.push(...tree(rng.range(40, W - 40), horizon + rng.range(80, 130), rng.range(110, 190), rng, 3));
    }

    const windows = [];
    for (let i = 0; i < 16; i++) {
      windows.push({ x: r2(rng.range(30, W - 40)), y: r2(horizon - rng.range(0, 60)), w: 9, h: 11, op: rng.range(0.3, 0.9) });
    }
    return { shapes, windows, horizon, motes: 30, glow: { x: W * 0.22, y: horizon - 210, r: 420 } };
  },

  /* ---- Mountains: the hard years, the long climb ----------------------- */
  mountain(rng) {
    const horizon = H * 0.82;
    const shapes = [];
    shapes.push({ k: "path", d: ridge(rng, { y: H * 0.42, amp: 110, steps: 5 }), depth: 0, op: 0.5 });
    shapes.push({ k: "path", d: ridge(rng, { y: H * 0.56, amp: 90, steps: 5 }), depth: 1, op: 0.78 });
    shapes.push({ k: "path", d: ridge(rng, { y: H * 0.7, amp: 70, steps: 4 }), depth: 2 });
    shapes.push({ k: "path", d: hills(rng, { y: horizon + 40, amp: 50, lobes: 3 }), depth: 3 });
    for (let i = 0; i < rng.int(3, 6); i++) {
      shapes.push(...tree(rng.range(20, W - 20), horizon + rng.range(60, 120), rng.range(70, 150), rng, 3));
    }
    return { shapes, windows: [], horizon, motes: 26, glow: { x: W * rng.range(0.2, 0.8), y: H * 0.3, r: 460 } };
  },

  /* ---- Port / trade / export ------------------------------------------- */
  port(rng) {
    const horizon = H * 0.62;
    const shapes = [];
    shapes.push({ k: "path", d: skyline(rng, { y: horizon, minH: 40, maxH: 140, minW: 50, maxW: 120, windowChance: 0.4 }).d, depth: 0, op: 0.55 });

    // Gantry cranes
    for (let i = 0; i < rng.int(2, 4); i++) {
      const cx = rng.range(80, W - 80);
      const ch = rng.range(150, 230);
      shapes.push({ k: "rect", x: r2(cx - 44), y: r2(horizon - ch), width: 8, height: r2(ch), depth: 1 });
      shapes.push({ k: "rect", x: r2(cx + 36), y: r2(horizon - ch), width: 8, height: r2(ch), depth: 1 });
      shapes.push({ k: "rect", x: r2(cx - 90), y: r2(horizon - ch), width: 210, height: 12, depth: 1 });
      shapes.push({ k: "rect", x: r2(cx + 60), y: r2(horizon - ch), width: 6, height: r2(rng.range(40, 90)), depth: 1 });
    }

    // Hull + containers
    const sx = W * rng.range(0.1, 0.4);
    const sw = rng.range(420, 600);
    shapes.push({
      k: "path",
      d: `M${r2(sx)},${r2(horizon)} L${r2(sx + sw)},${r2(horizon)} L${r2(sx + sw - 44)},${r2(horizon + 70)} L${r2(sx + 34)},${r2(horizon + 70)} Z`,
      depth: 2
    });
    let bx = sx + 30;
    while (bx < sx + sw - 60) {
      const bw = rng.range(40, 70);
      const bh = rng.range(24, 76);
      shapes.push({ k: "rect", x: r2(bx), y: r2(horizon - bh), width: r2(bw), height: r2(bh), depth: 2, op: rng.range(0.65, 1) });
      bx += bw + 5;
    }

    // Water: horizontal light bands
    shapes.push({ k: "rect", x: -20, y: r2(horizon + 70), width: W + 40, height: r2(H - horizon), depth: 3, op: 0.92 });
    const windows = [];
    for (let i = 0; i < 26; i++) {
      const wy = horizon + 84 + rng.range(0, H - horizon - 90);
      windows.push({ x: r2(rng.range(0, W)), y: r2(wy), w: r2(rng.range(30, 150)), h: 2, op: rng.range(0.1, 0.42) });
    }
    return { shapes, windows, horizon, motes: 16, glow: { x: W * 0.72, y: horizon - 120, r: 440 } };
  },

  /* ---- Warehouse / logistics / distribution ---------------------------- */
  warehouse(rng) {
    const horizon = H * 0.8;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 0, op: 0.3 });

    // Roof girders in one-point perspective
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const y = H * 0.04 + t * H * 0.2;
      const inset = t * W * 0.2;
      shapes.push({ k: "rect", x: r2(inset), y: r2(y), width: r2(W - inset * 2), height: 6, depth: 1, op: 0.5 + t * 0.4 });
    }

    // Racking, receding
    const rows = 4;
    for (let i = rows; i > 0; i--) {
      const t = i / rows;
      const scale = 0.35 + (1 - t) * 0.75;
      const y = horizon - 40 + (1 - t) * 90;
      const inset = t * W * 0.16;
      let x = inset;
      while (x < W - inset) {
        const uw = rng.range(90, 140) * scale;
        shapes.push(...shelfUnit(rng, x, y, uw, rng.range(180, 300) * scale, rng.int(3, 5), i > 2 ? 1 : 2));
        x += uw + rng.range(16, 40) * scale;
      }
    }

    shapes.push({ k: "rect", x: -20, y: r2(horizon + 60), width: W + 40, height: r2(H - horizon), depth: 3 });
    shapes.push(...figure(W * rng.range(0.12, 0.3), horizon + 96, 150, rng, 3, "coat"));

    return { shapes, windows: [], horizon, motes: 44, glow: { x: W * 0.5, y: H * 0.12, r: 520 } };
  },

  /* ---- Assembly line: the machine that made it cheap ------------------- */
  assembly(rng) {
    const horizon = H * 0.68;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 0, op: 0.28 });

    // Overhead rail with hangers
    shapes.push({ k: "rect", x: -20, y: r2(H * 0.14), width: W + 40, height: 10, depth: 1 });
    for (let i = 0; i < 9; i++) {
      const x = rng.range(20, W - 20);
      shapes.push({ k: "rect", x: r2(x), y: r2(H * 0.14), width: 3, height: r2(rng.range(40, 120)), depth: 1, op: 0.8 });
      shapes.push({ k: "rect", x: r2(x - 16), y: r2(H * 0.14 + rng.range(40, 120)), width: 34, height: 26, depth: 1, op: 0.8 });
    }

    // Conveyor belt across the frame
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: 26, depth: 2 });
    shapes.push({ k: "rect", x: -20, y: r2(horizon + 26), width: W + 40, height: 8, depth: 3, op: 0.7 });
    let bx = -10;
    while (bx < W + 10) {
      const bw = rng.range(30, 52);
      shapes.push({ k: "rect", x: r2(bx), y: r2(horizon - rng.range(30, 58)), width: r2(bw), height: r2(rng.range(30, 58)), depth: 2, op: rng.range(0.7, 1) });
      bx += bw + rng.range(18, 44);
    }

    // Gears at the drive end
    shapes.push(gear(W * 0.9, horizon + 78, 70, 12, 3, 0.9));
    shapes.push(gear(W * 0.78, horizon + 118, 44, 9, 3, 0.7));

    // Line workers
    for (let i = 0; i < rng.int(2, 4); i++) {
      shapes.push(...figure(rng.range(80, W - 160), horizon + 4, rng.range(150, 190), rng, 3, "coat"));
    }
    return { shapes, windows: [], horizon, motes: 50, glow: { x: W * 0.3, y: H * 0.1, r: 460 } };
  },

  /* ---- Hero product on a plinth: the launch --------------------------- */
  hero(rng) {
    const horizon = H * 0.84;
    const shapes = [];
    shapes.push({ k: "circle", cx: r2(W / 2), cy: r2(H * 0.44), r: r2(H * 0.36), depth: 1, fill: "haze", op: 0.32 });

    // Plinth
    shapes.push({ k: "rect", x: r2(W / 2 - 190), y: r2(horizon), width: 380, height: r2(H - horizon), depth: 3 });
    shapes.push({ k: "rect", x: r2(W / 2 - 210), y: r2(horizon - 14), width: 420, height: 16, depth: 3 });

    // Vessel: shoulders, neck, cap — reads as bottle / jar / tube
    const bw = rng.range(120, 175);
    const bh = rng.range(250, 340);
    const neck = bw * rng.range(0.26, 0.4);
    const cx = W / 2;
    const top = horizon - 14 - bh;
    shapes.push({
      k: "path",
      d:
        `M${r2(cx - bw / 2)},${r2(horizon - 14)} ` +
        `L${r2(cx - bw / 2)},${r2(top + bh * 0.36)} ` +
        `C${r2(cx - bw / 2)},${r2(top + bh * 0.16)} ${r2(cx - neck / 2)},${r2(top + bh * 0.2)} ${r2(cx - neck / 2)},${r2(top + bh * 0.08)} ` +
        `L${r2(cx - neck / 2)},${r2(top)} L${r2(cx + neck / 2)},${r2(top)} ` +
        `L${r2(cx + neck / 2)},${r2(top + bh * 0.08)} ` +
        `C${r2(cx + neck / 2)},${r2(top + bh * 0.2)} ${r2(cx + bw / 2)},${r2(top + bh * 0.16)} ${r2(cx + bw / 2)},${r2(top + bh * 0.36)} ` +
        `L${r2(cx + bw / 2)},${r2(horizon - 14)} Z`,
      depth: 3
    });
    // Cap and label band
    shapes.push({ k: "rect", x: r2(cx - neck * 0.62), y: r2(top - 22), width: r2(neck * 1.24), height: 24, depth: 3 });
    shapes.push({
      k: "rect",
      x: r2(cx - bw / 2),
      y: r2(top + bh * 0.5),
      width: r2(bw),
      height: r2(bh * 0.3),
      depth: 2,
      fill: "spark",
      op: 0.34
    });
    // Specular highlight
    shapes.push({ k: "rect", x: r2(cx - bw * 0.36), y: r2(top + bh * 0.14), width: 9, height: r2(bh * 0.72), depth: 2, fill: "spark", op: 0.5 });

    return { shapes, windows: [], horizon, motes: 46, glow: { x: W / 2, y: H * 0.36, r: 420 } };
  },

  /* ---- Retail shelf: the moment of purchase --------------------------- */
  shelf(rng) {
    const horizon = H * 0.92;
    const shapes = [];
    // Aisle depth: back wall, then the gondola face
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: H, depth: 0, op: 0.55 });
    shapes.push({ k: "rect", x: r2(W * 0.02), y: r2(H * 0.04), width: r2(W * 0.96), height: r2(H * 0.9), depth: 1, op: 0.9 });

    // Overhead strip lights spill down the face
    for (let i = 0; i < 3; i++) {
      shapes.push({
        k: "rect",
        x: r2(W * (0.08 + i * 0.3)),
        y: r2(H * 0.015),
        width: r2(W * 0.22),
        height: 10,
        depth: 3,
        fill: "sun",
        op: 0.8
      });
    }

    // Five shelves of facings, each row alternating tone so the grid reads
    const rows = 5;
    const rowH = (H * 0.84) / rows;
    const heroRow = rng.int(1, 3);
    const windows = [];
    for (let rIdx = 0; rIdx < rows; rIdx++) {
      const y = H * 0.06 + rIdx * rowH;
      // shelf board
      shapes.push({ k: "rect", x: r2(W * 0.03), y: r2(y + rowH - 12), width: r2(W * 0.94), height: 12, depth: 3 });
      shapes.push({ k: "rect", x: r2(W * 0.03), y: r2(y + rowH - 12), width: r2(W * 0.94), height: 3, depth: 2, fill: "spark", op: 0.45 });

      if (rIdx === heroRow) {
        windows.push({ x: r2(W * 0.03), y: r2(y), w: r2(W * 0.94), h: r2(rowH - 12), op: 0.26 });
      }

      let x = W * 0.04;
      while (x < W * 0.95) {
        const pw = rng.range(30, 58);
        const ph = rowH * rng.range(0.5, 0.82);
        const facing = rng.int(1, 3); // repeated facings, like real planogram blocks
        for (let f = 0; f < facing && x < W * 0.95; f++) {
          shapes.push({
            k: "rect",
            x: r2(x),
            y: r2(y + rowH - 12 - ph),
            width: r2(pw),
            height: r2(ph),
            depth: rIdx === heroRow ? 2 : 3,
            op: rIdx === heroRow ? 0.95 : rng.range(0.55, 0.85)
          });
          // cap / label band
          shapes.push({
            k: "rect",
            x: r2(x),
            y: r2(y + rowH - 12 - ph * 0.62),
            width: r2(pw),
            height: r2(ph * 0.24),
            depth: 2,
            fill: "spark",
            op: rIdx === heroRow ? 0.55 : 0.2
          });
          x += pw + 3;
        }
        x += rng.range(4, 14);
      }
    }

    // Floor and a shopper's shoulder entering frame
    shapes.push({ k: "rect", x: -20, y: r2(H * 0.92), width: W + 40, height: r2(H * 0.1), depth: 3 });
    shapes.push({
      k: "path",
      d: `M${r2(-40)},${r2(H + 20)} Q${r2(W * 0.1)},${r2(H * 0.62)} ${r2(W * 0.26)},${r2(H + 20)} Z`,
      depth: 3,
      op: 0.95
    });

    return { shapes, windows, horizon, motes: 26, glow: { x: W * 0.5, y: H * 0.05, r: 420 } };
  },

  /* ---- Crowd: the public, the fans, the market ------------------------- */
  crowd(rng) {
    const horizon = H * 0.72;
    const shapes = [];
    shapes.push({ k: "path", d: skyline(rng, { y: horizon - 60, minH: 90, maxH: 260, windowChance: 0.6 }).d, depth: 0, op: 0.5 });

    for (let band = 0; band < 3; band++) {
      const baseY = horizon + 40 + band * 90;
      const hgt = 120 + band * 70;
      let x = -30;
      while (x < W + 30) {
        shapes.push(...figure(x, baseY, hgt * rng.range(0.86, 1.14), rng, 1 + band, rng.chance(0.4) ? "coat" : "stand"));
        x += hgt * rng.range(0.3, 0.5);
      }
    }
    return { shapes, windows: [], horizon, motes: 22, glow: { x: W * 0.5, y: horizon - 160, r: 480 } };
  },

  /* ---- Fire / crisis / near death -------------------------------------- */
  fire(rng) {
    const horizon = H * 0.78;
    const shapes = [];
    const { d, windows } = skyline(rng, { y: horizon, minH: 100, maxH: 300, windowChance: 0.7 });
    shapes.push({ k: "path", d, depth: 2 });

    // The burning structure
    const bx = W * rng.range(0.32, 0.6);
    shapes.push({ k: "rect", x: r2(bx - 110), y: r2(horizon - 300), width: 220, height: 300, depth: 3 });
    const smoke = [];
    let sy = horizon - 300;
    let sr = 40;
    for (let p = 0; p < 9; p++) {
      smoke.push({ x: r2(bx + rng.range(-40, 40) + p * rng.range(-4, 16)), y: r2(sy), r: r2(sr), op: r2(0.3 - p * 0.028) });
      sy -= sr * rng.range(0.7, 1.1);
      sr *= rng.range(1.1, 1.28);
    }
    // Flame licks
    for (let i = 0; i < rng.int(5, 9); i++) {
      const fx = bx + rng.range(-100, 100);
      const fh = rng.range(50, 150);
      shapes.push({
        k: "path",
        d: `M${r2(fx - 22)},${r2(horizon - 300)} Q${r2(fx - 6)},${r2(horizon - 300 - fh * 0.6)} ${r2(fx)},${r2(horizon - 300 - fh)} Q${r2(fx + 10)},${r2(horizon - 300 - fh * 0.5)} ${r2(fx + 22)},${r2(horizon - 300)} Z`,
        depth: 3,
        fill: "sun",
        op: rng.range(0.4, 0.85)
      });
    }
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: r2(H - horizon), depth: 3 });
    for (let i = 0; i < rng.int(3, 6); i++) {
      shapes.push(...figure(rng.range(40, W - 40), H - rng.range(0, 40), rng.range(90, 150), rng, 3, "coat"));
    }
    return {
      shapes,
      windows: windows.map((x) => ({ ...x, op: x.op * 0.5 })),
      smoke,
      horizon,
      motes: 70,
      glow: { x: bx, y: horizon - 220, r: 420 }
    };
  },

  /* ---- Courtroom / lawsuit / regulation -------------------------------- */
  courtroom(rng) {
    const horizon = H * 0.78;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 0, op: 0.34 });

    // Colonnade
    const cols = rng.int(4, 6);
    const gap = W / cols;
    for (let i = 0; i < cols; i++) {
      const x = gap * i + gap * 0.5;
      shapes.push({ k: "rect", x: r2(x - 26), y: r2(H * 0.12), width: 52, height: r2(horizon - H * 0.12), depth: 1, op: 0.85 });
      shapes.push({ k: "rect", x: r2(x - 36), y: r2(H * 0.1), width: 72, height: 22, depth: 1, op: 0.85 });
    }
    shapes.push({ k: "rect", x: -20, y: r2(H * 0.04), width: W + 40, height: 34, depth: 1, op: 0.9 });

    // The bench, raised
    shapes.push({ k: "rect", x: r2(W * 0.24), y: r2(horizon - 30), width: r2(W * 0.52), height: r2(H - horizon + 30), depth: 3 });
    shapes.push(...figure(W * 0.5, horizon - 30, 170, rng, 3, "coat"));

    // Gavel
    const gx = W * 0.68;
    shapes.push({ k: "rect", x: r2(gx), y: r2(horizon - 52), width: 58, height: 20, depth: 3 });
    shapes.push({ k: "rect", x: r2(gx + 22), y: r2(horizon - 44), width: 90, height: 8, depth: 3 });

    return { shapes, windows: [], horizon, motes: 40, glow: { x: W * 0.5, y: H * 0.16, r: 420 } };
  },

  /* ---- Boardroom: the decision ----------------------------------------- */
  boardroom(rng) {
    const horizon = H * 0.66;
    const shapes = [];
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: r2(horizon), depth: 0, op: 0.3 });
    const windows = [
      { x: r2(W * 0.06), y: r2(H * 0.1), w: r2(W * 0.26), h: r2(H * 0.4), op: 0.5 },
      { x: r2(W * 0.68), y: r2(H * 0.1), w: r2(W * 0.26), h: r2(H * 0.4), op: 0.36 }
    ];

    // Pendant lights
    for (let i = 0; i < 3; i++) {
      const x = W * (0.3 + i * 0.2);
      shapes.push({ k: "rect", x: r2(x - 2), y: 0, width: 4, height: r2(H * 0.16), depth: 2 });
      shapes.push({
        k: "path",
        d: `M${r2(x - 46)},${r2(H * 0.22)} L${r2(x + 46)},${r2(H * 0.22)} L${r2(x + 26)},${r2(H * 0.16)} L${r2(x - 26)},${r2(H * 0.16)} Z`,
        depth: 2
      });
      shapes.push({ k: "ellipse", cx: r2(x), cy: r2(H * 0.24), rx: 60, ry: 14, depth: 1, fill: "sun", op: 0.3 });
    }

    // Figures around a long table
    for (let i = 0; i < rng.int(4, 7); i++) {
      shapes.push(...figure(W * (0.1 + i * 0.13) + rng.range(-16, 16), horizon + 10, rng.range(140, 175), rng, 2, "coat"));
    }
    shapes.push({
      k: "path",
      d: `M${r2(W * 0.02)},${r2(horizon + 30)} L${r2(W * 0.98)},${r2(horizon + 30)} L${r2(W * 1.1)},${r2(H)} L${r2(-W * 0.1)},${r2(H)} Z`,
      depth: 3
    });
    shapes.push({
      k: "path",
      d: `M${r2(W * 0.02)},${r2(horizon + 30)} L${r2(W * 0.98)},${r2(horizon + 30)} L${r2(W * 1.02)},${r2(horizon + 42)} L${r2(-W * 0.02)},${r2(horizon + 42)} Z`,
      depth: 2,
      fill: "spark",
      op: 0.22
    });
    return { shapes, windows, horizon, motes: 34, glow: { x: W * 0.5, y: H * 0.22, r: 420 } };
  },

  /* ---- Blueprint / patent / invention ---------------------------------- */
  blueprint(rng) {
    const shapes = [];
    // Drafting grid
    for (let x = 0; x <= W; x += 48) {
      shapes.push({ k: "rect", x: r2(x), y: 0, width: 1, height: H, depth: 1, op: 0.16 });
    }
    for (let y = 0; y <= H; y += 48) {
      shapes.push({ k: "rect", x: 0, y: r2(y), width: W, height: 1, depth: 1, op: 0.16 });
    }
    // Exploded assembly
    const cx = W * 0.5;
    const cy = H * 0.48;
    shapes.push(gear(cx, cy, 130, 14, 3, 0.9));
    shapes.push({ k: "circle", cx: r2(cx), cy: r2(cy), r: 52, depth: 1, fill: "spark", op: 0.28 });
    shapes.push(gear(cx - 210, cy + 80, 76, 10, 3, 0.6));
    shapes.push(gear(cx + 230, cy - 60, 58, 8, 3, 0.5));

    // Dimension lines and callouts
    for (let i = 0; i < rng.int(4, 7); i++) {
      const y = rng.range(H * 0.1, H * 0.9);
      const x1 = rng.range(40, W * 0.4);
      const x2 = x1 + rng.range(120, 380);
      shapes.push({ k: "rect", x: r2(x1), y: r2(y), width: r2(x2 - x1), height: 1.5, depth: 3, fill: "spark", op: 0.45 });
      shapes.push({ k: "rect", x: r2(x1), y: r2(y - 8), width: 1.5, height: 16, depth: 3, fill: "spark", op: 0.45 });
      shapes.push({ k: "rect", x: r2(x2), y: r2(y - 8), width: 1.5, height: 16, depth: 3, fill: "spark", op: 0.45 });
    }
    // Title block
    shapes.push({ k: "rect", x: r2(W - 340), y: r2(H - 150), width: 300, height: 110, depth: 3, fill: "spark", op: 0.12 });
    for (let i = 0; i < 4; i++) {
      shapes.push({ k: "rect", x: r2(W - 320), y: r2(H - 128 + i * 22), width: r2(rng.range(80, 250)), height: 4, depth: 3, fill: "spark", op: 0.35 });
    }
    return { shapes, windows: [], horizon: H, motes: 24, glow: { x: W * 0.5, y: H * 0.45, r: 460 } };
  },

  /* ---- Poster / advertising / the campaign ----------------------------- */
  poster(rng) {
    const horizon = H * 0.88;
    const shapes = [];
    // Brick wall
    shapes.push({ k: "rect", x: 0, y: 0, width: W, height: H, depth: 1, op: 0.4 });
    for (let y = 0; y < H; y += 26) {
      shapes.push({ k: "rect", x: 0, y: r2(y), width: W, height: 1.5, depth: 2, op: 0.2 });
    }

    // Pasted bills, overlapping
    const n = rng.int(3, 5);
    for (let i = 0; i < n; i++) {
      const pw = rng.range(180, 300);
      const ph = pw * rng.range(1.25, 1.55);
      const px = rng.range(20, W - pw - 20);
      const py = rng.range(40, H - ph - 90);
      const tilt = rng.range(-2.5, 2.5);
      shapes.push({
        k: "rect",
        x: r2(px),
        y: r2(py),
        width: r2(pw),
        height: r2(ph),
        depth: 3,
        fill: i === n - 1 ? "spark" : undefined,
        op: i === n - 1 ? 0.72 : rng.range(0.75, 1),
        rot: r2(tilt),
        rx: r2(px + pw / 2),
        ry: r2(py + ph / 2)
      });
      // Headline bars on the topmost bill
      if (i === n - 1) {
        for (let l = 0; l < 3; l++) {
          shapes.push({
            k: "rect",
            x: r2(px + pw * 0.1),
            y: r2(py + ph * (0.16 + l * 0.1)),
            width: r2(pw * rng.range(0.4, 0.8)),
            height: r2(ph * 0.05),
            depth: 3,
            op: 0.8,
            rot: r2(tilt),
            rx: r2(px + pw / 2),
            ry: r2(py + ph / 2)
          });
        }
        shapes.push({
          k: "circle",
          cx: r2(px + pw * 0.5),
          cy: r2(py + ph * 0.65),
          r: r2(pw * 0.18),
          depth: 3,
          op: 0.85,
          rot: r2(tilt),
          rx: r2(px + pw / 2),
          ry: r2(py + ph / 2)
        });
      }
    }
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: r2(H - horizon), depth: 3 });
    return { shapes, windows: [], horizon, motes: 30, glow: { x: W * 0.3, y: H * 0.2, r: 400 } };
  },

  /* ---- Map / global expansion ------------------------------------------ */
  map(rng) {
    const shapes = [];
    const cx = W * 0.5;
    const cy = H * 0.5;
    const R = H * 0.4;

    // Atmosphere ring, then the globe body — kept light so land reads dark on it
    shapes.push({ k: "circle", cx: r2(cx), cy: r2(cy), r: r2(R * 1.2), depth: 1, fill: "haze", op: 0.3 });
    shapes.push({ k: "circle", cx: r2(cx), cy: r2(cy), r: r2(R), depth: 0, op: 0.95 });
    shapes.push({ k: "circle", cx: r2(cx), cy: r2(cy), r: r2(R), depth: 2, fill: "spark", op: 0.14 });

    // Graticule
    for (let i = 1; i < 6; i++) {
      const ry = (R * i) / 6;
      shapes.push({ k: "ellipse", cx: r2(cx), cy: r2(cy), rx: r2(R), ry: r2(ry), depth: 3, fill: "spark", op: 0.3, stroke: true, sw: 1.2 });
    }
    for (let i = 0; i < 7; i++) {
      const rx = (R * (i + 1)) / 7;
      shapes.push({ k: "ellipse", cx: r2(cx), cy: r2(cy), rx: r2(rx), ry: r2(R), depth: 3, fill: "spark", op: 0.24, stroke: true, sw: 1.2 });
    }

    // Landmasses: clustered lobes so they read as continents, not confetti
    for (let c = 0; c < rng.int(3, 5); c++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(R * 0.1, R * 0.62);
      const bx = cx + Math.cos(a) * d;
      const by = cy + Math.sin(a) * d * 0.8;
      for (let i = 0; i < rng.int(3, 6); i++) {
        shapes.push({
          k: "ellipse",
          cx: r2(bx + rng.range(-70, 70)),
          cy: r2(by + rng.range(-46, 46)),
          rx: r2(rng.range(30, 74)),
          ry: r2(rng.range(20, 48)),
          depth: 3,
          fill: "fore",
          op: rng.range(0.55, 0.8)
        });
      }
    }
    // Terminator: the unlit limb
    shapes.push({
      k: "path",
      d: `M${r2(cx)},${r2(cy - R)} A${r2(R)},${r2(R)} 0 0 1 ${r2(cx)},${r2(cy + R)} A${r2(R * 0.5)},${r2(R)} 0 0 0 ${r2(cx)},${r2(cy - R)} Z`,
      depth: 3,
      fill: "fore",
      op: 0.32
    });

    // Trade arcs radiating from one origin
    const ox = cx + Math.cos(rng.range(0, 6.28)) * R * 0.4;
    const oy = cy + Math.sin(rng.range(0, 6.28)) * R * 0.4;
    for (let i = 0; i < rng.int(5, 9); i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(R * 0.5, R * 1.3);
      const tx = ox + Math.cos(a) * d;
      const ty = oy + Math.sin(a) * d * 0.7;
      shapes.push({
        k: "path",
        d: `M${r2(ox)},${r2(oy)} Q${r2((ox + tx) / 2 + rng.range(-90, 90))},${r2((oy + ty) / 2 - rng.range(60, 180))} ${r2(tx)},${r2(ty)}`,
        depth: 3,
        fill: "sun",
        op: rng.range(0.5, 0.9),
        stroke: true,
        sw: 2.4
      });
      shapes.push({ k: "circle", cx: r2(tx), cy: r2(ty), r: r2(rng.range(5, 9)), depth: 3, fill: "sun", op: 0.95 });
    }
    shapes.push({ k: "circle", cx: r2(ox), cy: r2(oy), r: 26, depth: 3, fill: "sun", op: 0.28 });
    shapes.push({ k: "circle", cx: r2(ox), cy: r2(oy), r: 11, depth: 3, fill: "sun", op: 1 });
    return { shapes, windows: [], horizon: H, motes: 40, glow: { x: ox, y: oy, r: 320 } };
  },

  /* ---- Growth chart rendered as landscape ------------------------------ */
  chart(rng) {
    const horizon = H * 0.86;
    const shapes = [];
    const bars = rng.int(11, 17);
    const bw = W / bars;
    let h = rng.range(20, 50);
    const tops = [];
    for (let i = 0; i < bars; i++) {
      h *= rng.range(1.08, 1.42);
      h = Math.min(h, horizon - 60);
      tops.push([bw * i + bw / 2, horizon - h]);
      shapes.push({
        k: "rect",
        x: r2(bw * i + bw * 0.12),
        y: r2(horizon - h),
        width: r2(bw * 0.76),
        height: r2(h),
        depth: i > bars * 0.66 ? 3 : 2,
        op: 0.35 + (i / bars) * 0.65
      });
    }
    // Trend line riding the tops
    shapes.push({
      k: "path",
      d: `M${tops.map(([x, y]) => `${r2(x)},${r2(y)}`).join(" L")}`,
      depth: 3,
      fill: "spark",
      op: 0.9,
      stroke: true,
      sw: 3
    });
    tops.forEach(([x, y], i) => {
      if (i % 3 === 0) shapes.push({ k: "circle", cx: r2(x), cy: r2(y), r: 5, depth: 3, fill: "spark", op: 0.9 });
    });
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: r2(H - horizon), depth: 3 });
    for (let i = 0; i < 6; i++) {
      shapes.push({ k: "rect", x: 0, y: r2(horizon - (i + 1) * ((horizon - 40) / 6)), width: W, height: 1, depth: 1, op: 0.1 });
    }
    return { shapes, windows: [], horizon, motes: 26, glow: { x: W * 0.85, y: horizon - 300, r: 420 } };
  },

  /* ---- Road: the journey, distribution, the long haul ------------------ */
  road(rng) {
    const horizon = H * 0.56;
    const shapes = [];
    shapes.push({ k: "path", d: hills(rng, { y: horizon, amp: 60, lobes: 5 }), depth: 0, op: 0.55 });
    shapes.push({ k: "path", d: hills(rng, { y: horizon + 26, amp: 44, lobes: 4 }), depth: 1, op: 0.85 });

    const vpx = W * rng.range(0.42, 0.58);
    // Road surface, one-point perspective
    shapes.push({
      k: "path",
      d: `M${r2(vpx - 14)},${r2(horizon + 10)} L${r2(vpx + 14)},${r2(horizon + 10)} L${r2(W * 1.15)},${r2(H)} L${r2(-W * 0.15)},${r2(H)} Z`,
      depth: 3
    });
    // Centre line dashes
    let y = horizon + 24;
    let seg = 5;
    while (y < H) {
      const t = (y - horizon) / (H - horizon);
      const wdt = 3 + t * 16;
      shapes.push({ k: "rect", x: r2(vpx - wdt / 2), y: r2(y), width: r2(wdt), height: r2(seg), depth: 2, fill: "spark", op: 0.35 + t * 0.4 });
      y += seg * 2.4;
      seg *= 1.28;
    }
    // Telegraph poles receding
    for (let i = 0; i < 7; i++) {
      const t = i / 7;
      const px = vpx + (1 - t) * 30 + t * t * W * 0.62;
      const py = horizon + 10 + t * t * (H - horizon);
      const ph = 30 + t * t * 260;
      shapes.push({ k: "rect", x: r2(px), y: r2(py - ph), width: r2(2 + t * 8), height: r2(ph), depth: 3 });
      shapes.push({ k: "rect", x: r2(px - ph * 0.16), y: r2(py - ph), width: r2(ph * 0.34), height: r2(2 + t * 5), depth: 3 });
    }
    return { shapes, windows: [], horizon, motes: 30, glow: { x: vpx, y: horizon - 20, r: 420 } };
  },

  /* ---- Fields / plantation / raw material ------------------------------ */
  field(rng) {
    const horizon = H * 0.48;
    const shapes = [];
    shapes.push({ k: "path", d: hills(rng, { y: horizon, amp: 40, lobes: 4 }), depth: 0, op: 0.5 });

    // Furrows converging on a vanishing point
    const vpx = W * rng.range(0.3, 0.7);
    for (let i = -14; i <= 14; i++) {
      const bx = vpx + i * (W / 12);
      shapes.push({
        k: "path",
        d: `M${r2(vpx + i * 6)},${r2(horizon + 4)} L${r2(bx)},${r2(H + 20)} L${r2(bx + W / 26)},${r2(H + 20)} L${r2(vpx + i * 6 + 3)},${r2(horizon + 4)} Z`,
        depth: i % 2 === 0 ? 2 : 3,
        op: 0.5 + Math.abs(i) * 0.03
      });
    }
    for (let i = 0; i < rng.int(2, 4); i++) {
      shapes.push(...tree(rng.range(30, W - 30), horizon + rng.range(20, 60), rng.range(70, 130), rng, 1));
    }
    shapes.push(...figure(W * rng.range(0.14, 0.34), H - rng.range(0, 70), rng.range(180, 240), rng, 3, "coat"));
    return { shapes, windows: [], horizon, motes: 44, glow: { x: vpx, y: horizon - 60, r: 480 } };
  },

  /* ---- Broadcast tower: mass media, the ad that changed everything ----- */
  tower(rng) {
    const horizon = H * 0.84;
    const shapes = [];
    shapes.push({ k: "path", d: ridge(rng, { y: horizon - 60, amp: 40 }), depth: 0, op: 0.45 });

    const tx = W * rng.range(0.4, 0.6);
    const th = H * 0.72;
    const baseW = 130;
    shapes.push({
      k: "path",
      d: `M${r2(tx - baseW)},${r2(horizon)} L${r2(tx - 14)},${r2(horizon - th)} L${r2(tx + 14)},${r2(horizon - th)} L${r2(tx + baseW)},${r2(horizon)} Z`,
      depth: 3
    });
    // Lattice cross-bracing
    for (let i = 0; i < 12; i++) {
      const t = i / 12;
      const y = horizon - t * th;
      const wdt = baseW * (1 - t) + 14 * t;
      shapes.push({ k: "rect", x: r2(tx - wdt), y: r2(y), width: r2(wdt * 2), height: 3, depth: 3, op: 0.85 });
    }
    // Broadcast rings
    const ty = horizon - th - 10;
    for (let i = 1; i <= 4; i++) {
      shapes.push({ k: "circle", cx: r2(tx), cy: r2(ty), r: r2(i * 78), depth: 2, fill: "spark", op: 0.3 / i, stroke: true, sw: 2 });
    }
    shapes.push({ k: "circle", cx: r2(tx), cy: r2(ty), r: 11, depth: 3, fill: "sun", op: 1 });
    shapes.push({ k: "rect", x: -20, y: r2(horizon), width: W + 40, height: r2(H - horizon), depth: 3 });
    return { shapes, windows: [], horizon, motes: 24, glow: { x: tx, y: ty, r: 380 } };
  },

  /* ---- Circuit / silicon / the technology chapter ---------------------- */
  circuit(rng) {
    const shapes = [];
    const grid = 40;
    // Traces: orthogonal walks
    for (let i = 0; i < rng.int(14, 22); i++) {
      let x = Math.round(rng.range(0, W / grid)) * grid;
      let y = Math.round(rng.range(0, H / grid)) * grid;
      let d = `M${x},${y}`;
      const steps = rng.int(3, 8);
      for (let s = 0; s < steps; s++) {
        if (rng.chance(0.5)) x += grid * rng.int(-3, 3);
        else y += grid * rng.int(-3, 3);
        d += ` L${x},${y}`;
      }
      shapes.push({ k: "path", d, depth: rng.chance(0.5) ? 2 : 3, fill: "spark", op: rng.range(0.16, 0.5), stroke: true, sw: 2 });
      shapes.push({ k: "circle", cx: x, cy: y, r: 5, depth: 3, fill: "spark", op: 0.7 });
    }
    // The die at the centre
    const cw = 300;
    const ch = 300;
    shapes.push({ k: "rect", x: r2(W / 2 - cw / 2), y: r2(H / 2 - ch / 2), width: cw, height: ch, depth: 3 });
    shapes.push({ k: "rect", x: r2(W / 2 - cw / 2 + 26), y: r2(H / 2 - ch / 2 + 26), width: cw - 52, height: ch - 52, depth: 2, fill: "spark", op: 0.18 });
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14;
      shapes.push({ k: "rect", x: r2(W / 2 - cw / 2 - 26), y: r2(H / 2 - ch / 2 + t * ch - 3), width: 26, height: 6, depth: 3 });
      shapes.push({ k: "rect", x: r2(W / 2 + cw / 2), y: r2(H / 2 - ch / 2 + t * ch - 3), width: 26, height: 6, depth: 3 });
      shapes.push({ k: "rect", x: r2(W / 2 - cw / 2 + t * cw - 3), y: r2(H / 2 - ch / 2 - 26), width: 6, height: 26, depth: 3 });
      shapes.push({ k: "rect", x: r2(W / 2 - cw / 2 + t * cw - 3), y: r2(H / 2 + ch / 2), width: 6, height: 26, depth: 3 });
    }
    return { shapes, windows: [], horizon: H, motes: 36, glow: { x: W / 2, y: H / 2, r: 400 } };
  },

  /* ---- Stadium / sponsorship / sport ----------------------------------- */
  stadium(rng) {
    const horizon = H * 0.56;
    const shapes = [];

    // Far stand, curving away
    shapes.push({
      k: "path",
      d: `M${r2(-W * 0.08)},${r2(horizon + 40)} Q${r2(W / 2)},${r2(H * 0.16)} ${r2(W * 1.08)},${r2(horizon + 40)} L${r2(W * 1.08)},${r2(horizon + 120)} Q${r2(W / 2)},${r2(H * 0.42)} ${r2(-W * 0.08)},${r2(horizon + 120)} Z`,
      depth: 1,
      op: 0.9
    });
    // Roof canopy over it
    shapes.push({
      k: "path",
      d: `M${r2(-W * 0.1)},${r2(H * 0.3)} Q${r2(W / 2)},${r2(H * 0.02)} ${r2(W * 1.1)},${r2(H * 0.3)} L${r2(W * 1.1)},${r2(H * 0.36)} Q${r2(W / 2)},${r2(H * 0.09)} ${r2(-W * 0.1)},${r2(H * 0.36)} Z`,
      depth: 3
    });

    // Packed terraces: dot bands following the bowl curve
    for (let row = 0; row < 7; row++) {
      const t = row / 7;
      let x = -20;
      while (x < W + 20) {
        const curve = Math.sin((x / W) * Math.PI);
        const yy = horizon + 44 + t * 74 - curve * (74 - t * 30);
        shapes.push({
          k: "circle",
          cx: r2(x),
          cy: r2(yy),
          r: r2(4 + t * 3.4),
          depth: t < 0.5 ? 2 : 3,
          fill: rng.chance(0.2) ? "spark" : undefined,
          op: rng.range(0.45, 1)
        });
        x += rng.range(11, 19);
      }
    }

    // Four floodlight pylons, the classic silhouette
    for (const fx of [W * 0.07, W * 0.31, W * 0.69, W * 0.93]) {
      const topY = H * 0.05;
      shapes.push({ k: "rect", x: r2(fx - 6), y: r2(topY), width: 12, height: r2(horizon + 60 - topY), depth: 3 });
      shapes.push({ k: "rect", x: r2(fx - 54), y: r2(topY - 10), width: 108, height: 46, depth: 3 });
      for (let i = 0; i < 4; i++) {
        shapes.push({ k: "circle", cx: r2(fx - 38 + i * 25), cy: r2(topY + 12), r: 9, depth: 3, fill: "sun", op: 0.95 });
      }
      shapes.push({ k: "circle", cx: r2(fx), cy: r2(topY + 12), r: 110, depth: 1, fill: "sun", op: 0.16 });
      // beam onto the pitch
      shapes.push({
        k: "path",
        d: `M${r2(fx - 46)},${r2(topY + 24)} L${r2(fx + 46)},${r2(topY + 24)} L${r2(W / 2 + (fx - W / 2) * 0.2 + 300)},${H + 20} L${r2(W / 2 + (fx - W / 2) * 0.2 - 300)},${H + 20} Z`,
        depth: 2,
        fill: "sun",
        op: 0.075
      });
    }

    // The pitch, lit
    shapes.push({
      k: "ellipse",
      cx: r2(W / 2),
      cy: r2(H * 1.14),
      rx: r2(W * 0.52),
      ry: r2(H * 0.36),
      depth: 3,
      fill: "spark",
      op: 0.3
    });
    shapes.push({
      k: "ellipse",
      cx: r2(W / 2),
      cy: r2(H * 1.14),
      rx: r2(W * 0.2),
      ry: r2(H * 0.14),
      depth: 3,
      fill: "spark",
      op: 0.45,
      stroke: true,
      sw: 3
    });

    return { shapes, windows: [], horizon, motes: 34, glow: { x: W / 2, y: H * 0.1, r: 520 } };
  },

  /* ---- Train: expansion, the railway age ------------------------------- */
  train(rng) {
    const horizon = H * 0.66;
    const shapes = [];
    shapes.push({ k: "path", d: hills(rng, { y: horizon - 40, amp: 50, lobes: 4 }), depth: 0, op: 0.5 });

    const baseY = horizon + 90;
    // Locomotive
    const lx = W * rng.range(0.08, 0.2);
    shapes.push({ k: "rect", x: r2(lx), y: r2(baseY - 120), width: 300, height: 120, depth: 3 });
    shapes.push({ k: "rect", x: r2(lx + 210), y: r2(baseY - 190), width: 100, height: 74, depth: 3 });
    shapes.push({ k: "rect", x: r2(lx + 46), y: r2(baseY - 178), width: 40, height: 62, depth: 3 });
    for (const wx of [lx + 50, lx + 130, lx + 220, lx + 275]) {
      shapes.push({ k: "circle", cx: r2(wx), cy: r2(baseY), r: r2(rng.range(26, 40)), depth: 3 });
    }
    // Carriages
    let cx = lx + 320;
    const windows = [];
    while (cx < W + 60) {
      const cw = rng.range(180, 240);
      shapes.push({ k: "rect", x: r2(cx), y: r2(baseY - 108), width: r2(cw), height: 108, depth: 3 });
      for (let i = 0; i < Math.floor(cw / 44); i++) {
        windows.push({ x: r2(cx + 16 + i * 44), y: r2(baseY - 88), w: 28, h: 34, op: rng.range(0.35, 0.9) });
      }
      for (const wx of [cx + 40, cx + cw - 40]) {
        shapes.push({ k: "circle", cx: r2(wx), cy: r2(baseY), r: 22, depth: 3 });
      }
      cx += cw + 24;
    }
    // Steam
    const smoke = [];
    let sy = baseY - 190;
    let sr = 26;
    for (let p = 0; p < 8; p++) {
      smoke.push({ x: r2(lx + 66 + p * rng.range(18, 44)), y: r2(sy), r: r2(sr), op: r2(0.26 - p * 0.026) });
      sy -= sr * rng.range(0.4, 0.8);
      sr *= rng.range(1.1, 1.3);
    }
    shapes.push({ k: "rect", x: -20, y: r2(baseY + 6), width: W + 40, height: 10, depth: 3 });
    shapes.push({ k: "rect", x: -20, y: r2(baseY + 30), width: W + 40, height: r2(H - baseY), depth: 3, op: 0.95 });
    return { shapes, windows, smoke, horizon, motes: 30, glow: { x: W * 0.8, y: horizon - 100, r: 420 } };
  },

  /* ---- Ship / ocean crossing ------------------------------------------- */
  ship(rng) {
    const horizon = H * 0.58;
    const shapes = [];
    const sx = W * rng.range(0.3, 0.6);
    const hull = rng.range(320, 460);
    const smoke = [];
    shapes.push({
      k: "path",
      d: `M${r2(sx - hull / 2)},${r2(horizon - 6)} L${r2(sx + hull / 2)},${r2(horizon - 6)} L${r2(sx + hull / 2 - 60)},${r2(horizon + 44)} L${r2(sx - hull / 2 + 40)},${r2(horizon + 44)} Z`,
      depth: 3
    });
    // Masts and sails, or a funnel — decided by seed
    if (rng.chance(0.55)) {
      for (let i = 0; i < 3; i++) {
        const mx = sx - hull * 0.3 + i * hull * 0.3;
        const mh = rng.range(180, 260);
        shapes.push({ k: "rect", x: r2(mx - 3), y: r2(horizon - 6 - mh), width: 6, height: r2(mh), depth: 3 });
        for (let s = 0; s < 2; s++) {
          const sw2 = mh * rng.range(0.3, 0.45);
          const sy = horizon - 6 - mh + 20 + s * mh * 0.42;
          shapes.push({
            k: "path",
            d: `M${r2(mx)},${r2(sy)} Q${r2(mx + sw2 * 0.8)},${r2(sy + mh * 0.18)} ${r2(mx)},${r2(sy + mh * 0.36)} Z`,
            depth: 3,
            fill: "spark",
            op: 0.5
          });
        }
      }
    } else {
      shapes.push({ k: "rect", x: r2(sx - 40), y: r2(horizon - 130), width: 80, height: 126, depth: 3 });
      let sy = horizon - 130;
      let sr = 22;
      for (let p = 0; p < 7; p++) {
        smoke.push({ x: r2(sx + p * rng.range(14, 40)), y: r2(sy), r: r2(sr), op: r2(0.24 - p * 0.026) });
        sy -= sr * 0.6;
        sr *= 1.24;
      }
    }
    // Sea
    shapes.push({ k: "rect", x: -20, y: r2(horizon + 40), width: W + 40, height: r2(H - horizon), depth: 3, op: 0.92 });
    const windows = [];
    for (let i = 0; i < 30; i++) {
      windows.push({
        x: r2(rng.range(0, W)),
        y: r2(horizon + 50 + rng.range(0, H - horizon - 56)),
        w: r2(rng.range(24, 130)),
        h: 2,
        op: rng.range(0.1, 0.4)
      });
    }
    return { shapes, windows, smoke, horizon, motes: 20, glow: { x: sx, y: horizon - 180, r: 460 } };
  },

  /**
   * Abstract: used for lesson, idea and closing chapters. Deliberately not
   * random noise — it is a light source refracting through stacked planes,
   * which keeps the closing frames feeling composed rather than leftover.
   */
  abstract(rng) {
    const shapes = [];
    const cx = W * rng.range(0.34, 0.66);
    const cy = H * rng.range(0.28, 0.46);

    // Concentric aperture rings
    for (let i = 7; i > 0; i--) {
      shapes.push({
        k: "circle",
        cx: r2(cx),
        cy: r2(cy),
        r: r2(i * rng.range(46, 62)),
        depth: 3,
        fill: "spark",
        op: r2(0.06 + (7 - i) * 0.035),
        stroke: true,
        sw: r2(1 + (7 - i) * 0.5)
      });
    }

    // Refracted planes fanning from the source to the base of the frame
    const planes = rng.int(4, 6);
    for (let i = 0; i < planes; i++) {
      const a1 = (i / planes) * Math.PI + rng.range(-0.12, 0.12);
      const spread = rng.range(0.16, 0.4);
      const reach = rng.range(H * 0.9, H * 1.5);
      shapes.push({
        k: "path",
        d:
          `M${r2(cx)},${r2(cy)} ` +
          `L${r2(cx + Math.cos(a1) * reach)},${r2(cy + Math.sin(a1) * reach)} ` +
          `L${r2(cx + Math.cos(a1 + spread) * reach)},${r2(cy + Math.sin(a1 + spread) * reach)} Z`,
        depth: 2,
        fill: i % 2 ? "spark" : "haze",
        op: rng.range(0.07, 0.18)
      });
    }

    // Solid geometry catching the light
    for (let i = 0; i < rng.int(2, 4); i++) {
      const s = rng.range(90, 210);
      const px = rng.range(W * 0.1, W * 0.85);
      const py = rng.range(H * 0.4, H * 0.85);
      shapes.push({
        k: "rect",
        x: r2(px),
        y: r2(py),
        width: r2(s),
        height: r2(s * rng.range(0.5, 1.3)),
        depth: 3,
        op: rng.range(0.6, 0.95),
        rot: r2(rng.range(-24, 24)),
        rx: r2(px + s / 2),
        ry: r2(py + s / 2)
      });
    }

    shapes.push({ k: "circle", cx: r2(cx), cy: r2(cy), r: 22, depth: 3, fill: "sun", op: 0.9 });
    return { shapes, windows: [], horizon: H * 0.7, motes: 46, glow: { x: cx, y: cy, r: 420 } };
  }
};

/* Aliases keep authoring vocabulary rich without duplicating generators. */
const ALIASES = {
  origin: "storefront",
  street: "storefront",
  shop: "storefront",
  apothecary: "pharmacy",
  soda: "pharmacy",
  chemist: "pharmacy",
  works: "factory",
  mill: "factory",
  industry: "factory",
  plant: "factory",
  lab: "laboratory",
  research: "laboratory",
  experiment: "laboratory",
  invention: "blueprint",
  patent: "blueprint",
  design: "blueprint",
  founder: "portrait",
  person: "portrait",
  legacy: "portrait",
  hearth: "kitchen",
  home: "kitchen",
  domestic: "kitchen",
  night: "window",
  doubt: "window",
  obsession: "window",
  ledger: "desk",
  rejection: "desk",
  letter: "desk",
  plan: "desk",
  metropolis: "city",
  arrival: "city",
  town: "village",
  childhood: "village",
  struggle: "mountain",
  climb: "mountain",
  trade: "port",
  export: "port",
  logistics: "warehouse",
  distribution: "warehouse",
  supply: "warehouse",
  line: "assembly",
  manufacturing: "assembly",
  scale: "assembly",
  product: "hero",
  launch: "hero",
  packaging: "hero",
  bottle: "hero",
  retail: "shelf",
  store: "shelf",
  purchase: "shelf",
  public: "crowd",
  fans: "crowd",
  market: "crowd",
  crisis: "fire",
  disaster: "fire",
  neardeath: "fire",
  lawsuit: "courtroom",
  regulation: "courtroom",
  trial: "courtroom",
  decision: "boardroom",
  meeting: "boardroom",
  strategy: "boardroom",
  advertising: "poster",
  campaign: "poster",
  marketing: "poster",
  global: "map",
  expansion: "map",
  world: "map",
  growth: "chart",
  revenue: "chart",
  numbers: "chart",
  today: "chart",
  journey: "road",
  route: "road",
  farm: "field",
  harvest: "field",
  raw: "field",
  broadcast: "tower",
  television: "tower",
  media: "tower",
  tech: "circuit",
  technology: "circuit",
  digital: "circuit",
  sport: "stadium",
  sponsorship: "stadium",
  railway: "train",
  rail: "train",
  ocean: "ship",
  voyage: "ship",
  lesson: "abstract",
  idea: "abstract",
  future: "abstract"
};

export const MOTIF_NAMES = Object.keys(MOTIFS);

export function resolveMotif(name) {
  if (!name) return "abstract";
  const key = String(name).toLowerCase().replace(/[^a-z]/g, "");
  if (MOTIFS[key]) return key;
  if (ALIASES[key]) return ALIASES[key];
  return "abstract";
}

export function buildScene(motifName, rng) {
  const key = resolveMotif(motifName);
  return { key, ...MOTIFS[key](rng) };
}
