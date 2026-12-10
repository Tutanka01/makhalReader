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
        "description": "Linux, Kubernetes, réseaux, observabilité, fiabilité, essais d'opinion et retours d'incidents.",
        "feeds": [
            # Opinionated SRE, resilience & cloud engineering voices
            {"url": "https://charity.wtf/feed/", "name": "Charity Majors (charity.wtf)", "category": "Infra", "note": "Opinion SRE, observabilité, on-call & culture ops"},
            {"url": "https://brooker.co.za/blog/rss.xml", "name": "Marc Brooker", "category": "Infra", "note": "Systèmes distribués, résilience cloud & latence (AWS)"},
            {"url": "https://surfingcomplexity.blog/feed/", "name": "Lorin Hochstein (Surfing Complexity)", "category": "Infra", "note": "Ingénierie de la résilience, incidents & modèles mentaux"},
            {"url": "https://rachelbythebay.com/w/atom.xml", "name": "Rachel by the Bay", "category": "Infra", "note": "Chroniques terrain SRE/infra sans filtre"},
            {"url": "https://www.lastweekinaws.com/feed/", "name": "Last Week in AWS (Corey Quinn)", "category": "Infra", "note": "Analyse critique & opinion incisive sur AWS et le cloud"},
            {"url": "https://utcc.utoronto.ca/~cks/space/blog/?atom", "name": "Chris Siebenmann (Wand'ring Thoughts)", "category": "Infra", "note": "Sysadmin, Linux, ZFS, Prometheus & retours d'expérience quotidiens"},
            {"url": "https://ferd.ca/feed.rss", "name": "Fred Hebert (ferd.ca)", "category": "Infra", "note": "Fiabilité, systèmes distribués & analyse d'incidents"},
            {"url": "https://aphyr.com/posts.atom", "name": "Aphyr (Jepsen)", "category": "Infra", "note": "Tests de tolérance aux pannes & bases distribuées sans concession"},
            {"url": "https://blog.benjojo.co.uk/rss", "name": "Ben Cox (benjojo)", "category": "Infra", "note": "BGP, réseau bas niveau, DNS & infra Internet"},
            {"url": "https://blog.nelhage.com/feed.xml", "name": "Nelson Elhage (Made of Bugs)", "category": "Infra", "note": "Systèmes, performance, debugging & fiabilité"},
            {"url": "https://oxide.computer/blog/feed", "name": "Oxide Computer", "category": "Infra", "note": "Hardware serveur, cloud on-prem & ingénierie bas niveau"},
            {"url": "https://www.allthingsdistributed.com/atom.xml", "name": "Werner Vogels (All Things Distributed)", "category": "Infra", "note": "Architecture cloud & systèmes distribués à grande échelle"},
            # Core engineering blogs & deep infra platforms
            {"url": "https://blog.cloudflare.com/rss/", "name": "Cloudflare Blog", "category": "Infra", "note": "Réseaux mondiaux, postmortems, eBPF & sécurité bordure"},
            {"url": "https://fly.io/blog/feed.xml", "name": "Fly.io Blog", "category": "Infra", "note": "Infra distribuée & prises de position techniques assumées"},
            {"url": "https://tailscale.com/blog/index.xml", "name": "Tailscale Blog", "category": "Infra", "note": "WireGuard, NAT traversal, réseaux privés & design système"},
            {"url": "https://www.brendangregg.com/blog/rss.xml", "name": "Brendan Gregg", "category": "Infra", "note": "Performance Linux, eBPF, flame graphs & méthodologie"},
            {"url": "https://lwn.net/headlines/rss", "name": "LWN.net", "category": "Infra", "note": "Noyau Linux, systèmes & débats de fond open source"},
            {"url": "https://iximiuz.com/en/posts.rss", "name": "iximiuz", "category": "Infra", "note": "Conteneurs, Linux, Kubernetes & réseaux en profondeur"},
            {"url": "https://sreweekly.com/feed", "name": "SRE Weekly", "category": "Infra", "note": "Curation hebdomadaire d'incidents, postmortems & SRE"},
            {"url": "https://incident.io/blog.xml", "name": "incident.io Blog", "category": "Infra", "note": "Gestion d'incidents, astreintes & pratiques SRE"},
            {"url": "https://kubernetes.io/feed.xml", "name": "Kubernetes Blog", "category": "Infra", "note": "Nouveautés, architecture & retours de production K8s"},
            {"url": "https://grafana.com/blog/index.xml", "name": "Grafana Blog", "category": "Infra", "note": "Observabilité, OpenTelemetry, Prometheus & métriques"},
            {"url": "https://www.cncf.io/feed/", "name": "CNCF", "category": "Infra", "note": "Écosystème cloud-native & retours d'adoption"},
            # Targeted Hacker News data stream (points-filtered for high signal)
            {
                "url": "https://hnrss.org/newest?q=kubernetes+OR+sre+OR+postmortem+OR+outage+OR+linux+OR+ebpf+OR+cloudflare+OR+networking&points=60",
                "name": "HN · SRE, Cloud & Infra",
                "category": "Infra",
                "note": "Flux Hacker News filtré (≥ 60 pts) + top commentaires HN",
            },
        ],
    },
    {
        "domain": "security",
        "label": "Cybersécurité & Vie privée",
        "description": "Recherche vulnérabilités, CloudSec, cryptographie, DFIR, essais d'opinion et défense opérationnelle.",
        "feeds": [
            # Opinionated & sharp security/cryptography voices
            {"url": "https://words.filippo.io/rss/", "name": "Filippo Valsorda", "category": "Sec", "note": "Cryptographie appliquée, Go, supply chain & opinions tranchées"},
            {"url": "https://blog.cryptographyengineering.com/feed/", "name": "Matthew Green (Cryptography Engineering)", "category": "Sec", "note": "Analyse critique de crypto, protocoles & vie privée"},
            {"url": "https://soatok.blog/feed/", "name": "Soatok (Dhole Moments)", "category": "Sec", "note": "Cryptographie & AppSec avec prises de position directes"},
            {"url": "https://www.schneier.com/feed/atom/", "name": "Bruce Schneier", "category": "Sec", "note": "Essais sécurité, politique cyber & cryptographie"},
            {"url": "https://lcamtuf.substack.com/feed", "name": "lcamtuf (Michal Zalewski)", "category": "Sec", "note": "Sécurité système, hardware & essais techniques de fond"},
            {"url": "https://risky.biz/feeds/newsletters", "name": "Risky Business (Newsletters)", "category": "Sec", "note": "Veille & analyses cyber incisives sans langue de bois"},
            {"url": "https://tldrsec.com/feed.xml", "name": "tl;dr sec (Clint Gibler)", "category": "Sec", "note": "Curation & commentaires AppSec / CloudSec haute densité"},
            {"url": "https://www.malwaretech.com/feed/", "name": "MalwareTech (Marcus Hutchins)", "category": "Sec", "note": "Analyse malware, vulnérabilités & opinions infosec"},
            # CloudSec, DFIR, offensive & vulnerability research labs
            {"url": "https://securitylabs.datadoghq.com/rss/feed.xml", "name": "Datadog Security Labs", "category": "Sec", "note": "Recherche sécurité Cloud, AWS, Kubernetes & conteneurs"},
            {"url": "https://www.wiz.io/feed/rss.xml", "name": "Wiz Research", "category": "Sec", "note": "Vulnérabilités cloud majeures & menaces infrastructure"},
            {"url": "https://summitroute.com/index.xml", "name": "Scott Piper (Summit Route)", "category": "Sec", "note": "Sécurité AWS, IAM & audits cloud de référence"},
            {"url": "https://thedfirreport.com/feed/", "name": "The DFIR Report", "category": "Sec", "note": "Intrusions réelles disséquées de bout en bout (Blue Team)"},
            {"url": "https://googleprojectzero.blogspot.com/feeds/posts/default", "name": "Google Project Zero", "category": "Sec", "note": "Recherche zero-day, exploitation & correctifs de fond"},
            {"url": "https://portswigger.net/research/rss", "name": "PortSwigger Research", "category": "Sec", "note": "Recherche AppSec, HTTP, parsers & attaques web"},
            {"url": "https://blog.trailofbits.com/feed/", "name": "Trail of Bits", "category": "Sec", "note": "Audits sécurité, fuzzing, cryptographie & tooling"},
            {"url": "https://blog.quarkslab.com/feeds/all.atom.xml", "name": "Quarkslab", "category": "Sec", "note": "Reverse engineering, vulnérabilités & sécurité bas niveau"},
            {"url": "https://www.synacktiv.com/en/feed/lastblog.xml", "name": "Synacktiv", "category": "Sec", "note": "Recherche offensive, noyau, Pwn2Own & exploitation"},
            {"url": "https://blog.orange.tw/atom.xml", "name": "Orange Tsai", "category": "Sec", "note": "Recherche vulnérabilités web & SSRF/RCE de haut niveau"},
            {"url": "https://posts.specterops.io/feed", "name": "SpecterOps", "category": "Sec", "note": "Active Directory, détection, Red Team & identité"},
            {"url": "https://krebsonsecurity.com/feed/", "name": "Krebs on Security", "category": "Sec", "note": "Enquêtes cybercriminalité, fuites & menaces"},
            {"url": "https://www.zerodayinitiative.com/rss/published/", "name": "Zero Day Initiative", "category": "Sec", "note": "Avis & analyses de vulnérabilités publiées"},
            # Targeted Hacker News security data stream
            {
                "url": "https://hnrss.org/newest?q=security+OR+vulnerability+OR+cve+OR+exploit+OR+cryptography+OR+infosec+OR+zero-day&points=60",
                "name": "HN · Cybersécurité",
                "category": "Sec",
                "note": "Flux Hacker News filtré (≥ 60 pts) + top commentaires HN",
            },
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
        "label": "Open Source, Indie & Hacker News",
        "description": "Self-hosting, communautés techniques, Hacker News filtré haute densité et créateurs indépendants.",
        "feeds": [
            {"url": "https://hnrss.org/best", "name": "Hacker News · Best", "category": "High-signal", "note": "Meilleurs liens HN les plus votés + top commentaires"},
            {"url": "https://hnrss.org/frontpage?points=150", "name": "HN · Frontpage 150+", "category": "High-signal", "note": "Frontpage Hacker News filtrée à ≥ 150 points"},
            {"url": "https://news.ycombinator.com/rss", "name": "Hacker News", "category": "High-signal", "note": "Flux officiel Hacker News"},
            {"url": "https://lobste.rs/rss", "name": "Lobsters", "category": "High-signal", "note": "Communauté ingénierie & systèmes sur invitation"},
            {"url": "https://selfh.st/feed/", "name": "selfh.st", "category": "Open Source", "note": "Self-hosting & outils libres"},
            {"url": "https://drewdevault.com/blog/index.xml", "name": "Drew DeVault", "category": "Open Source", "note": "Essais d'opinion open source, systèmes & sobriété logicielle"},
            {"url": "https://fasterthanli.me/index.xml", "name": "fasterthanli.me", "category": "Open Source", "note": "Plongées techniques profondes Rust, Linux & réseaux"},
            {"url": "https://rachelbythebay.com/w/atom.xml", "name": "rachelbythebay", "category": "High-signal", "note": "Chroniques terrain SRE/infra sans filtre"},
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
