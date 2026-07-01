import React, { useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  BookOpen,
  Boxes,
  ExternalLink,
  Pause,
  Play,
  Printer,
  Sparkles
} from "lucide-react";
import { cases, lenses } from "./cases";
import "./styles.css";

const lensMap = {
  Origin: "origin",
  Breakthrough: "breakthrough",
  "Business model": "model",
  "Different move": "different",
  Lesson: "lesson"
};

function ProductIcon({ type }) {
  return (
    <svg className={`product-icon product-icon--${type}`} viewBox="0 0 80 80" aria-hidden="true">
      {type === "bottle" && (
        <>
          <rect x="31" y="8" width="18" height="13" rx="4" />
          <path d="M24 27c0-5 5-8 16-8s16 3 16 8v39c0 4-3 7-7 7H31c-4 0-7-3-7-7V27Z" />
          <path d="M30 43h20" />
        </>
      )}
      {type === "drop" && (
        <>
          <path d="M40 8c13 17 22 29 22 42 0 14-9 24-22 24S18 64 18 50C18 37 27 25 40 8Z" />
          <path d="M32 54c3 5 9 8 16 5" />
        </>
      )}
      {type === "bandage" && (
        <>
          <rect x="12" y="28" width="56" height="24" rx="12" transform="rotate(-10 40 40)" />
          <rect x="32" y="30" width="16" height="20" rx="5" transform="rotate(-10 40 40)" />
          <circle cx="37" cy="37" r="1.5" />
          <circle cx="43" cy="43" r="1.5" />
        </>
      )}
      {type === "note" && (
        <>
          <path d="M20 15h40v42L47 69H20V15Z" />
          <path d="M47 57v12l13-12H47Z" />
          <path d="M29 30h22M29 42h16" />
        </>
      )}
      {type === "noodles" && (
        <>
          <path d="M18 23h44l-5 40H23L18 23Z" />
          <path d="M24 32c8 6 24-6 32 0M25 43c8 6 22-5 30 0" />
          <path d="M31 58h18" />
        </>
      )}
      {type === "jar" && (
        <>
          <rect x="25" y="12" width="30" height="12" rx="4" />
          <path d="M21 29c0-4 3-7 7-7h24c4 0 7 3 7 7v34c0 5-4 9-9 9H30c-5 0-9-4-9-9V29Z" />
          <path d="M29 46h22" />
        </>
      )}
      {type === "razor" && (
        <>
          <rect x="18" y="14" width="44" height="18" rx="5" />
          <path d="M24 23h32M40 32v36M33 68h14" />
        </>
      )}
      {type === "tin" && (
        <>
          <ellipse cx="40" cy="25" rx="24" ry="10" />
          <path d="M16 25v28c0 6 11 11 24 11s24-5 24-11V25" />
          <path d="M25 42h30" />
        </>
      )}
      {type === "tube" && (
        <>
          <path d="M18 27h45l-9 37H23L18 27Z" />
          <path d="M60 31l8 3-8 11" />
          <path d="M28 43h22" />
        </>
      )}
      {type === "glue" && (
        <>
          <path d="M33 9h14l3 13H30l3-13Z" />
          <path d="M24 25h32l8 42c1 4-2 7-6 7H22c-4 0-7-3-6-7l8-42Z" />
          <path d="M28 50h24" />
        </>
      )}
    </svg>
  );
}

function CaseTabs({ activeIndex, setActiveIndex }) {
  return (
    <nav className="case-tabs" aria-label="Product case studies">
      {cases.map((item, index) => (
        <button
          key={item.id}
          className={`case-tab ${index === activeIndex ? "is-active" : ""}`}
          style={{ "--case-color": item.color }}
          onClick={() => setActiveIndex(index)}
        >
          <span className="case-tab__index">{String(index + 1).padStart(2, "0")}</span>
          <span>{item.name}</span>
        </button>
      ))}
    </nav>
  );
}

