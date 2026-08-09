/**
 * Internal proof sheet. Renders every motif so the art engine can be judged by
 * eye rather than by assertion. Not linked from the app; not indexed.
 * Visit /artlab.html in dev. ?mode=stocks shows the film-stock matrix instead.
 */
import React from "react";
import { createRoot } from "react-dom/client";
import ChapterArt from "./art/ChapterArt.jsx";
import { MOTIF_NAMES } from "./art/motifs.js";
import { STOCKS } from "./art/palettes.js";
import "./styles/tokens.css";
import "./styles/base.css";

const BRANDS = ["#c8102e", "#00539f", "#e5a00d", "#4b7f52", "#7b3fa0", "#d94f2b", null];
const ERAS = Object.keys(STOCKS);
const mode = new URLSearchParams(location.search).get("mode") || "motifs";

function Cell({ seed, motif, era, brand, label }) {
  return (
    <div>
      <ChapterArt seed={seed} motif={motif} era={era} brandColor={brand} defer={false} ratio="16 / 10" />
      <div style={{ fontSize: "0.72rem", color: "var(--ink-mute)", marginTop: 5, letterSpacing: "0.04em" }}>{label}</div>
    </div>
  );
}

function Grid({ children, cols = 4 }) {
  return <div style={{ display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: "14px" }}>{children}</div>;
}

function Lab() {
  return (
    <div style={{ padding: "2rem 2.5rem 4rem" }}>
      <h1 style={{ fontSize: "2rem", marginBottom: "0.4rem" }}>Art Lab</h1>
      <p style={{ color: "var(--ink-mute)", marginBottom: "2rem" }}>
        {MOTIF_NAMES.length} motifs · {ERAS.length} film stocks ·{" "}
        <a href="?mode=motifs" style={{ textDecoration: "underline" }}>motifs</a> ·{" "}
        <a href="?mode=stocks" style={{ textDecoration: "underline" }}>stocks</a>
      </p>

      {mode === "motifs" ? (
        <Grid cols={4}>
          {MOTIF_NAMES.map((m, i) => (
            <Cell
              key={m}
              seed={`proof:${m}`}
              motif={m}
              era={ERAS[(i * 5) % ERAS.length]}
              brand={BRANDS[i % BRANDS.length]}
              label={`${m} · ${ERAS[(i * 5) % ERAS.length]}`}
            />
          ))}
        </Grid>
      ) : (
        <Grid cols={4}>
          {ERAS.flatMap((era) =>
            ["storefront", "factory", "city", "hero"].map((m) => (
              <Cell key={era + m} seed={`stock:${era}:${m}`} motif={m} era={era} brand={BRANDS[2]} label={`${era} · ${m}`} />
            ))
          )}
        </Grid>
      )}
    </div>
  );
}

const style = document.createElement("style");
style.textContent = `.artframe{position:relative;overflow:hidden;border-radius:8px;background:var(--bg-sunken);margin:0}
.art{width:100%;height:100%;object-fit:cover;display:block}`;
document.head.appendChild(style);

createRoot(document.getElementById("root")).render(<Lab />);
