import {
  Atom,
  Brain,
  Code2,
  Compass,
  Cpu,
  Database,
  Globe,
  Layers,
  Palette,
  Scale,
  Server,
  Shield,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReadingDepth, ScoringProfile } from './types'

export interface InterestDomain {
  id: string
  label: string
  shortLabel: string
  tagline: string
  icon: LucideIcon
  accent: 'blue' | 'green' | 'yellow' | 'red'
  topics: string[]
  suggestedBoosts: string[]
  sampleArticle: {
    title: string
    source: string
    tags: string[]
    depth: ReadingDepth
    summary: string
  }
}

export const INTEREST_DOMAINS: InterestDomain[] = [
  {
    id: 'ai-agents',
    label: 'IA, LLMs & Agents',
    shortLabel: 'IA & Agents',
    tagline: 'Agents autonomes, inférence, évaluations, tooling IA concret',
    icon: Sparkles,
    accent: 'blue',
    topics: [
      'Agents IA pratiques, automatisation de workflows et fiabilité en production',
      'Infrastructure LLM : inférence, latence, routage, évaluation et coûts',
      'Nouvelles capacités modèles, benchmarks honnêtes et retours terrain',
    ],
    suggestedBoosts: ['agents', 'llm', 'evals', 'inference', 'mcp'],
    sampleArticle: {
      title: 'Building Reliable Coding Agents: What Actually Works in Production Evals',
      source: 'Anthropic Engineering',
      tags: ['ai-agents', 'evals', 'llm'],
      depth: 'deep-technical',
      summary: 'Retours chiffrés sur les boucles d’évaluation et la gestion des erreurs d’outils.',
    },
  },
  {
    id: 'software-craft',
    label: 'Software & Architecture',
    shortLabel: 'Software',
    tagline: 'Backend, systèmes distribués, bases de données, langages & craft',
    icon: Code2,
    accent: 'green',
    topics: [
      'Architecture logicielle, systèmes distribués et design de bases de données',
      'Retours d’expérience backend, performance, Rust, Go et qualité de code',
      'Postmortems techniques et décisions d’architecture à grande échelle',
    ],
    suggestedBoosts: ['architecture', 'postgres', 'rust', 'postmortem', 'distributed'],
    sampleArticle: {
      title: 'How We Cut Tail Latency by 72% Rewriting Our Storage Engine Compaction',
      source: 'Pragmatic Engineer',
      tags: ['architecture', 'databases', 'performance'],
      depth: 'deep-technical',
      summary: 'Analyse détaillée des goulets d’étranglement I/O et des compromis mémoire.',
    },
  },
  {
    id: 'cloud-infra',
    label: 'Cloud, Infra & SRE',
    shortLabel: 'Infra & SRE',
    tagline: 'Linux, réseaux, observabilité, cloud, résilience & opérations',
    icon: Server,
    accent: 'blue',
    topics: [
      'Systèmes Linux, réseaux, conteneurs et observabilité en production',
      'Fiabilité (SRE), gestion d’incidents et capacité d’infrastructure',
      'Cloud privé, Kubernetes, stockage distribué et automatisation',
    ],
    suggestedBoosts: ['linux', 'kubernetes', 'observability', 'networking', 'sre'],
    sampleArticle: {
      title: 'Anatomy of a Multi-Region DNS Failover: Traces, Lessons and Guardrails',
      source: 'Cloudflare Blog',
      tags: ['networking', 'sre', 'postmortem'],
      depth: 'deep-technical',
      summary: 'Chronologie complète d’un incident réseau et correctifs de résilience.',
    },
  },
  {
    id: 'security',
    label: 'Cybersécurité & Vie privée',
    shortLabel: 'Sécurité',
    tagline: 'Vulnérabilités, AppSec, défense, cryptographie & menaces',
    icon: Shield,
    accent: 'red',
    topics: [
      'Recherche de vulnérabilités, CVEs critiques et mitigations concrètes',
      'Sécurité applicative, supply chain, IAM et durcissement système',
      'Cryptographie appliquée, vie privée et défense opérationnelle',
    ],
    suggestedBoosts: ['cve', 'appsec', 'zero-day', 'cryptography', 'supply-chain'],
    sampleArticle: {
      title: 'Dissecting a Subtle Sandbox Escape via Memory Ordering Bugs',
      source: 'Project Zero',
      tags: ['security', 'cve', 'research'],
      depth: 'deep-technical',
      summary: 'Reproduction pas-à-pas et correctif noyau déployé en amont.',
    },
  },
  {
    id: 'frontend-web',
    label: 'Frontend, Web & UX Eng',
    shortLabel: 'Web & UI',
    tagline: 'TypeScript, navigateurs, CSS moderne, perf web & local-first',
    icon: Globe,
    accent: 'blue',
    topics: [
      'Ingénierie frontend moderne : TypeScript, React, navigateurs et perf',
      'Apps local-first, synchronisation offline et architecture d’interface',
      'CSS moderne, accessibilité et micro-interactions soignées',
    ],
    suggestedBoosts: ['typescript', 'local-first', 'webperf', 'css', 'accessibility'],
    sampleArticle: {
      title: 'Local-First Sync Engines: Designing Instant Interfaces That Work Offline',
      source: 'Josh W. Comeau',
      tags: ['local-first', 'typescript', 'webperf'],
      depth: 'balanced',
      summary: 'Modèles CRDT, gestion des conflits et fluidité à 60 fps côté client.',
    },
  },
  {
    id: 'product-design',
    label: 'Produit & Design',
    shortLabel: 'Produit & Design',
    tagline: 'Design systems, UX research, stratégie produit & craft',
    icon: Palette,
    accent: 'yellow',
    topics: [
      'Stratégie produit, discovery, priorisation et études de cas réelles',
      'Design d’interface, design systems, typographie et ergonomie',
      'Psychologie utilisateur, onboarding et qualité d’exécution produit',
    ],
    suggestedBoosts: ['design-systems', 'ux', 'product-strategy', 'onboarding', 'craft'],
    sampleArticle: {
      title: 'Why Craft Matters: Designing Tools That Respect Attention and Speed',
      source: 'Linear Now',
      tags: ['design', 'product', 'craft'],
      depth: 'curious',
      summary: 'Principes concrets pour concevoir des logiciels calmes, précis et rapides.',
    },
  },
  {
    id: 'data-ml',
    label: 'Data & Machine Learning',
    shortLabel: 'Data & ML',
    tagline: 'Pipelines data, recherche ML, papers & modélisation',
    icon: Database,
    accent: 'green',
    topics: [
      'Data engineering moderne, stockage analytique et qualité des données',
      'Recherche Machine Learning, architectures et papiers marquants',
      'Statistiques appliquées, expérimentation et mise en production ML',
    ],
    suggestedBoosts: ['duckdb', 'ml-systems', 'papers', 'training', 'analytics'],
    sampleArticle: {
      title: 'Rethinking Analytical Pipelines: Single-Node Engines vs Distributed Clusters',
      source: 'Sebastian Raschka',
      tags: ['data', 'ml', 'benchmarks'],
      depth: 'deep-technical',
      summary: 'Comparatif chiffré coût/latence sur des jeux de données réels.',
    },
  },
  {
    id: 'strategy-business',
    label: 'Tech, Stratégie & Startups',
    shortLabel: 'Stratégie',
    tagline: 'Marchés tech, essais fondateurs, économie numérique & leadership',
    icon: TrendingUp,
    accent: 'yellow',
    topics: [
      'Stratégie technologique, dynamique des plateformes et marchés',
      'Essais de fondateurs, leadership d’équipe et culture d’entreprise',
      'Économie du logiciel, modèles économiques et souveraineté numérique',
    ],
    suggestedBoosts: ['strategy', 'markets', 'leadership', 'economics', 'saas'],
    sampleArticle: {
      title: 'The Shifting Economics of Software Distribution in an AI-Native Market',
      source: 'Stratechery',
      tags: ['strategy', 'markets', 'business'],
      depth: 'executive',
      summary: 'Analyse structurelle des marges, de la distribution et des avantages durables.',
    },
  },
  {
    id: 'science-deeptech',
    label: 'Science, Hardware & DeepTech',
    shortLabel: 'Science',
    tagline: 'Physique, semi-conducteurs, énergie, biotech & percées',
    icon: Atom,
    accent: 'green',
    topics: [
      'Percées scientifiques expliquées avec rigueur (physique, maths, bio)',
      'Hardware, semi-conducteurs, puces, robotique et énergie',
      'Climat, spatial et innovations industrielles de long terme',
    ],
    suggestedBoosts: ['semiconductors', 'energy', 'physics', 'biotech', 'hardware'],
    sampleArticle: {
      title: 'Inside the Next Generation of Photonic Interconnects for High-Density Compute',
      source: 'Quanta Magazine',
      tags: ['hardware', 'science', 'semiconductors'],
      depth: 'curious',
      summary: 'Pourquoi la photonique sur silicium repousse les limites thermiques.',
    },
  },
  {
    id: 'opensource-indie',
    label: 'Open Source, Indie & Culture Tech',
    shortLabel: 'Open Source',
    tagline: 'Self-hosting, logiciels libres, créateurs indépendants & débats',
    icon: Compass,
    accent: 'blue',
    topics: [
      'Projets open source remarquables, self-hosting et outils indépendants',
      'Essais critiques, culture tech, indépendance numérique et débats',
      'Création de logiciels durables par de petites équipes ou en solo',
    ],
    suggestedBoosts: ['open-source', 'self-hosted', 'indie', 'sqlite', 'foss'],
    sampleArticle: {
      title: 'Small Software: Why Focused Self-Hosted Tools Outlast Bloated Platforms',
      source: 'Lobsters',
      tags: ['open-source', 'self-hosted', 'essay'],
      depth: 'curious',
      summary: 'Plaidoyer concret pour des outils sobres, locaux et maintenables sur 10 ans.',
    },
  },
]

