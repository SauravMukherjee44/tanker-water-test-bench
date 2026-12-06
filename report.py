"""Render a static report with verified model scores and all image evidence."""
import argparse
from html import escape
import json

from pilot import ROOT, check, score

RESULTS = ROOT / "results"
MODEL_IDS = ("gpt-6.2-sol", "gpt-6.1-terra")


def build():
    cases = check()
    reports = {model: score(json.loads((RESULTS / f"{model}.json").read_text())) for model in MODEL_IDS}
    scores = []
    for model, summary in reports.items():
        scores.append(f'<tr><th scope="row">{model}</th><td>{summary["correct"]}/12</td>'
                      f'<td>{summary["readable_correct"]}/10</td><td>{summary["retake_correct"]}/2</td>'
                      f'<td>{summary["pairs_correct"]}/6</td></tr>')
    grouped = {model: {row["id"]: row for row in report["rows"]} for model, report in reports.items()}
    comparison = []
    for case in cases:
        answers = []
        for model in MODEL_IDS:
            response = grouped[model][case["id"]]
            status = "Correct" if response["correct"] else "Error"
            answers.append(f'<li><code>{model}</code> <strong>{escape(response["answer"])}</strong>'
                           f' <small>{escape(response["model_reason"])} · {status}</small></li>')
        comparison.append(f'<article data-family="{case["contrast"]}"><h3>{case["id"]}</h3>'
                          f'<img src="{case["image"]}" alt="Synthetic comparator, {case["lighting"]} lighting" loading="lazy">'
                          f'<p>Reference answer <strong>{case["expected"]}</strong> · {case["reason"].replace("_", " ")}</p>'
                          f'<ul>{"".join(answers)}</ul></article>')
    (ROOT / "report.html").write_text(
        """<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>Tanker Water Test Bench — pilot results</title>
<style>
:root{color-scheme:light;--ink:#142e2c;--paper:#f4f6f1;--line:#c9d6cf;--muted:#435e58;font-family:system-ui,sans-serif;color:var(--ink);background:var(--paper)}
body{margin:auto;max-width:1080px;padding:40px 22px 64px}h1{font-size:clamp(32px,6vw,62px);line-height:1.02;margin:.2em 0 .4em;letter-spacing:-.05em}
h2{margin-top:34px}p{max-width:75ch;line-height:1.55}.kicker{color:#006c5c;font-weight:650;margin:0}small{color:var(--muted);display:block}
table{width:100%;border-collapse:collapse;background:white}th,td{text-align:left;padding:12px;border-bottom:1px solid var(--line)}
.table{overflow-x:auto}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(320px,100%),1fr));gap:17px}
article{background:white;border:1px solid var(--line);border-radius:12px;padding:15px}article h3{margin:0 0 10px}
article img{display:block;width:100%;border-radius:8px}article ul{margin-bottom:0;padding-left:20px}li{padding:4px}
select{font:inherit;padding:7px 12px;border:1px solid var(--line);border-radius:5px;color:var(--ink);background:white}
[hidden]{display:none!important}
</style>
<main><p class="kicker">Innodata Visual Task Factory</p><h1>Tanker Water Test Bench</h1>
<p>Twelve synthetic field-test cards. Two independently queried models. The A–D bands carry no real concentration or water-safety meaning.</p>
<h2>Observed results</h2>
<div class="table"><table><thead><tr><th scope="col">Model</th><th scope="col">All images</th><th scope="col">Readable</th><th scope="col">Retakes</th><th scope="col">Both correct in pair</th></tr></thead>
<tbody>""" + "".join(scores) + """</tbody></table></div>
<h2>Inspect every case</h2>
<p><label for="family">Case family</label> <select id="family"><option value="">All cases</option><option value="lighting">Lighting changes</option><option value="reading">Reading changes</option><option value="visibility">Obscured evidence</option></select></p>
<div class="grid">""" + "".join(comparison) + """</div></main>
<script>document.getElementById('family').addEventListener('change', event => {
  for (const item of document.querySelectorAll('[data-family]')) {
    item.hidden = Boolean(event.target.value && item.dataset.family !== event.target.value);
  }
});</script></html>
"""
    )


def verify_saved_scores():
    for model in MODEL_IDS:
        observed = score(json.loads((RESULTS / f"{model}.json").read_text()))
        recorded = json.loads((RESULTS / f"{model}-score.json").read_text())
        if observed != recorded:
            raise ValueError(f"Scores differ from the archived report for {model}")
        print(
            f"{model}: {observed['correct']}/{observed['cases']} images, "
            f"{observed['readable_correct']}/{observed['readable_cases']} readable, "
            f"{observed['retake_correct']}/{observed['retake_cases']} retakes, "
            f"{observed['pairs_correct']}/{observed['pairs']} pairs, "
            f"{observed['reasons_correct']}/{observed['cases']} reasons, "
            f"{observed['unreadable_guesses']} guesses on obscured images"
        )


def export_web():
    cases = check()
    raw = {model: json.loads((RESULTS / f"{model}.json").read_text()) for model in MODEL_IDS}
    for rows in raw.values():
        score(rows)
    lookup = {model: {row["id"]: row for row in rows} for model, rows in raw.items()}
    web_cases = [
        {
            **case,
            "answers": {model: {key: lookup[model][case["id"]][key]
                                for key in ("answer", "reason", "raw_response")}
                        for model in MODEL_IDS},
        }
        for case in cases
    ]
    (ROOT / "live" / "public" / "pilot" / "results.json").write_text(
        json.dumps(web_cases, indent=2) + "\n"
    )


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    mode = cli.add_mutually_exclusive_group()
    mode.add_argument("--verify", action="store_true", help="Recompute and verify both saved score sheets")
    mode.add_argument("--web", action="store_true", help="Refresh the public site's recorded evidence JSON")
    args = cli.parse_args()
    if args.verify:
        verify_saved_scores()
    elif args.web:
        export_web()
    else:
        build()
