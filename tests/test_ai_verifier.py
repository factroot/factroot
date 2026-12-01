import unittest

from backend.ai_verifier import _validate_verdict_evidence


class ValidateVerdictEvidenceTests(unittest.TestCase):
    def test_supported_verdict_requires_a_known_post(self):
        verdict, post_id, missing = _validate_verdict_evidence(
            "supported", "123", {"123", "456"}
        )
        self.assertEqual(verdict, "supported")
        self.assertEqual(post_id, "123")
        self.assertFalse(missing)

    def test_contradicted_without_post_becomes_insufficient(self):
        verdict, post_id, missing = _validate_verdict_evidence(
            "contradicted", None, {"123"}
        )
        self.assertEqual(verdict, "insufficient_evidence")
        self.assertIsNone(post_id)
        self.assertTrue(missing)

    def test_unknown_post_id_cannot_support_a_verdict(self):
        verdict, post_id, missing = _validate_verdict_evidence(
            "contradicted", "999", {"123"}
        )
        self.assertEqual(verdict, "insufficient_evidence")
        self.assertIsNone(post_id)
        self.assertTrue(missing)

    def test_insufficient_evidence_never_keeps_a_post_id(self):
        verdict, post_id, missing = _validate_verdict_evidence(
            "insufficient_evidence", "123", {"123"}
        )
        self.assertEqual(verdict, "insufficient_evidence")
        self.assertIsNone(post_id)
        self.assertFalse(missing)


if __name__ == "__main__":
    unittest.main()