export const DOMAIN_BY_ID: Record<string, InterestDomain> = Object.fromEntries(
  INTEREST_DOMAINS.map(d => [d.id, d]),
)

export interface DepthOption {
  value: ReadingDepth
  label: string
  tagline: string
  detail: string
  icon: LucideIcon
}

export const READING_DEPTH_OPTIONS: DepthOption[] = [
  {
    value: 'deep-technical',
    label: 'Deep Dive',
    tagline: 'Technique & rigoureux',
    detail: 'Mécanismes internes, architecture, code, benchmarks et analyses primaires.',
    icon: Cpu,
  },
  {
    value: 'balanced',
    label: 'Équilibré',
    tagline: 'Pratique & recul',
    detail: 'Mix idéal entre retours concrets, bonnes idées et veille stratégique.',
    icon: Scale,
  },
  {
    value: 'executive',
    label: 'Stratégie',
    tagline: 'Impact & synthèses',
    detail: 'Tendances de fond, signaux marché, décisions produit et synthèses nettes.',
    icon: Layers,
  },
  {
    value: 'curious',
    label: 'Curiosité',
    tagline: 'Essais & découvertes',
    detail: 'Points de vue originaux, sciences, culture tech et connexions inattendues.',
    icon: Brain,
  },
]

export const ROLE_PRESETS: string[] = [
  'Ingénieur Software',
  'IA & Data',
  'Cloud / Infra / SRE',
  'Produit & Design',
  'Cybersécurité',
  'Fondateur / Stratégie',
  'Chercheur / Étudiant',
  'Curieux éclectique',
]

