"use client";

import { useState } from "react";
import { ArrowDownToLine, CircleCheck, FlaskConical, Play, ScanLine, TriangleAlert } from "lucide-react";

export const REPO = "https://github.com/SauravMukherjee44/tanker-water-test-bench";
const VIDEO = `${REPO}/releases/download/innodata-pilot/tanker-water-netlify-demo.mp4`;
const MODELS = ["gpt-6.2-sol", "gpt-6.1-terra"];
const FAMILIES = {
  lighting: ["Lighting change", "The same band should survive a shared warm or cool cast."],
  reading: ["Sample change", "Changing the sample should change the reported band."],
  visibility: ["Hidden evidence", "If either window is obscured, request a retake and name the missing evidence."],
};
const REASONS = {
  matched: "Sample matches a reference swatch",
  sample_obscured: "Sample obscured",
  reference_obscured: "Reference swatches obscured",
  other_unreadable: "Other unreadable evidence",
};
const RESEARCH = [
  {
    title: "Tanker supply during shortages",
    body: "Sangli district published a tanker-supply tender for communities facing water scarcity. It anchors the delivery setting used in the walkthrough.",
    source: "District Sangli, Government of Maharashtra",
    href: "https://sangli.nic.in/en/notice/supplying-drinking-water-by-tankers-in-scarcity-villages-and-wadies-in-dist-sangli-2026-20272027-2028work-order-to-30-11-2027/",
  },
  {
    title: "Community field testing in India",
    body: "Jal Jeevan Mission uses field kits for community screening and laboratory testing for confirmation. Its March 2026 update reports about 47.59 lakh samples tested with field kits in 2025–26 through 12 March.",
    source: "Ministry of Jal Shakti, Press Information Bureau",
    href: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=2240597&lang=1&reg=3",
  },
  {
    title: "Why compare colours in one image?",
    body: "A published camera-based colour-strip study used a setup that accounted for lighting. We paired clear, relit and obscured cards to test whether the model follows the evidence in the image.",
    source: "Schubert et al., ACS ES&T Engineering",
    href: "https://pmc.ncbi.nlm.nih.gov/articles/PMC9469768/",
  },
];

export function answerLabel(answer) {
  return answer === "RETAKE" ? "Retake photo" : `Band ${answer}`;
}

function caseNumber(record) {
  return record.id.replace("test-", "");
}

function scoreFor(records, model) {
  const readable = records.filter(({ expected }) => expected !== "RETAKE");
  const retakes = records.filter(({ expected }) => expected === "RETAKE");
  const pairs = [...new Set(records.map(({ pair }) => pair))];
  const correct = (row) => row.expected === row.answers[model].answer;
  const count = (rows) => `${rows.filter(correct).length}/${rows.length}`;
  return {
    overall: count(records),
    readable: count(readable),
    retakes: count(retakes),
    pairs: `${pairs.filter(pair => records.filter(row => row.pair === pair).every(correct)).length}/${pairs.length}`,
    reasons: `${records.filter(row => row.reason === row.answers[model].reason).length}/${records.length}`,
    guesses: retakes.filter(row => row.answers[model].answer !== "RETAKE").length,
  };
}

export function EvidenceHero({ records }) {
  const scored = records?.length ? MODELS.map(model => scoreFor(records, model)) : null;
  return <section className="evidenceHero" aria-labelledby="main-title">
    <div className="evidenceHeroInner">
      <div className="evidenceLead">
        <p className="eyebrow">Innodata · Visual Task Factory</p>
        <h1 id="main-title">Can AI read a <span className="blueLine">water test?</span></h1>
        <p>We generated 12 synthetic water test-kit cards and asked two vision models to read the colour band or request a retake when the evidence was hidden.</p>
        <div className="introActions">
          <a className="primaryButton" href="#benchmark"><ScanLine size={17} aria-hidden="true" /> Explore model results</a>
          <a className="subtleButton" href="#simulator"><Play size={15} aria-hidden="true" /> Try the simulator</a>
        </div>
        {scored && <div className="heroScores" aria-label="Observed model scores">
          {MODELS.map((model, index) => <div key={model}><strong>{scored[index].overall}</strong><span>{model}</span></div>)}
        </div>}
      </div>
      <figure className="heroEvidence">
        <div className="heroEvidenceHeader"><span><FlaskConical size={18} aria-hidden="true" /> Evaluated image pair</span><span>Pair 5 / 6</span></div>
        <div className="heroEvidencePair">
          <figure>
            <img src="/pilot/test-09.png" alt="Synthetic test card with a clear sample and four reference swatches" width="960" height="620" />
            <figcaption><strong>Clear sample</strong><span>Band C</span></figcaption>
          </figure>
          <figure>
            <img src="/pilot/test-10.png" alt="Same synthetic card with white glare covering the sample window" width="960" height="620" />
            <figcaption><strong>Glare on sample</strong><span>Retake photo</span></figcaption>
          </figure>
        </div>
        <figcaption>Both images came from the same template. Glare was the only change. Both models matched the reference on each image.</figcaption>
      </figure>
    </div>
  </section>;
}

