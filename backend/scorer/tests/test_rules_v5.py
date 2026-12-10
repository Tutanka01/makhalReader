"""Tests for Scorer v5 live profile prompt builder and deterministic keyword rules."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from prompt import build_system_prompt
from scorer import ScoreRequest, ScoreResult, apply_keyword_rules


class ScoringV5RulesTest(unittest.TestCase):
    def test_default_prompt_is_neutral_and_has_no_hardcoded_persona(self):
        prompt = build_system_prompt()
        lower = prompt.lower()
        self.assertNotIn("mohamad", lower)
        self.assertNotIn("morocco", lower)
        self.assertNotIn("ocp", lower)
        self.assertIn("the reader", lower)

    def test_build_system_prompt_injects_reader_identity_depth_and_topics(self):
        prompt = build_system_prompt({
            "reader_name": "Maya",
            "reader_role": "Product Designer",
            "reading_depth": "curious",
            "high_value_topics": ["Design systems", "Local-first architecture"],
            "low_value_topics": ["Crypto scams"],
            "custom_instructions": "Prioritize thoughtful essays and concrete case studies.",
        })
        self.assertIn("Maya", prompt)
        self.assertIn("Product Designer", prompt)
        self.assertIn("Broad curiosity", prompt)
        self.assertIn("Design systems", prompt)
        self.assertIn("Local-first architecture", prompt)
        self.assertIn("Crypto scams", prompt)
        self.assertIn("Prioritize thoughtful essays and concrete case studies.", prompt)

    def test_apply_keyword_rules_boost_and_mute(self):
        req = ScoreRequest(
            article_id=1,
            title="Debugging Cilium eBPF datapath packet drops",
            content_text="Detailed bpftrace analysis.",
            feed_name="Isovalent",
        )
        res = ScoreResult(score=7.5, tags=["cilium", "ebpf"], score_details={"caps": [], "adjustments": []})
        boosted = apply_keyword_rules(res, req, {"boost_keywords": ["cilium"], "mute_keywords": []})
        self.assertEqual(boosted.score, 8.7)
        self.assertIn("boost:cilium", boosted.score_details["adjustments"])

        muted_req = ScoreRequest(
            article_id=2,
            title="Register for our Sponsored Kubernetes Webinar",
            content_text="Join us live.",
        )
        muted_res = ScoreResult(score=6.8, tags=["kubernetes"], score_details={"caps": [], "adjustments": []})
        muted = apply_keyword_rules(muted_res, muted_req, {"boost_keywords": ["kubernetes"], "mute_keywords": ["webinar"]})
        self.assertEqual(muted.score, 2.5)
        self.assertIn("mute:webinar", muted.score_details["caps"])


if __name__ == "__main__":
    unittest.main()
