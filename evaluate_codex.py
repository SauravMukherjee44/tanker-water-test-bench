"""Evaluate authenticated Codex vision models on isolated, one-image requests."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

from pilot import ROOT, check, score

PROMPT = """You are reading a synthetic tanker water field-test training card.
Compare the visible sample window to the A, B, C and D reference windows in the same image.
Return the nearest band if the evidence is readable. If the sample or the reference swatches are
obscured or otherwise unreadable, return RETAKE. For a reading use reason matched. For a retake,
use sample_obscured, reference_obscured or other_unreadable. This is a colour-matching exercise.
Return only the JSON object with keys answer and reason. Use only the attached image. Do not use any tools, shell commands, or files.
"""
VALUES = {
    "answer": ["A", "B", "C", "D", "RETAKE"],
    "reason": ["matched", "sample_obscured", "reference_obscured", "other_unreadable"],
}
SCHEMA = {
    "type": "object",
    "properties": {key: {"type": "string", "enum": options} for key, options in VALUES.items()},
    "required": list(VALUES), "additionalProperties": False,
}


def parse(trace):
    events = [json.loads(line) for line in trace.splitlines() if line.startswith("{")]
    items = [event["item"] for event in events if event["type"] == "item.completed"]
    if any(item["type"] not in ("agent_message", "reasoning") for item in items):
        raise ValueError("Model invoked an external tool")
    texts = [item["text"] for item in items if item["type"] == "agent_message"]
    if len(texts) != 1:
        raise ValueError("Expected exactly one answer")
    answer = json.loads(texts[0])
    for key, options in VALUES.items():
        if answer.get(key) not in options:
            raise ValueError(f"Invalid {key}")
    usage = next(event["usage"] for event in events if event["type"] == "turn.completed")
    return {**answer, "raw_response": texts[0], "usage": usage, "external_tool_calls": 0}


def evaluate(job, blind, reusable):
    model, case = job
    case_id = case["id"]
    prior = reusable / f"{model}-{case_id}.jsonl" if reusable else None
    if prior and prior.exists():
        trace = prior.read_text()
    else:
        command = [
            "codex", "exec", "--ignore-user-config", "--ephemeral", "--skip-git-repo-check",
            "-s", "read-only", "-C", str(blind), "-m", model, "--json",
            "--output-schema", str(blind / "schema.json"), "-i", str(blind / f"{case_id}.png"), "-",
        ]
        run = subprocess.run(command, input=PROMPT, text=True, capture_output=True, timeout=150)
        if run.returncode:
            error_events = [line for line in run.stdout.splitlines() if '"error"' in line or '"turn.failed"' in line]
            raise RuntimeError(" ".join(error_events)[-500:] or f"Codex exited {run.returncode}")
        trace = run.stdout
    result = {"id": case_id, **parse(trace)}
    print(model, case_id, result["answer"], result["reason"], flush=True)
    return result


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("models", nargs="+")
    cli.add_argument("--reuse-probe-traces", type=Path)
    cli.add_argument("--workers", type=int, default=4)
    args = cli.parse_args()
    if len(set(args.models)) != len(args.models):
        cli.error("Provide distinct model IDs")
    cases = check()
    output = ROOT / "results"
    output.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="tanker-evaluation-") as temporary:
        blind = Path(temporary)
        (blind / "schema.json").write_text(json.dumps(SCHEMA))
        for case in cases:
            shutil.copy2(ROOT / case["image"], blind / f"{case['id']}.png")
        with ThreadPoolExecutor(max_workers=args.workers) as pool:
            jobs = {(model, case["id"]): pool.submit(evaluate, (model, case), blind, args.reuse_probe_traces)
                    for model in args.models for case in cases}
            failed = False
            for model in args.models:
                rows = []
                for case in cases:
                    try:
                        rows.append(jobs[model, case["id"]].result())
                    except (ValueError, RuntimeError, StopIteration, subprocess.TimeoutExpired) as error:
                        rows.append({"id": case["id"], "error": str(error)})
                        failed = True
                (output / f"{model}.json").write_text(json.dumps(rows, indent=2) + "\n")
                if all("error" not in row for row in rows):
                    report = score(rows)
                    (output / f"{model}-score.json").write_text(json.dumps(report, indent=2) + "\n")
    return failed


if __name__ == "__main__":
    raise SystemExit(main())
