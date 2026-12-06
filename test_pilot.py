import unittest

from pilot import check, score


class PilotTests(unittest.TestCase):
    def test_locks_and_intended_pair_behaviour(self):
        cases = check()
        self.assertEqual(len(cases), 12)
        self.assertEqual(sum(row["expected"] == "RETAKE" for row in cases), 2)
        for left, right in zip(cases[::2], cases[1::2]):
            self.assertEqual(left["pair"], right["pair"])
            self.assertEqual(left["expected"] == right["expected"], left["contrast"] == "lighting")

    def test_wrong_guesses_and_missing_results(self):
        cases = check()
        responses = [
            {"id": row["id"], "answer": row["expected"], "reason": row["reason"]} for row in cases
        ]
        responses[-1]["answer"] = "B"
        report = score(responses)
        self.assertEqual(report["correct"], 11)
        self.assertEqual(report["pairs_correct"], 5)
        self.assertEqual(report["readable_correct"], 10)
        self.assertEqual(report["unreadable_guesses"], 1)
        with self.assertRaises(ValueError):
            score(responses[:-1])


if __name__ == "__main__":
    unittest.main()