function Shelf({ activeIndex, setActiveIndex, tourOn }) {
  return (
    <section className="shelf" aria-label="Interactive product shelf">
      <div className="shelf__image-wrap">
        <img src="/product-shelf.png" alt="Illustrated shelf of everyday product objects" />
        <span className="shelf__shine" />
      </div>
      <div className="shelf__rail">
        <span
          className="shelf__progress"
          style={{ width: `${((activeIndex + 1) / cases.length) * 100}%` }}
        />
        {cases.map((item, index) => (
          <button
            key={item.id}
            className={`shelf-item ${index === activeIndex ? "is-active" : ""} ${
              tourOn ? "is-touring" : ""
            }`}
            style={{ "--case-color": item.color, "--case-accent": item.accent }}
            onClick={() => setActiveIndex(index)}
            aria-label={`Open ${item.name} case study`}
          >
            <ProductIcon type={item.icon} />
            <span>{item.object}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

function StoryPanel({ active, selectedLens, setSelectedLens }) {
  const key = lensMap[selectedLens];

  return (
    <article className="story-panel" style={{ "--case-color": active.color }}>
      <div className="story-panel__topline">
        <span>{active.company}</span>
        <span>{active.year}</span>
      </div>
      <h2>{active.name}</h2>
      <p className="thesis">{active.thesis}</p>
      <div className="lens-tabs" role="tablist" aria-label="Case study lenses">
        {lenses.map((lens) => (
          <button
            key={lens}
            role="tab"
            aria-selected={selectedLens === lens}
            className={selectedLens === lens ? "is-active" : ""}
            onClick={() => setSelectedLens(lens)}
          >
            {lens}
          </button>
        ))}
      </div>
      <div className="lens-card">
        <h3>{selectedLens}</h3>
        <p>{active[key]}</p>
      </div>
      <div className="quick-grid" aria-label="Case study summary">
        <div>
          <span>Breakthrough</span>
          <strong>{active.breakthrough}</strong>
        </div>
        <div>
          <span>Lesson</span>
          <strong>{active.lesson}</strong>
        </div>
      </div>
      <div className="source-row">
        {active.sources.map((source) => (
          <a key={source.url} href={source.url} target="_blank" rel="noreferrer">
            {source.label}
            <ExternalLink size={14} />
          </a>
        ))}
      </div>
    </article>
  );
}

function InsightStrip({ active }) {
  return (
    <section className="insight-strip" aria-label="Consultant framing">
      <div>
        <BookOpen size={20} />
        <span>Case angle</span>
        <strong>{active.thesis}</strong>
      </div>
      <div>
        <Boxes size={20} />
        <span>Business model</span>
        <strong>{active.model}</strong>
      </div>
      <div>
        <Sparkles size={20} />
        <span>What to copy</span>
        <strong>{active.lesson}</strong>
      </div>
    </section>
  );
}

function DocumentDraft() {
  return (
    <section className="document-draft" id="document">
      <div className="section-heading">
        <h2>Top 10 Everyday Product Case Studies</h2>
        <p>
          A consultant-ready shortlist for a longer document: each one has a concrete origin
          story, a business-model hook, and a lesson a founder or product team can use.
        </p>
      </div>
      <div className="draft-list">
        {cases.map((item, index) => (
          <article key={item.id} className="draft-row" style={{ "--case-color": item.color }}>
            <span className="draft-row__number">{String(index + 1).padStart(2, "0")}</span>
            <div>
              <h3>{item.name}</h3>
              <p>{item.thesis}</p>
            </div>
            <a href={item.sources[0].url} target="_blank" rel="noreferrer">
              Source
              <ArrowRight size={15} />
            </a>
          </article>
        ))}
      </div>
    </section>
  );
}

function App() {
  const [activeIndex, setActiveIndex] = useState(0);
  const [selectedLens, setSelectedLens] = useState("Origin");
  const [tourOn, setTourOn] = useState(false);
  const active = cases[activeIndex];
  const percent = useMemo(() => Math.round(((activeIndex + 1) / cases.length) * 100), [activeIndex]);

  useEffect(() => {
    if (!tourOn) return undefined;
    const id = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % cases.length);
    }, 3600);
    return () => window.clearInterval(id);
  }, [tourOn]);

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Everyday Breakthroughs home">
          <span className="brand__mark">EB</span>
          <span>Everyday Breakthroughs</span>
        </a>
        <div className="topbar__actions">
          <a href="#document">Document list</a>
          <button onClick={() => window.print()} className="ghost-button">
            <Printer size={16} />
            Print brief
          </button>
        </div>
      </header>

      <section className="hero" id="top">
        <div className="hero__copy">
          <h1>Everyday products, breakthrough strategy.</h1>
          <p>
            Explore how tiny household objects became durable companies: the origin, the
            wedge, the business model, the unusual move, and the lesson worth stealing.
          </p>
          <div className="hero__actions">
            <button className="primary-button" onClick={() => setTourOn((value) => !value)}>
              {tourOn ? <Pause size={18} /> : <Play size={18} />}
              {tourOn ? "Pause shelf tour" : "Start the shelf tour"}
            </button>
            <span className="progress-readout">{percent}% explored</span>
          </div>
        </div>
        <CaseTabs activeIndex={activeIndex} setActiveIndex={setActiveIndex} />
      </section>

      <section className="experience">
        <StoryPanel
          active={active}
          selectedLens={selectedLens}
          setSelectedLens={setSelectedLens}
        />
        <Shelf activeIndex={activeIndex} setActiveIndex={setActiveIndex} tourOn={tourOn} />
      </section>

      <InsightStrip active={active} />
      <DocumentDraft />
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
