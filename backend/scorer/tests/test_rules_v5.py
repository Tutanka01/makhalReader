"""Tests for Scorer v5 live profile prompt builder and deterministic keyword rules."""
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from prompt import build_system_prompt
from scorer import ScoreRequest, ScoreResult, apply_keyword_rules


class ScoringV5RulesTest(unittest.TestCase):
    def test_build_system_prompt_injects_custom_topics_and_instructions(self):
        prompt = build_system_prompt({
            "high_value_topics": ["Cilium BGP", "Rust kernel modules"],
            "low_value_topics": ["Crypto scams"],
            "custom_instructions": "Prioritize production outage writeups.",
        })
        self.assertIn("Cilium BGP", prompt)
        self.assertIn("Rust kernel modules", prompt)
        self.assertIn("Crypto scams", prompt)
        self.assertIn("Prioritize production outage writeups.", prompt)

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
