import unittest

from PIL import Image, ImageDraw

from pilot import ROOT, check, score, verify_card_pixels


class PilotTests(unittest.TestCase):
    def test_locks_and_intended_pair_behaviour(self):
        cases = check()
        self.assertEqual(len(cases), 12)
        self.assertEqual(sum(row["expected"] == "RETAKE" for row in cases), 2)
        for left, right in zip(cases[::2], cases[1::2]):
            self.assertEqual(left["pair"], right["pair"])
            self.assertEqual(left["expected"] == right["expected"], left["contrast"] == "lighting")

    def test_pixel_check_follows_the_rendered_sample(self):
        with Image.open(ROOT / "images/test-01.png") as source:
            card = source.copy()
        self.assertEqual(verify_card_pixels(card), ("A", "matched"))
        ImageDraw.Draw(card).rectangle((191, 331, 199, 339), fill=card.getpixel((565, 335)))
        self.assertEqual(verify_card_pixels(card), ("B", "matched"))

    def test_wrong_guesses_and_missing_results(self):
        cases = check()
        responses = [
            {"id": row["id"], "answer": row["expected"], "reason": row["reason"]} for row in cases
        ]
        responses[-1]["answer"] = "B"
        responses[-2]["reason"] = "sample_obscured"
        report = score(responses)
        self.assertEqual(report["correct"], 11)
        self.assertEqual(report["pairs_correct"], 5)
        self.assertEqual(report["reasons_correct"], 11)
        self.assertEqual(report["readable_correct"], 10)
        self.assertEqual(report["unreadable_guesses"], 1)
        with self.assertRaises(ValueError):
            score(responses[:-1])


if __name__ == "__main__":
    unittest.main()
