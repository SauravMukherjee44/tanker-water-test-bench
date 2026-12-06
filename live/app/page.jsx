"use client";

import { useEffect, useRef, useState } from "react";
import {
  Aperture, ArrowDownToLine, CircleCheck, CloudSun, Droplets, FlaskConical, Focus,
  CodeXml, Image as ImageIcon, Layers3, Moon, Play, Plus, ScanLine, ShieldCheck, Sun, TriangleAlert,
} from "lucide-react";
import { collectPatches, drawCard, HEIGHT, WIDTH } from "../lib/card.mjs";
import { BANDS } from "../lib/reader.mjs";
import { SCENARIOS } from "../lib/scenarios.mjs";
import { TankerScene } from "../components/tanker-scene";
import { answerLabel, Benchmark, EvidenceHero, Research, REPO } from "../components/pilot-evidence";

const SCENE_ICONS = [Sun, CloudSun, Droplets, Aperture, Layers3];
const LIGHTS = [
  { value: "daylight", label: "Daylight", icon: Sun },
  { value: "warm", label: "Warm room", icon: CloudSun },
  { value: "cool", label: "Cool shade", icon: Moon },
];
const EVIDENCE = [
  { value: "clear", label: "Clear photo" },
  { value: "glare", label: "Glare on sample" },
  { value: "covered", label: "Card obscured" },
];
const REASONS = {
  matched: "The sample is closest to this reference swatch.",
  sample_obscured: "Glare hides the sample colour. Retake with the whole sample window visible.",
  reference_obscured: "The reference swatches are obscured. Retake with the full card in frame.",
  uncertain_match: "The nearest swatch is too close to another candidate or too far from the sample.",
};
function Segments({ title, options, value, onChange, disabled }) {
  return <fieldset className="controlGroup" disabled={disabled}>
    <legend>{title}</legend>
    <div className="segments">
      {options.map(({ value: key, label, icon: Icon }) =>
        <button key={key} type="button" aria-pressed={value === key} onClick={() => onChange(key)}>
          {Icon && <Icon aria-hidden="true" size={15} />}{label}
        </button>)}
    </div>
  </fieldset>;
}

function download(href, filename) {
  const link = document.createElement("a");
  link.href = href;
  link.download = filename;
  link.click();
}

async function read(canvas) {
  const response = await fetch("/api/read", {
    method: "POST",
    headers: { "Content-Type": "application/octet-stream" },
    body: collectPatches(canvas),
  });
  if (!response.ok) throw new Error("The live reader could not finish. Try running it again.");
  return response.json();
}

function Decision({ result, comparison, comparisonLabel, expected, error, pending }) {
  if (error) return <div className="statusBlock error" role="alert"><TriangleAlert size={26} /><h3>Reader unavailable</h3><p>{error}</p></div>;
  if (pending) return <div className="statusBlock"><span className="spinner" /><h3>Reading the image</h3><p>Measuring the sample and four reference swatches.</p></div>;
  if (!result) return <div className="statusBlock"><Focus size={32} /><h3>Ready to read</h3><p>Select “Read this image” to see the matched band or the reason to retake.</p></div>;

  const retake = result.answer === "RETAKE";
  return <>
    <div className={`decisionHeadline ${retake ? "retake" : ""}`}>
      {retake ? <TriangleAlert aria-hidden="true" size={27} /> : <CircleCheck aria-hidden="true" size={27} />}
      <div><div className="resultLabel">Reader decision</div><h3>{answerLabel(result.answer)}</h3></div>
    </div>
    <p className="resultReason">{REASONS[result.reason]}</p>
    <div className="evidenceRow">
      <div><i style={{ backgroundColor: `rgb(${result.sample.join(",")})` }} /><span>Sample</span></div>
      {result.references.map(({ band, rgb }) =>
        <div key={band} className={result.answer === band ? "matching" : ""}>
          <i style={{ backgroundColor: `rgb(${rgb.join(",")})` }} /><span>{band}</span>
        </div>)}
    </div>
    <dl className="resultDetail">
      <div><dt>Reference answer</dt><dd>{answerLabel(expected)}</dd></div>
      <div><dt>Verification</dt><dd className={result.answer === expected ? "good" : "warn"}>{result.answer === expected ? "Correct" : "Different from reference"}</dd></div>
      {comparison && <div><dt>{comparisonLabel}</dt><dd>{answerLabel(comparison.answer)}</dd></div>}
    </dl>
  </>;
}