export interface NoisePreset {
  id: string
  label: string
  value: string
  suggestedMutes: string[]
}

export const NOISE_PRESETS: NoisePreset[] = [
  {
    id: 'ai-hype',
    label: 'Hype IA & astuces prompt basiques',
    value: 'generic AI hype, prompt tips, influencer commentary, shallow chatbot tricks',
    suggestedMutes: ['10x prompts', 'ai revolution'],
  },
  {
    id: 'vendor-pr',
    label: 'PR vendeur & annonces marketing',
    value: 'vendor PR, press releases, marketing fluff with no reusable detail',
    suggestedMutes: ['press release', 'partner spotlight'],
  },
  {
    id: 'listicles',
    label: 'Listicles & tutos débutants répétés',
    value: 'shallow listicles, repetitive beginner tutorials, SEO recaps',
    suggestedMutes: ['top 10', 'beginners guide'],
  },
  {
    id: 'sponsored',
    label: 'Webinaires & contenus sponsorisés',
    value: 'sponsored promotions, webinars, gated whitepapers, product sales pitches',
    suggestedMutes: ['sponsored', 'webinar'],
  },
  {
    id: 'drama',
    label: 'Clickbait, drames & levées de fonds creuses',
    value: 'clickbait, outrage drama, funding announcements without substance',
    suggestedMutes: ['series a', 'slams'],
  },
]

export interface PreviewArticle {
  id: string
  title: string
  source: string
  tags: string[]
  summary: string
  score: number
  status: 'priority' | 'recommended' | 'filtered'
  matchedReason: string
  badge?: { label: string; tone: 'green' | 'red' | 'blue' }
}

const NOISE_SAMPLE = {
  id: 'noise-sample',
  title: 'Sponsored Webinar: 10 AI Prompts That Will 10x Your Productivity Overnight',
  source: 'Generic Tech Digest',
  tags: ['sponsored', 'webinar', 'hype'],
  summary: 'Contenu promotionnel générique sans retour terrain ni données vérifiables.',
}

/**
 * Pure client-side preview engine: gives the user immediate, tangible visual
 * feedback on how their chosen domains, depth, boost and mute rules shape
 * MakhalReader's AI signal scoring.
 */
