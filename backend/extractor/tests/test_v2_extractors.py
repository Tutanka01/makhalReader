"""Tests for v2 extractor additions (GitHub Releases)."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from extractor import extract_github_release, is_github_release_url


def test_github_release_extraction():
    url = "https://github.com/cilium/cilium/releases/tag/v1.17.0"
    assert is_github_release_url(url) is True
    assert is_github_release_url("https://github.com/cilium/cilium") is False

    html = """
    <html><body>
      <h1>v1.17.0</h1>
      <div class="markdown-body">
        <h2>Major Changes</h2>
        <ul><li>Improved BGP Control Plane performance and reduced memory usage.</li></ul>
      </div>
    </body></html>
    """
    data = extract_github_release(html, url)
    assert "cilium" in data["title"].lower()
    assert "v1.17.0" in data["title"]
    assert "BGP Control Plane" in data["text"]
    assert data["author"] == "cilium"
