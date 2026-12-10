"""Curated, domain-organized starter RSS feed packs for user onboarding.

Instead of hardcoding a single personal feed list for every user, MakhalReader
organizes high-signal RSS/Atom sources by interest domain so each reader starts
with feeds aligned with what they actually chose during onboarding.
"""

from __future__ import annotations

from typing import Dict, List

STARTER_FEED_PACKS: List[Dict] = [
    {
        "domain": "ai-agents",
        "label": "IA, LLMs & Agents",
        "description": "Ingénierie IA concrète, agents, inférence, évaluations et recherche appliquée.",
        "feeds": [
            {"url": "https://simonwillison.net/atom/everything/", "name": "Simon Willison", "category": "AI"},
            {"url": "https://www.anthropic.com/news/rss.xml", "name": "Anthropic", "category": "AI"},
            {"url": "https://huggingface.co/blog/feed.xml", "name": "HuggingFace Blog", "category": "AI"},
            {"url": "https://lilianweng.github.io/feed.xml", "name": "Lilian Weng", "category": "AI"},
            {"url": "https://huyenchip.com/feed", "name": "Chip Huyen", "category": "AI"},
            {"url": "https://www.interconnects.ai/feed", "name": "interconnects.ai", "category": "AI"},
            {"url": "https://www.latent.space/feed", "name": "Latent Space", "category": "AI"},
            {"url": "https://eugeneyan.com/rss.xml", "name": "Eugene Yan", "category": "AI"},
            {"url": "https://hamel.dev/feed.xml", "name": "Hamel Husain", "category": "AI"},
        ],
    },
    {
        "domain": "software-craft",
        "label": "Software & Architecture",
        "description": "Systèmes distribués, backend, bases de données, langages et ingénierie logicielle.",
        "feeds": [
            {"url": "https://martinfowler.com/feed.atom", "name": "Martin Fowler", "category": "Software"},
            {"url": "https://newsletter.pragmaticengineer.com/feed", "name": "Pragmatic Engineer", "category": "Software"},
            {"url": "https://netflixtechblog.com/feed", "name": "Netflix Tech Blog", "category": "Software"},
            {"url": "https://engineering.fb.com/feed/", "name": "Meta Engineering", "category": "Software"},
            {"url": "https://danluu.com/atom.xml", "name": "Dan Luu", "category": "Software"},
            {"url": "https://jvns.ca/atom.xml", "name": "Julia Evans", "category": "Software"},
            {"url": "https://matklad.github.io/feed.xml", "name": "matklad", "category": "Software"},
            {"url": "https://notes.eatonphil.com/rss.xml", "name": "Phil Eaton", "category": "Software"},
            {"url": "https://queue.acm.org/rss/feeds/queuecontent.xml", "name": "ACM Queue", "category": "Software"},
            {"url": "https://blog.rust-lang.org/feed.xml", "name": "Rust Blog", "category": "Software"},
            {"url": "https://go.dev/blog/feed.atom", "name": "Go Blog", "category": "Software"},
        ],
    },
    {
        "domain": "cloud-infra",
        "label": "Cloud, Infra & SRE",
        "description": "Linux, Kubernetes, réseaux, observabilité, fiabilité et retours d'incidents.",
        "feeds": [
            {"url": "https://blog.cloudflare.com/rss/", "name": "Cloudflare Blog", "category": "Infra"},
            {"url": "https://kubernetes.io/feed.xml", "name": "Kubernetes Blog", "category": "Infra"},
            {"url": "https://www.cncf.io/feed/", "name": "CNCF", "category": "Infra"},
            {"url": "https://fly.io/blog/feed.xml", "name": "Fly.io Blog", "category": "Infra"},
            {"url": "https://tailscale.com/blog/index.xml", "name": "Tailscale Blog", "category": "Infra"},
            {"url": "https://www.brendangregg.com/blog/rss.xml", "name": "Brendan Gregg", "category": "Infra"},
            {"url": "https://grafana.com/blog/index.xml", "name": "Grafana Blog", "category": "Infra"},
            {"url": "https://sreweekly.com/feed", "name": "SRE Weekly", "category": "Infra"},
            {"url": "https://incident.io/blog.xml", "name": "incident.io Blog", "category": "Infra"},
            {"url": "https://lwn.net/headlines/rss", "name": "LWN.net", "category": "Infra"},
            {"url": "https://iximiuz.com/en/posts.rss", "name": "iximiuz", "category": "Infra"},
        ],
    },
    {
        "domain": "security",
        "label": "Cybersécurité & Vie privée",
        "description": "Recherche vulnérabilités, AppSec, défense, cryptographie et menaces.",
        "feeds": [
            {"url": "https://portswigger.net/research/rss", "name": "PortSwigger Research", "category": "Sec"},
            {"url": "https://googleprojectzero.blogspot.com/feeds/posts/default", "name": "Google Project Zero", "category": "Sec"},
            {"url": "https://blog.trailofbits.com/feed/", "name": "Trail of Bits", "category": "Sec"},
            {"url": "https://krebsonsecurity.com/feed/", "name": "Krebs on Security", "category": "Sec"},
            {"url": "https://www.schneier.com/feed/atom/", "name": "Bruce Schneier", "category": "Sec"},
            {"url": "https://lcamtuf.substack.com/feed", "name": "lcamtuf", "category": "Sec"},
            {"url": "https://posts.specterops.io/feed", "name": "SpecterOps", "category": "Sec"},
            {"url": "https://www.zerodayinitiative.com/rss/published/", "name": "Zero Day Initiative", "category": "Sec"},
        ],
    },
    {
        "domain": "frontend-web",
        "label": "Frontend, Web & UX Eng",
        "description": "TypeScript, navigateurs, CSS moderne, performance web, local-first et interfaces.",
        "feeds": [
            {"url": "https://www.joshwcomeau.com/rss.xml", "name": "Josh W. Comeau", "category": "Web"},
            {"url": "https://overreacted.io/rss.xml", "name": "Dan Abramov (overreacted)", "category": "Web"},
            {"url": "https://web.dev/static/blog/feed.xml", "name": "web.dev", "category": "Web"},
            {"url": "https://www.smashingmagazine.com/feed/", "name": "Smashing Magazine", "category": "Web"},
            {"url": "https://ishadeed.com/feed.xml", "name": "Ahmad Shadeed", "category": "Web"},
            {"url": "https://css-tricks.com/feed/", "name": "CSS-Tricks", "category": "Web"},
            {"url": "https://lea.verou.me/feed.xml", "name": "Lea Verou", "category": "Web"},
        ],
    },
    {
        "domain": "product-design",
        "label": "Produit & Design",
        "description": "Stratégie produit, design systems, UX research, craft d'interface et croissance.",
        "feeds": [
            {"url": "https://www.nngroup.com/feed/rss/", "name": "Nielsen Norman Group", "category": "Design"},
            {"url": "https://www.lennysnewsletter.com/feed", "name": "Lenny's Newsletter", "category": "Product"},
            {"url": "https://www.intercom.com/blog/feed/", "name": "Intercom Blog", "category": "Product"},
            {"url": "https://linear.app/now/rss.xml", "name": "Linear Now", "category": "Product"},
            {"url": "https://bradfrost.com/feed/", "name": "Brad Frost", "category": "Design"},
            {"url": "https://www.svpg.com/feed/", "name": "SVPG (Marty Cagan)", "category": "Product"},
        ],
    },
    {
        "domain": "data-ml",
        "label": "Data & Machine Learning",
        "description": "Pipelines data, recherche ML, papers arXiv, statistiques et modélisation.",
        "feeds": [
            {"url": "https://magazine.sebastianraschka.com/feed", "name": "Sebastian Raschka", "category": "Data & ML"},
            {"url": "https://bair.berkeley.edu/blog/feed.xml", "name": "BAIR Blog", "category": "Data & ML"},
            {"url": "https://dataengweekly.substack.com/feed", "name": "Data Eng Weekly", "category": "Data & ML"},
            {"url": "https://vickiboykis.com/index.xml", "name": "Vicky Boykis", "category": "Data & ML"},
            {"url": "https://timdettmers.com/feed/", "name": "Tim Dettmers", "category": "Data & ML"},
            {"url": "https://export.arxiv.org/rss/cs.AI", "name": "arXiv cs.AI", "category": "Papers"},
            {"url": "https://export.arxiv.org/rss/cs.LG", "name": "arXiv cs.LG", "category": "Papers"},
        ],
    },
    {
        "domain": "strategy-business",
        "label": "Tech, Stratégie & Startups",
        "description": "Essais fondateurs, dynamique des marchés tech, économie numérique et management.",
        "feeds": [
            {"url": "https://stratechery.com/feed/", "name": "Stratechery", "category": "Strategy"},
            {"url": "http://www.paulgraham.com/rss.html", "name": "Paul Graham", "category": "Strategy"},
            {"url": "https://www.ben-evans.com/benedictevans?format=rss", "name": "Benedict Evans", "category": "Strategy"},
            {"url": "https://lethain.com/feeds/", "name": "Will Larson (Irrational Exuberance)", "category": "Strategy"},
            {"url": "https://www.notboring.co/feed", "name": "Not Boring", "category": "Strategy"},
        ],
    },
    {
        "domain": "science-deeptech",
        "label": "Science, Hardware & DeepTech",
        "description": "Physique, énergie, semiconducteurs, biotech, espace et percées scientifiques.",
        "feeds": [
            {"url": "https://www.quantamagazine.org/feed/", "name": "Quanta Magazine", "category": "Science"},
            {"url": "https://www.technologyreview.com/feed/", "name": "MIT Technology Review", "category": "Science"},
            {"url": "https://feeds.arstechnica.com/arstechnica/science", "name": "Ars Technica Science", "category": "Science"},
            {"url": "https://www.nature.com/nature.rss", "name": "Nature", "category": "Science"},
            {"url": "https://semiengineering.com/feed/", "name": "Semiconductor Engineering", "category": "Science"},
        ],
    },
    {
        "domain": "opensource-indie",
        "label": "Open Source, Indie & Culture Tech",
        "description": "Self-hosting, communautés techniques, logiciels libres et créateurs indépendants.",
        "feeds": [
            {"url": "https://news.ycombinator.com/rss", "name": "Hacker News", "category": "High-signal"},
            {"url": "https://lobste.rs/rss", "name": "Lobsters", "category": "High-signal"},
            {"url": "https://selfh.st/feed/", "name": "selfh.st", "category": "Open Source"},
            {"url": "https://drewdevault.com/blog/index.xml", "name": "Drew DeVault", "category": "Open Source"},
            {"url": "https://fasterthanli.me/index.xml", "name": "fasterthanli.me", "category": "Open Source"},
            {"url": "https://rachelbythebay.com/w/atom.xml", "name": "rachelbythebay", "category": "High-signal"},
        ],
    },
]

STARTER_PACKS_BY_DOMAIN: Dict[str, Dict] = {p["domain"]: p for p in STARTER_FEED_PACKS}

# Balanced, domain-agnostic fallback feeds used ONLY if the user skips onboarding
# with an empty database so the reader still has diverse, high-signal content.
NEUTRAL_FALLBACK_FEEDS: List[Dict[str, str]] = [
    {"url": "https://news.ycombinator.com/rss", "name": "Hacker News", "category": "High-signal"},
    {"url": "https://lobste.rs/rss", "name": "Lobsters", "category": "High-signal"},
    {"url": "https://simonwillison.net/atom/everything/", "name": "Simon Willison", "category": "AI"},
    {"url": "https://www.quantamagazine.org/feed/", "name": "Quanta Magazine", "category": "Science"},
    {"url": "https://www.technologyreview.com/feed/", "name": "MIT Technology Review", "category": "Science"},
    {"url": "https://newsletter.pragmaticengineer.com/feed", "name": "Pragmatic Engineer", "category": "Software"},
    {"url": "https://jvns.ca/atom.xml", "name": "Julia Evans", "category": "Software"},
    {"url": "https://www.smashingmagazine.com/feed/", "name": "Smashing Magazine", "category": "Web"},
]