export function simulateRadarPreview(profile: Pick<
  ScoringProfile,
  'selected_domains' | 'high_value_topics' | 'low_value_topics' | 'boost_keywords' | 'mute_keywords' | 'reading_depth'
>): PreviewArticle[] {
  const chosenDomains =
    profile.selected_domains.length > 0
      ? profile.selected_domains
          .map(id => DOMAIN_BY_ID[id])
          .filter((d): d is InterestDomain => Boolean(d))
      : [INTEREST_DOMAINS[0], INTEREST_DOMAINS[1], INTEREST_DOMAINS[5]]

  const boosts = profile.boost_keywords.map(k => k.toLowerCase())
  const mutes = profile.mute_keywords.map(k => k.toLowerCase())
  const customTopicWords = profile.high_value_topics
    .join(' ')
    .toLowerCase()
    .split(/[^a-z0-9àâéèêëîïôùûç+-]+/i)
    .filter(w => w.length >= 4)

  const candidates: PreviewArticle[] = chosenDomains.slice(0, 3).map((domain, idx) => {
    const sample = domain.sampleArticle
    const haystack = `${sample.title} ${sample.tags.join(' ')} ${sample.summary}`.toLowerCase()

    let score = idx === 0 ? 8.4 : idx === 1 ? 7.9 : 7.3
    if (profile.selected_domains.length === 0) {
      score = 6.8 - idx * 0.4
    }
    if (sample.depth === profile.reading_depth) {
      score += 0.5
    }
    const topicHits = customTopicWords.filter(w => haystack.includes(w)).length
    if (topicHits > 0) {
      score += Math.min(0.4, topicHits * 0.15)
    }

    const matchedMute = mutes.find(kw => haystack.includes(kw))
    const matchedBoost = boosts.find(kw => haystack.includes(kw))

    let badge: PreviewArticle['badge']
    let matchedReason = `Aligné · ${domain.shortLabel}`
    if (matchedMute) {
      score = Math.min(score, 2.5)
      badge = { label: `mute:${matchedMute}`, tone: 'red' }
      matchedReason = 'Plafonné par mot-clé mute'
    } else if (matchedBoost) {
      score = Math.min(9.9, score + 1.2)
      badge = { label: `boost:${matchedBoost} +1.2`, tone: 'green' }
      matchedReason = `Boosté · ${domain.shortLabel}`
    } else if (sample.depth === profile.reading_depth) {
      const depthLabel = READING_DEPTH_OPTIONS.find(o => o.value === profile.reading_depth)?.label
      badge = depthLabel ? { label: depthLabel, tone: 'blue' } : undefined
    }

    const finalScore = Math.round(Math.max(1.0, Math.min(9.9, score)) * 10) / 10
    return {
      id: domain.id,
      title: sample.title,
      source: sample.source,
      tags: sample.tags,
      summary: sample.summary,
      score: finalScore,
      status: finalScore >= 8.0 ? 'priority' : finalScore >= 5.5 ? 'recommended' : 'filtered',
      matchedReason,
      badge,
    }
  })

  // Add a custom-topic showcase card if user typed a custom boost or niche topic not matching sample domains
  const firstBoost = boosts[0]
  const boostAlreadyHit = candidates.some(c => c.badge?.tone === 'green')
  if (firstBoost && !boostAlreadyHit && candidates.length >= 2) {
    candidates[candidates.length - 1] = {
      id: `boost-demo-${firstBoost}`,
      title: `Field Notes on ${firstBoost.toUpperCase()}: Practical Lessons & Real Tradeoffs`,
      source: 'Source suivie',
      tags: [firstBoost, 'deep-dive'],
      summary: 'Article concret détecté grâce à ta règle de boost prioritaire.',
      score: 9.2,
      status: 'priority',
      matchedReason: 'Boost prioritaire actif',
      badge: { label: `boost:${firstBoost} +1.2`, tone: 'green' },
    }
  }

  // Always include the noise item so user sees signal vs noise contrast live
  const noiseHaystack = `${NOISE_SAMPLE.title} ${NOISE_SAMPLE.tags.join(' ')}`.toLowerCase()
  const noiseMuted = mutes.find(kw => noiseHaystack.includes(kw))
  const hasAntiNoise = profile.low_value_topics.length > 0 || Boolean(noiseMuted)
  const noiseScore = noiseMuted ? 2.1 : hasAntiNoise ? 2.4 : 4.2

  candidates.sort((a, b) => b.score - a.score)
  candidates.push({
    id: NOISE_SAMPLE.id,
    title: NOISE_SAMPLE.title,
    source: NOISE_SAMPLE.source,
    tags: NOISE_SAMPLE.tags,
    summary: NOISE_SAMPLE.summary,
    score: noiseScore,
    status: 'filtered',
    matchedReason: noiseMuted
      ? 'Bloqué par mot-clé mute'
      : hasAntiNoise
        ? 'Écarté par filtre anti-bruit'
        : 'Bruit faible signal',
    badge: noiseMuted
      ? { label: `mute:${noiseMuted}`, tone: 'red' }
      : hasAntiNoise
        ? { label: 'Filtré', tone: 'red' }
        : undefined,
  })

  return candidates
}
