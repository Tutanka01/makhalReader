import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { OnboardingFlow } from './OnboardingFlow'
import { simulateRadarPreview } from '../profileCatalog'

const MOCK_PACKS = [
  {
    domain: 'product-design',
    label: 'Produit & Design',
    description: 'Design systems et stratégie produit',
    feeds: [
      { url: 'https://linear.app/now/rss.xml', name: 'Linear Now', category: 'Product' },
      { url: 'https://www.nngroup.com/feed/rss/', name: 'Nielsen Norman Group', category: 'Design' },
    ],
  },
  {
    domain: 'ai-agents',
    label: 'IA, LLMs & Agents',
    description: 'Ingénierie IA concrète',
    feeds: [
      { url: 'https://www.anthropic.com/news/rss.xml', name: 'Anthropic', category: 'AI' },
    ],
  },
]

describe('simulateRadarPreview', () => {
  it('boosts matching items and caps muted items', () => {
    const preview = simulateRadarPreview({
      selected_domains: ['product-design'],
      high_value_topics: ['Design systems'],
      low_value_topics: ['Sponsored content'],
      boost_keywords: ['design'],
      mute_keywords: ['sponsored'],
      reading_depth: 'curious',
    })

    expect(preview[0].score).toBeGreaterThanOrEqual(9.0)
    expect(preview[0].badge?.label).toContain('boost:design')
    const noise = preview[preview.length - 1]
    expect(noise.score).toBeLessThanOrEqual(2.5)
    expect(noise.badge?.label).toContain('mute:sponsored')
  })
})

describe('OnboardingFlow', () => {
  const originalFetch = globalThis.fetch

  beforeEach(() => {
    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input)
      if (url.includes('/api/settings/starter-packs')) {
        return new Response(JSON.stringify(MOCK_PACKS), { status: 200 })
      }
      if (url.includes('/api/settings/onboarding/complete')) {
        return new Response(
          JSON.stringify({
            profile: {
              configured: true,
              reader_name: 'Maya',
              reader_role: 'Produit & Design',
              selected_domains: ['product-design'],
              reading_depth: 'curious',
              preferred_language: 'français',
              high_value_topics: ['Design systems'],
              low_value_topics: [],
              boost_keywords: ['ux'],
              mute_keywords: ['webinar'],
              custom_instructions: '',
            },
            feeds_added: 2,
            feeds_reactivated: 0,
            feeds_deactivated: 0,
            articles_requeued: 0,
          }),
          { status: 200 },
        )
      }
      return new Response('{}', { status: 404 })
    }) as typeof fetch
  })

  afterEach(() => {
    globalThis.fetch = originalFetch
  })

  it('guides the reader through all 4 steps and submits the personalized profile', async () => {
    const onComplete = vi.fn()
    render(
      <OnboardingFlow
        mode="first-run"
        theme="dark"
        onToggleTheme={vi.fn()}
        onComplete={onComplete}
      />,
    )

    // Step 1: Identity & Reading style
    expect(screen.getByText('Bienvenue dans MakhalReader.')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText(/Prénom/i), {
      target: { value: 'Maya' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Produit & Design' }))
    fireEvent.click(screen.getByRole('button', { name: /Curiosité/i }))

    // Go to Step 2: Domains & Topics
    fireEvent.click(screen.getByRole('button', { name: /Continuer/i }))
    expect(screen.getByText('Qu’est-ce qui t’intéresse ?')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Produit & Design/i }))

    // Add a custom topic
    const customInput = screen.getByLabelText(/Sujet précis/i)
    fireEvent.change(customInput, { target: { value: 'Typographie' } })
    fireEvent.keyDown(customInput, { key: 'Enter' })
    expect(screen.getByText('Typographie')).toBeInTheDocument()

    // Go to Step 3: Filters
    fireEvent.click(screen.getByRole('button', { name: /Continuer/i }))
    expect(screen.getByText('Ce que tu veux écarter.')).toBeInTheDocument()

    // Expand advanced rules disclosure
    fireEvent.click(screen.getByRole('button', { name: /Règles avancées/i }))
    const boostInput = screen.getByLabelText(/Mots-clés prioritaires/i)
    fireEvent.change(boostInput, { target: { value: 'ux' } })
    fireEvent.keyDown(boostInput, { key: 'Enter' })
    expect(screen.getByText('+ux')).toBeInTheDocument()

    // Go to Step 4: Sources & Launch
    fireEvent.click(screen.getByRole('button', { name: /Continuer/i }))
    expect(screen.getByText('Tes sources de départ.')).toBeInTheDocument()

    await waitFor(() => {
      expect(screen.getByText(/Linear Now/)).toBeInTheDocument()
    })

    // Launch
    fireEvent.click(screen.getByRole('button', { name: /Commencer/i }))

    await waitFor(() => {
      expect(screen.getByText(/C’est prêt, Maya\./)).toBeInTheDocument()
    })

    await waitFor(
      () => {
        expect(onComplete).toHaveBeenCalledTimes(1)
      },
      { timeout: 2000 },
    )
  })
})
