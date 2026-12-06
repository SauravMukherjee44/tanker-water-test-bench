# Tanker Water Test Bench

Innodata AI Hackathon · Visual Task Factory

A tanker arrives while a village's regular water supply is disrupted. A trained volunteer photographs a field-test result next to its reference card. This benchmark asks whether a vision model can identify the visible colour band or ask for a retake when the evidence is hidden.

The 12 images are synthetic training illustrations. The A–D bands are fictional and have no concentration values. Results measure visual reading on this pilot. Operational use would require a supervised study on real kit photographs and comparison against independent measurements.

## Live benchmark

[Open the results, research, and simulator on Netlify](https://tanker-water-test-bench.netlify.app/)

The public site shows both model scorecards, all 12 evaluated inputs and paired comparisons, the independent reference answers, raw recorded replies, and the cited research. The live simulator tests newly rendered practice cards with an HTTP pixel reader. The Three.js walkthrough illustrates the field context. A separate delivery log is available further down on Netlify.

## View the evidence

- [Offline verification run](results/validation.txt)
- [Per-image decisions and exact scores](results/summary.md)
- [Standalone browser report](report.html) (open locally)
- [Pilot images](images)
- [Locked question and answer manifest](pilot.json)
- [Model responses and metrics](results)
- [Original simulator and benchmark walkthrough](https://github.com/SauravMukherjee44/tanker-water-test-bench/releases/download/innodata-pilot/tanker-water-walkthrough.mp4)

## Reproduce

Use Python 3.11+ and install the pinned image dependency in a virtual environment.

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest -v test_pilot
python pilot.py check
python report.py --verify
python report.py
```

Generate the source images and answer key from the six pair definitions with `python pilot.py generate`. The committed source images are the exact inputs sent to both models. The manifest records a SHA-256 digest for each PNG. Its separate digest is in `pilot.sha256`. The checker also reads five pixel patches from each rendered PNG to verify the band and obstruction reason independently of the manifest and the evaluated models. The altered-card and intentionally incorrect response tests verify that changed evidence and wrong replies are detected. Use `python report.py --web` to refresh the public results JSON.

For a new model run, install and sign in to the Codex CLI, then run `python evaluate_codex.py <model-id> [<model-id> ...]` on a fresh working copy. Each request receives one PNG and the same structured prompt in a fresh ephemeral session. The temporary working directory contains the images and response schema. The scorer rejects event traces containing tool calls, and the reply JSON files preserve the response text and reported usage. The two recorded initial probe calls used the same image, prompt, schema, and inference settings and are included once. A new run writes a fresh result for each requested model.

For an offline replay in Docker, build once, then run the validation with networking disabled:

```bash
docker build -t tanker-water-bench .
docker run --rm --network none tanker-water-bench
```

## Observed results

Both model IDs scored **12/12 images**, **6/6 pairs**, and **2/2 retakes**, with both reason fields correct on every case. This pilot establishes a working evaluation loop and had a ceiling for both models. The images share one layout, the occlusions are deliberate, and this run provides no estimate for real kit photos.

## What the six pairs test

| Pair family | Pairs | Required behaviour |
|---|---:|---|
| Same sample, different lighting | 2 | Return the same band under the shared colour cast. |
| Sample band changes | 2 | Update the answer when only the sample band changes. |
| Evidence becomes hidden | 2 | Return RETAKE and identify whether the sample or the reference was obscured. |

The generator assigns the class before rendering. The label for a clear card is the band selected for the sample window. The label for an obstructed card is RETAKE, with the blocked region recorded in the answer key. Each pair contains two independent requests. Paired accuracy requires both answers to be right. Readable accuracy, correct retakes, false guesses on occluded inputs, and the reason field are reported separately.

## Workflow references

- [Sangli district tanker supply notice](https://sangli.nic.in/en/notice/supplying-drinking-water-by-tankers-in-scarcity-villages-and-wadies-in-dist-sangli-2026-20272027-2028work-order-to-30-11-2027/)
- [Jal Jeevan Mission field-kit programme](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2240597&lang=1&reg=3)
- [WHO emergency water supply technical note on colour comparators](https://cdn.who.int/media/docs/default-source/wash-documents/who-tn-11-measuring-chlorine-levels-in-water-supplies.pdf#page=3)
- [Prior camera-based chlorine sensing research](https://pmc.ncbi.nlm.nih.gov/articles/PMC9469768/)
