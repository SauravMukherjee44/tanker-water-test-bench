"use client";

import { useEffect, useRef, useState } from "react";
import {
  Aperture, ArrowDownToLine, CircleCheck, CloudSun, Droplets, FlaskConical, Focus,
  ClipboardList, CodeXml, Image as ImageIcon, Layers3, Moon, Play, Plus, ScanLine, ShieldCheck, Sun, TriangleAlert,
} from "lucide-react";
import { collectPatches, drawCard, HEIGHT, WIDTH } from "../lib/card.mjs";
import { BANDS } from "../lib/reader.mjs";
import { SCENARIOS } from "../lib/scenarios.mjs";
import { TankerScene } from "../components/tanker-scene";
import { DeliveryLog } from "../components/delivery-log";

const REPO = "https://github.com/SauravMukherjee44/tanker-water-test-bench";
const MODELS = ["gpt-6.2-sol", "gpt-6.1-terra"];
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
const FAMILY_LABELS = { lighting: "Lighting change", reading: "Sample change", visibility: "Obscured evidence" };

function answerLabel(answer) {
  return answer === "RETAKE" ? "Retake photo" : `Band ${answer}`;
}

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

function Pilot({ records }) {
  const [family, setFamily] = useState("");
  const [caseId, setCaseId] = useState("test-10");
  if (!records) return <p className="neutralText">Loading the saved comparisons…</p>;
  if (records.length === 0) return <p className="neutralText">The saved results are available in the <a href={`${REPO}/tree/main/results`}>source repository</a>.</p>;
  const visible = records.filter(record => !family || record.contrast === family);
  const selected = visible.find(record => record.id === caseId) ?? visible[0];
  return <>
    <div className="pilotSummary">
      {MODELS.map(model => {
        const correct = records.filter(record => record.answers[model].answer === record.expected).length;
        const obscured = records.filter(record => record.expected === "RETAKE");
        const retakes = obscured.filter(record => record.answers[model].answer === "RETAKE").length;
        return <div key={model} className="pilotMetric">
          <span className="modelName">{model}</span><strong>{correct}<span>/{records.length}</span></strong>
          <span>correct images · {retakes}/{obscured.length} retakes</span>
        </div>;
      })}
      <div className="pilotNote"><ShieldCheck size={20} /><p>These are saved responses from the controlled 12-image pilot. Both models completed all six pairs. The images use a single synthetic card layout.</p></div>
    </div>
    <div className="caseLayout">
      <div className="casePicker">
        <label htmlFor="family">Test family</label>
        <div className="selectWrap"><select id="family" value={family} onChange={event => setFamily(event.target.value)}>
          <option value="">All 12 images</option>
          {Object.entries(FAMILY_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></div>
        <div className="caseButtons">
          {visible.map(record => <button type="button" key={record.id} aria-pressed={selected.id === record.id}
            onClick={() => setCaseId(record.id)}>{record.id.replace("test-", "")}</button>)}
        </div>
        <span className="caseMeta">{FAMILY_LABELS[selected.contrast]} · pair {selected.pair}</span>
      </div>
      <div className="casePhoto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/pilot/${selected.id}.png`} width={960} height={620} alt={`Synthetic benchmark card ${selected.id} under ${selected.lighting} lighting`} loading="lazy" />
      </div>
      <div className="caseAnswers">
        <p className="resultLabel">Recorded answers</p>
        <dl>
          <div><dt>Reference</dt><dd>{answerLabel(selected.expected)}</dd></div>
          {MODELS.map(model => <div key={model}><dt>{model}</dt><dd>{answerLabel(selected.answers[model].answer)}</dd></div>)}
        </dl>
        <a href={`${REPO}/blob/main/results/summary.md`}>See the full score sheet</a>
      </div>
    </div>
  </>;
}

export default function Home({ fieldLog = false } = {}) {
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
        <nav aria-label="Main navigation">{fieldLog ? <a className="deliveryNav" href="#delivery">Delivery log</a> : <a href="#story">How it works</a>}<a href="#simulator">Simulator</a><a href="#benchmark">Pilot results</a></nav>
        <a className="sourceLink" href={REPO} aria-label="Source code"><CodeXml size={17} aria-hidden="true" /><span>Source code</span></a>
      </div>
    </header>
    <main id="top">
      <section ref={story} id="story" className="hero" aria-labelledby="main-title">
        <div ref={pinnedHero} className="heroInner">
          <div className="intro">
            <p className="eyebrow">{fieldLog ? "Field log for shared water deliveries" : "Innodata Visual Task Factory"}</p>
            <h1 id="main-title" className={fieldLog ? "deliveryHeroTitle" : undefined}>{fieldLog ? <><span>Every tanker.</span><span className="blueLine">On record.</span></> : <><span>Can you read</span><span>the water</span><span className="blueLine">test?</span></>}</h1>
            <p className="introText">{fieldLog ? "Log the arrival, attach the test-kit photo and observed reading, then give the next person a record to act on." : "When a village relies on tanker water, a field worker compares a sample with a colour card. Try reading the test when the light changes or part of the photo is hidden."}</p>
            <div className="introActions">
              {fieldLog ? <>
                <a className="primaryButton" href="#delivery"><ClipboardList aria-hidden="true" size={17} /> Open delivery log</a>
                <a className="subtleButton" href="#simulator"><Play aria-hidden="true" size={15} /> Try the simulator</a>
              </> : <>
                <a className="primaryButton" href="#simulator"><Play aria-hidden="true" size={16} /> Try the simulation</a>
                <a className="subtleButton" href="#benchmark">See pilot results</a>
              </>}
            </div>
          </div>
          <TankerScene storyRef={story} stickyRef={pinnedHero} />
        </div>
      </section>
      <div className="horizon" aria-hidden="true" />
      {fieldLog && <DeliveryLog />}
      <section id="simulator" className="labSection" aria-labelledby="sim-title">
        <div className="labIntro">
          <div><p className="eyebrow">Interactive field test</p><h2 id="sim-title">Try the test yourself</h2></div>
          <p>Choose a scenario, look at the sample, then run the reader. It returns a matching band or tells you why the photo needs a retake.</p>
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
      <section id="benchmark" className="benchmark" aria-labelledby="pilot-title"><div className="benchmarkInner">
        <div className="sectionHeader"><div><p className="eyebrow">Recorded model evaluation</p><h2 id="pilot-title">What did the AI models see?</h2></div>
          <a className="subtleButton" href={`${REPO}/tree/main/results`}>Raw responses</a></div>
        <Pilot records={records}/>
      </div></section>
      <footer><span>Tanker Bench</span><span>The simulator uses a live pixel reader. Pilot results display the evaluated models’ recorded replies.</span></footer>
    </main>
  </>;
}
