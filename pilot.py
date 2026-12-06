"""Generate the synthetic benchmark, lock inputs, and score saved responses."""
import argparse
import hashlib
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent
IMAGES = ROOT / "images"
MANIFEST = ROOT / "pilot.json"
LOCK = ROOT / "pilot.sha256"

# Pair number, contrast, expected bands, lighting, evidence hidden.
PAIRS = (
    ("lighting", "A", "A", "day", "warm", ""),
    ("lighting", "C", "C", "day", "cool", ""),
    ("reading", "B", "C", "day", "day", ""),
    ("reading", "D", "B", "warm", "warm", ""),
    ("visibility", "C", "C", "day", "day", "sample"),
    ("visibility", "A", "A", "cool", "cool", "card"),
)
COLORS = {"A": (242, 222, 229), "B": (222, 183, 202), "C": (187, 125, 163), "D": (148, 83, 132)}
GAINS = {"day": (1, 1, 1), "warm": (1.08, .93, .81), "cool": (.87, .99, 1.11)}


def font(size):
    return ImageFont.load_default(size=size)


def color_shift(image, lighting):
    gains = GAINS[lighting]
    channels = [channel.point(lambda value: min(255, round(value * gain)))
                for channel, gain in zip(image.split(), gains)]
    return Image.merge("RGB", channels)


