import { describe, expect, it } from 'vitest'
import { applyDomHighlights } from './domHighlights'
import type { Highlight } from '../types'

function makeHighlight(partial: Partial<Highlight>): Highlight {
  return {
    id: 1,
    article_id: 10,
    selected_text: '',
    prefix_context: '',
    suffix_context: '',
    color: 'yellow',
    note: null,
    created_at: '2026-12-10T08:00:00Z',
    ...partial,
  }
}

describe('applyDomHighlights', () => {
  it('highlights text that crosses inline <code> and <strong> tags', () => {
    const html = '<p>Inspect <code>bpf_prog_load</code> with <strong>bpftool</strong> today.</p>'
    const result = applyDomHighlights(html, [
      makeHighlight({ id: 7, selected_text: 'bpf_prog_load with bpftool', color: 'green' }),
    ])
    expect(result).toContain('<code')
    expect(result).toContain('<strong')
    expect(result).toContain('data-hid="7"')
    expect(result).toContain('highlight-green')
    // Must keep the exact readable text intact
    const div = document.createElement('div')
    div.innerHTML = result
    expect(div.textContent).toBe('Inspect bpf_prog_load with bpftool today.')
  })

  it('never matches inside HTML attribute values like href', () => {
    const html = '<p><a href="https://cilium.io/ebpf">Read about ebpf here</a></p>'
    const result = applyDomHighlights(html, [
      makeHighlight({ id: 2, selected_text: 'ebpf', color: 'blue' }),
    ])
    expect(result).toContain('href="https://cilium.io/ebpf"')
    expect(result).toContain('<mark data-hid="2" class="highlight-blue">ebpf</mark>')
  })

  it('uses prefix_context to disambiguate repeated phrases', () => {
    const html = '<p>First cluster latency. Second cluster latency.</p>'
    const result = applyDomHighlights(html, [
      makeHighlight({ id: 3, selected_text: 'cluster latency', prefix_context: 'Second ', color: 'purple' }),
    ])
    expect(result).toBe('<p>First cluster latency. Second <mark data-hid="3" class="highlight-purple">cluster latency</mark>.</p>')
  })
})
