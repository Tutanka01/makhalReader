import type { Highlight } from '../types'

interface TextRun {
  node: Text
  start: number
  end: number
}

/**
 * Safely apply <mark> highlight elements to an article HTML string using a DOM
 * TreeWalker over TextNodes. Unlike raw string slicing, this works cleanly when
 * a highlight crosses inline markup like <code>, <strong>, <em>, or <a>, and
 * never touches HTML tag names or attributes.
 */
export function applyDomHighlights(html: string, highlights: Highlight[]): string {
  if (!html || !highlights.length) return html
  if (typeof DOMParser === 'undefined') return html

  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html')
  const root = doc.body.firstElementChild as HTMLElement | null
  if (!root) return html

  for (const h of highlights) {
    if (!h.selected_text || root.querySelector(`mark[data-hid="${h.id}"]`)) continue

    const runs: TextRun[] = []
    let fullText = ''
    const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    let cur = walker.nextNode() as Text | null
    while (cur) {
      const value = cur.nodeValue || ''
      const parent = cur.parentElement
      // Never split inside existing highlight marks or script/style
      if (value && parent && !parent.closest('mark[data-hid], script, style')) {
        runs.push({ node: cur, start: fullText.length, end: fullText.length + value.length })
        fullText += value
      }
      cur = walker.nextNode() as Text | null
    }

    if (!fullText) continue

    const target = h.selected_text
    let matchStart = -1

    // Disambiguate using prefix context when available
    if (h.prefix_context) {
      const prefix = h.prefix_context.slice(-12)
      let searchFrom = 0
      while (true) {
        const pIdx = fullText.indexOf(prefix, searchFrom)
        if (pIdx === -1) break
        const candidate = fullText.indexOf(target, Math.max(0, pIdx + prefix.length - 4))
        if (candidate !== -1 && candidate <= pIdx + prefix.length + 12) {
          matchStart = candidate
          break
        }
        searchFrom = pIdx + 1
      }
    }

    if (matchStart === -1) {
      matchStart = fullText.indexOf(target)
    }
    if (matchStart === -1) continue

    const matchEnd = matchStart + target.length

    // Wrap each overlapping TextNode slice from end to start so earlier offsets remain valid
    const overlapping = runs.filter(r => r.end > matchStart && r.start < matchEnd)
    for (let i = overlapping.length - 1; i >= 0; i--) {
      const run = overlapping[i]
      const localStart = Math.max(0, matchStart - run.start)
      const localEnd = Math.min(run.node.nodeValue!.length, matchEnd - run.start)
      if (localEnd <= localStart) continue

      let targetNode = run.node
      if (localEnd < targetNode.nodeValue!.length) {
        targetNode.splitText(localEnd)
      }
      if (localStart > 0) {
        targetNode = targetNode.splitText(localStart)
      }

      const mark = doc.createElement('mark')
      mark.setAttribute('data-hid', String(h.id))
      mark.className = `highlight-${h.color}`
      targetNode.parentNode?.insertBefore(mark, targetNode)
      mark.appendChild(targetNode)
    }
  }

  return root.innerHTML
}