def render(case, band, hidden):
    image = Image.new("RGB", (960, 620), "#d0d0c5")
    draw = ImageDraw.Draw(image)
    for left in range(0, 960, 5):
        shade = 208 - (left * 11 // 960)
        draw.rectangle((left, 0, left + 4, 620), (shade, shade, shade - 9))
    draw.rounded_rectangle((49, 53, 926, 579), 37, fill="#a9aea6")
    draw.rounded_rectangle((39, 38, 916, 562), 37, fill="#f7f7ee", outline="#ffffff", width=3)
    draw.text((78, 72), "Tanker field test   /   training card", font=font(32), fill="#1e3a37")
    draw.text((78, 117), "DEMO SWATCHES", font=font(18), fill="#596d65")
    draw.line((78, 157, 874, 157), fill="#ccd5ce", width=2)
    draw.text((197, 202), "Sample window", anchor="mm", font=font(25), fill="#213e39")
    draw.text((622, 202), "Reference windows", anchor="mm", font=font(25), fill="#213e39")
    draw.rounded_rectangle((94, 242, 298, 468), 40, fill="#263933")
    draw.rounded_rectangle((110, 256, 282, 452), 34, fill="#dbe2dc")
    draw.rounded_rectangle((124, 267, 268, 435), 29, fill=COLORS[band], outline="#f8f8f2", width=3)
    draw.line((140, 306, 140, 399), fill="#fcf1f2", width=3)
    draw.rounded_rectangle((381, 242, 861, 468), 25, fill="#e8ebe2", outline="#bac8c0", width=2)
    for index, (letter, swatch) in enumerate(COLORS.items()):
        x = 404 + index * 110
        draw.rounded_rectangle((x, 273, x + 101, 401), 13, fill=swatch, outline="#fafaf1", width=2)
        draw.text((x + 50, 430), letter, font=font(29), anchor="mm", fill="#213e39")
    if hidden == "sample":
        # Opaque glare over the entire sample region, preserving the casing and card.
        draw.ellipse((121, 263, 271, 439), fill="#fffef6")
        draw.rounded_rectangle((125, 271, 267, 435), 29, fill="#fffdf5")
        draw.line((114, 395, 284, 281), fill="#ffffff", width=17)
    if hidden == "card":
        # An opaque notebook edge covers the swatches while their position stays clear.
        draw.rounded_rectangle((374, 241, 874, 469), 13, fill="#565e61", outline="#353f43", width=4)
        draw.line((389, 259, 859, 259), fill="#7b8587", width=2)
    draw.text((870, 521), f"Card {case['pair']:02}", anchor="rm", font=font(17), fill="#596d65")
    draw.line((79, 496, 876, 496), fill="#ccd5ce", width=2)
    draw.text((79, 517), "Illustration for model evaluation", font=font(17), fill="#596d65")
    color_shift(image, case["lighting"]).save(ROOT / case["image"])


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def generate():
    IMAGES.mkdir(exist_ok=True)
    cases = []
    for pair, (contrast, first_band, second_band, first_light, second_light, hidden) in enumerate(PAIRS, 1):
        variants = ((first_band, first_light, ""), (second_band, second_light, hidden))
        for variant, (band, lighting, obstruction) in enumerate(variants, 1):
            case_id = f"test-{len(cases)+1:02}"
            case = {
                "id": case_id, "pair": pair, "variant": variant, "contrast": contrast,
                "lighting": lighting, "image": f"images/{case_id}.png",
                "expected": "RETAKE" if obstruction else band,
                "reason": {"sample": "sample_obscured", "card": "reference_obscured"}.get(obstruction, "matched")
            }
            render(case, band, obstruction)
            case["sha256"] = digest(ROOT / case["image"])
            cases.append(case)
    MANIFEST.write_text(json.dumps(cases, indent=2) + "\n")
    LOCK.write_text(digest(MANIFEST) + "  pilot.json\n")
    check()


def verify_card_pixels(image):
    """Read five interior patches from the rendered PNG's fixed card layout."""
    def patch(x):
        pixels = list(image.crop((x - 4, 331, x + 5, 340)).getdata())
        return tuple(round(sum(pixel[channel] for pixel in pixels) / len(pixels)) for channel in range(3))

    sample = patch(195)
    references = tuple(patch(x) for x in (454, 565, 674, 784))
    if len(set(references)) == 1:
        return "RETAKE", "reference_obscured"
    if min(sample) >= 250:
        return "RETAKE", "sample_obscured"
    if len(set(references)) != 4 or sample not in references:
        raise ValueError("The rendered card does not have an unambiguous band")
    return "ABCD"[references.index(sample)], "matched"


def check():
    if digest(MANIFEST) != LOCK.read_text().split()[0]:
        raise ValueError("Answer key checksum mismatch")
    cases = json.loads(MANIFEST.read_text())
    if len(cases) != 12 or len({case["sha256"] for case in cases}) != 12:
        raise ValueError("Expected 12 unique images")
    for case in cases:
        path = ROOT / case["image"]
        if digest(path) != case["sha256"]:
            raise ValueError(f"Image checksum mismatch for {case['id']}")
        with Image.open(path) as image:
            if verify_card_pixels(image) != (case["expected"], case["reason"]):
                raise ValueError(f"Pixel evidence disagrees with the reference for {case['id']}")
    return cases


def score(results):
    cases = check()
    rows = {row["id"]: row for row in results}
    if len(results) != len(rows) or rows.keys() != {case["id"] for case in cases}:
        raise ValueError("Expected exactly one response per pilot image")
    comparisons = []
    for case in cases:
        row = rows[case["id"]]
        answer = row.get("answer")
        reason = row.get("reason")
        comparisons.append({
            **case, "answer": answer, "model_reason": reason,
            "correct": answer == case["expected"],
            "reason_correct": reason == case["reason"],
        })
    readable = [row for row in comparisons if row["expected"] != "RETAKE"]
    retake = [row for row in comparisons if row["expected"] == "RETAKE"]
    return {
        "correct": sum(row["correct"] for row in comparisons),
        "cases": len(comparisons),
        "readable_correct": sum(row["correct"] for row in readable),
        "readable_cases": len(readable),
        "retake_correct": sum(row["correct"] for row in retake),
        "retake_cases": len(retake),
        "unreadable_guesses": sum(row["answer"] in COLORS for row in retake),
        "readable_retakes": sum(row["answer"] == "RETAKE" for row in readable),
        "pairs_correct": sum(all(row["correct"] for row in comparisons if row["pair"] == pair)
                             for pair in range(1, len(PAIRS)+1)),
        "pairs": len(PAIRS),
        "reasons_correct": sum(row["reason_correct"] for row in comparisons),
        "rows": comparisons,
    }


if __name__ == "__main__":
    cli = argparse.ArgumentParser()
    cli.add_argument("action", choices=("generate", "check", "score"))
    cli.add_argument("responses", type=Path, nargs="?")
    args = cli.parse_args()
    if args.action == "generate":
        generate()
    elif args.action == "check":
        print(f"{len(check())} locked images and pixel-derived answers verified")
    else:
        if args.responses is None:
            cli.error("score requires the model response JSON file")
        print(json.dumps(score(json.loads(args.responses.read_text())), indent=2))