export default function Home({ deliveryLog } = {}) {
  const canvas = useRef(null);
  const story = useRef(null);
  const pinnedHero = useRef(null);
  const [scene, setScene] = useState(SCENARIOS[0].scene);
  const [scenarioIndex, setScenarioIndex] = useState(0);
  const [custom, setCustom] = useState(false);
  const [compare, setCompare] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [comparison, setComparison] = useState(null);
  const [error, setError] = useState("");
  const [records, setRecords] = useState(null);
  const expected = scene.evidence === "clear" ? BANDS[scene.band] : "RETAKE";
  const scenario = SCENARIOS[scenarioIndex];
  const comparisonLabel = custom ? "Same sample in daylight" : scenario.baselineLabel;

  useEffect(() => { drawCard(canvas.current, scene); }, [scene]);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/pilot/results.json", { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then(setRecords)
      .catch(failure => { if (failure.name !== "AbortError") setRecords([]); });
    return () => controller.abort();
  }, []);

  function resetResults() {
    setResult(null);
    setComparison(null);
    setError("");
  }

  function update(changes) {
    if (!custom) setCompare(false);
    setCustom(true);
    setScene(current => ({ ...current, ...changes }));
    resetResults();
  }

  function chooseScenario(index) {
    const next = SCENARIOS[index];
    setScenarioIndex(index);
    setScene(next.scene);
    setCustom(false);
    setCompare(Boolean(next.baseline));
    resetResults();
  }

  function newSample() {
    const next = crypto.getRandomValues(new Uint32Array(1))[0];
    update({ seed: scene.seed + 1, band: (scene.band + 1 + next % 3) % 4 });
  }

  async function runReader() {
    setPending(true);
    resetResults();
    try {
      let daylight = null;
      if (compare) {
        const baseline = document.createElement("canvas");
        baseline.width = WIDTH;
        baseline.height = HEIGHT;
        drawCard(baseline, !custom && scenario.baseline ? scenario.baseline : { ...scene, light: "daylight", evidence: "clear" });
        daylight = read(baseline);
      }
      const [reading, reference] = await Promise.all([read(canvas.current), daylight]);
      setResult(reading);
      setComparison(reference);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Try running the reader again.");
    } finally {
      setPending(false);
    }
  }

  function exportResult() {
    const record = { sample: scene.seed, lighting: scene.light, evidence: scene.evidence,
      reference: expected, reader: result, comparison: comparison && { label: comparisonLabel, reading: comparison }, data: "synthetic" };
    const url = URL.createObjectURL(new Blob([JSON.stringify(record, null, 2)], { type: "application/json" }));
    download(url, `tanker-sample-${scene.seed}.json`);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <>
    <header className="topBar">
      <div className="topContents">
        <a className="brand" href="#top"><span className="brandIcon"><Droplets size={20} /></span><span>Tanker Bench</span></a>
        <nav className="evidenceNav" aria-label="Main navigation">
          <a href="#benchmark">Results</a>
          <a href="#research">Research</a>
          <a href="#story">3D walkthrough</a>
          <a href="#simulator">Simulator</a>
        </nav>
        <a className="sourceLink" href={REPO} aria-label="Source code"><CodeXml size={17} aria-hidden="true" /><span>Source code</span></a>
      </div>
    </header>
    <main id="top">
      <EvidenceHero records={records} />
      <Benchmark records={records} />
      <Research />
      <section ref={story} id="story" className="hero workflowStory" aria-labelledby="workflow-title">
        <div ref={pinnedHero} className="heroInner">
          <div className="intro">
            <p className="eyebrow">Field workflow</p>
            <h2 id="workflow-title">3D tanker walkthrough</h2>
            <p className="introText">Scroll to follow the tanker from arrival through sampling and colour comparison, or select a step below the scene.</p>
            {deliveryLog && <div className="introActions"><a className="subtleButton" href="#delivery">Open the delivery log</a></div>}
          </div>
          <TankerScene storyRef={story} stickyRef={pinnedHero} />
        </div>
      </section>
      <section id="simulator" className="labSection" aria-labelledby="sim-title">
        <div className="labIntro">
          <div><p className="eyebrow">Interactive simulator</p><h2 id="sim-title">Test the live reader</h2></div>
          <p>Choose a practice scenario and run the live pixel reader. It checks a generated image against its reference answer and shows the exact result.</p>
        </div>
        <div className="lab">
          <div className="scenarioPicker" aria-label="Practice scenarios">
            {SCENARIOS.map(({ id, title }, index) => {
              const Icon = SCENE_ICONS[index];
              return <button type="button" key={id} aria-pressed={!custom && scenarioIndex === index} disabled={pending}
                onClick={() => chooseScenario(index)}><Icon aria-hidden="true" size={18} /><span>{title}</span></button>;
            })}
          </div>
          <div className="scenarioStory">
            <div><h3>{custom ? "Custom photo" : scenario.heading}</h3>
              <p>{custom ? "Choose the lighting and what the camera can see, then run the reader again." : scenario.description}</p>
            </div>
            {!custom && <span className="caseCounter">Scenario {scenarioIndex + 1} of {SCENARIOS.length}</span>}
          </div>
          <div className="labGrid">
            <div className="photoSide">
              <div className="photo">
                <canvas ref={canvas} width={WIDTH} height={HEIGHT} role="img"
                  aria-label={`Synthetic practice card under ${scene.light} lighting, ${scene.evidence === "clear" ? "clear photo" : scene.evidence === "glare" ? "sample obscured by glare" : "reference card obscured"}`} />
              </div>
              <div className="photoFooter">
                <span><ImageIcon size={14} aria-hidden="true" /> Practice card {scene.seed}</span>
                <button type="button" className="textButton" onClick={() => download(canvas.current.toDataURL("image/png"), `tanker-sample-${scene.seed}.png`)}>
                  <ArrowDownToLine size={15} aria-hidden="true" /> Save image
                </button>
              </div>
            </div>
            <div className="reader">
              <div className="readerTop"><ScanLine size={18} aria-hidden="true" /><h3>Live colour reader</h3></div>
              <div className="readerContent" aria-live="polite" aria-atomic="true">
                <Decision result={result} comparison={comparison} comparisonLabel={comparisonLabel} expected={expected} error={error} pending={pending}/>
              </div>
              <div className="readerActions">
                <button className="primaryButton" type="button" disabled={pending} onClick={runReader}>
                  <Play size={16} aria-hidden="true" /> {pending ? "Reading…" : result ? "Read again" : "Read this image"}
                </button>
                {result && <div className="resultActions">
                  {scenarioIndex < SCENARIOS.length - 1 && !custom && <button className="textButton" type="button" onClick={() => chooseScenario(scenarioIndex + 1)}>Try next scenario</button>}
                  <button className="textButton" type="button" onClick={exportResult}><ArrowDownToLine size={15} aria-hidden="true" /> Export result</button>
                </div>}
              </div>
            </div>
          </div>
          <details className="advanced">
            <summary>Customize the photo</summary>
            <div className="controls">
              <Segments title="Lighting" options={LIGHTS} value={scene.light} onChange={light => update({ light })} disabled={pending}/>
              <Segments title="Photo evidence" options={EVIDENCE} value={scene.evidence} onChange={evidence => update({ evidence })} disabled={pending}/>
            </div>
            <div className="extraActions">
              <label className="check"><input type="checkbox" checked={compare} disabled={pending} onChange={event => {
                setCustom(true);
                setCompare(event.target.checked);
                resetResults();
              }} /> Compare with a clear daylight photo</label>
              <button type="button" className="subtleButton" onClick={newSample} disabled={pending}><Plus size={16} aria-hidden="true" /> New sample</button>
            </div>
          </details>
          <div className="boundary"><ShieldCheck size={16} aria-hidden="true" /> Practice cards use fictional bands A–D. A reading describes the image only.</div>
        </div>
      </section>
      {deliveryLog}
      <footer><span>Tanker Water Test Bench</span><a href={REPO}>Read the source and reproduction steps</a></footer>
    </main>
  </>;
}