function ResponseScorer({ record }) {
  const [answer, setAnswer] = useState("A");
  const [reason, setReason] = useState("matched");
  const [scored, setScored] = useState(null);
  return <details className="evidenceScorer">
    <summary>Try the scorer with your own answer</summary>
    <p>Check a hypothetical response against the locked reference for image {caseNumber(record)}.</p>
    <form onSubmit={event => {
      event.preventDefault();
      setScored({ answer: answer === record.expected, reason: reason === record.reason });
    }}>
      <label>Answer<select value={answer} onChange={event => { setAnswer(event.target.value); setScored(null); }}>
        {["A", "B", "C", "D", "RETAKE"].map(value => <option key={value} value={value}>{answerLabel(value)}</option>)}
      </select></label>
      <label>Reason<select value={reason} onChange={event => { setReason(event.target.value); setScored(null); }}>
        {Object.entries(REASONS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <button className="subtleButton" type="submit">Score response</button>
    </form>
    {scored && <p className={`scorerOutcome ${scored.answer && scored.reason ? "scorerPass" : "scorerFail"}`} role="status">
      {scored.answer ? "Answer correct" : "Answer incorrect"} · {scored.reason ? "Reason correct" : "Reason incorrect"}
    </p>}
  </details>;
}

export function Benchmark({ records }) {
  const [family, setFamily] = useState("");
  const [caseId, setCaseId] = useState("test-10");
  if (!records?.length) return <section id="benchmark" className="evidenceSection" aria-label="Benchmark results">
    <p>{records ? <>The <a href={`${REPO}/tree/main/results`}>model results</a> are available on GitHub.</> : "Loading the recorded model results…"}</p>
  </section>;
  const visible = records.filter(record => !family || record.contrast === family);
  const selected = visible.find(record => record.id === caseId) ?? visible[0];
  const partner = records.find(record => record.pair === selected.pair && record.id !== selected.id);
  return <section id="benchmark" className="evidenceSection" aria-labelledby="pilot-title">
    <div className="labIntro">
      <div><p className="eyebrow">Recorded model evaluation</p><h2 id="pilot-title">Pilot results</h2></div>
      <p>Twelve images, six pairs, and 24 scored replies. Each model saw one image per request. Both scored every case correctly, so this pilot could not distinguish the two models.</p>
    </div>
    <div className="modelScores">
      {MODELS.map(model => {
        const score = scoreFor(records, model);
        return <article key={model} className="modelScore">
          <div><h3>{model}</h3><strong>{score.overall}</strong><span>correct images</span></div>
          <dl>
            <div><dt>Readable</dt><dd>{score.readable}</dd></div>
            <div><dt>Retakes</dt><dd>{score.retakes}</dd></div>
            <div><dt>Pairs</dt><dd>{score.pairs}</dd></div>
            <div><dt>Reasons</dt><dd>{score.reasons}</dd></div>
            <div><dt>Guesses on obscured images</dt><dd>{score.guesses}</dd></div>
          </dl>
        </article>;
      })}
    </div>
    <div className="caseExplorer">
      <div className="caseExplorerTop">
        <div><h3>Inspect the exact model inputs</h3><p>What band matches the sample when both windows are readable? If either is hidden, which one needs a retake?</p></div>
        <label>Test family<select value={family} onChange={event => setFamily(event.target.value)}>
          <option value="">All 12 images</option>
          {Object.entries(FAMILIES).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
      </div>
      <div className="evidenceCaseButtons caseButtons" aria-label="Evaluated images">
        {visible.map(record => <button type="button" key={record.id} aria-label={`Image ${caseNumber(record)}`} aria-pressed={selected.id === record.id}
          onClick={() => setCaseId(record.id)}>{caseNumber(record)}</button>)}
      </div>
      <div className="evidenceCaseGrid">
        <figure className="evidenceCasePhoto">
          <img src={`/pilot/${selected.id}.png`} width="960" height="620"
            alt={`Evaluated synthetic water test card ${caseNumber(selected)} under ${selected.lighting} lighting`} loading="lazy" />
          <figcaption>
            <span>Image {caseNumber(selected)} · {FAMILIES[selected.contrast][0]} · Pair {selected.pair}</span>
            <button type="button" className="textButton" onClick={() => setCaseId(partner.id)}>Compare image {caseNumber(partner)}</button>
          </figcaption>
        </figure>
        <div className="evidenceCaseOutput">
          <h4>Reference and recorded replies</h4>
          <dl>
            <div><dt>Independent reference</dt><dd><strong>{answerLabel(selected.expected)}</strong><span>{REASONS[selected.reason]}</span></dd></div>
            {MODELS.map(model => {
              const response = selected.answers[model];
              const correct = response.answer === selected.expected && response.reason === selected.reason;
              return <div key={model}><dt>{model}</dt><dd><strong>{answerLabel(response.answer)}</strong><span>{REASONS[response.reason]}</span>
                <span className={correct ? "replyPass" : "replyFail"}>{correct ? <CircleCheck size={15} aria-hidden="true" /> : <TriangleAlert size={15} aria-hidden="true" />}{correct ? "Matches reference" : "Differs from reference"}</span>
              </dd></div>;
            })}
          </dl>
          <details className="rawEvidence">
            <summary>Raw model replies (JSON)</summary>
            {MODELS.map(model => <div key={model}><span>{model}</span><pre>{selected.answers[model].raw_response}</pre></div>)}
          </details>
        </div>
      </div>
      <ResponseScorer key={selected.id} record={selected} />
    </div>
    <div className="evidenceLinks">
      <a className="subtleButton" href="/pilot/results.json" download><ArrowDownToLine size={16} aria-hidden="true" /> Download image-level results</a>
      <a className="subtleButton" href={`${REPO}/tree/main/results`}>Raw files and scores</a>
      <a className="subtleButton" href={VIDEO}><Play size={15} aria-hidden="true" /> Walkthrough video</a>
    </div>
  </section>;
}

export function Research() {
  return <section id="research" className="evidenceSection" aria-labelledby="research-title">
    <div className="labIntro">
      <div><p className="eyebrow">Research and validation</p><h2 id="research-title">How we checked it</h2></div>
      <p>The benchmark tests visual comparison and refusal when a photo is unreadable. The cards use one fictional A–D scale, with field accuracy and drinking-water safety outside the scope of the pilot.</p>
    </div>
    <div className="validationGrid">
      <article><h3>Generate controlled pairs</h3><ul>{Object.values(FAMILIES).map(([title, detail]) => <li key={title}><strong>{title}.</strong> {detail}</li>)}</ul></article>
      <article><h3>Verify from the pixels</h3><p>The generator locks a reference answer and hashes each PNG. A separate Python pixel check reads the sample and swatches from the rendered image and checks the answer and the reason.</p><a href={`${REPO}/blob/main/pilot.py`}>Generator and verification code</a></article>
      <article><h3>Score saved replies</h3><p>We checked bands, retake reasons, and both images in each pair. A negative test injects a wrong band and a wrong reason and checks that the scorer counts both errors.</p><a href={`${REPO}/blob/main/test_pilot.py`}>Validation tests</a></article>
    </div>
    <div className="researchHeading"><h3>Why this task matters</h3><p>A confident guess can hide the need to capture a clearer image.</p></div>
    <div className="researchGrid">{RESEARCH.map(item => <article key={item.title}>
      <h4>{item.title}</h4><p>{item.body}</p><a href={item.href}>{item.source}</a>
    </article>)}</div>
  </section>;
}
