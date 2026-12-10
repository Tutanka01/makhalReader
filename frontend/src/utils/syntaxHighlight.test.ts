import { describe, expect, it } from 'vitest'
import { detectCodeLanguage, highlightCode } from './syntaxHighlight'

describe('syntaxHighlight', () => {
  it('escapes HTML tags so raw code cannot inject markup', () => {
    const out = highlightCode('const x = "<script>alert(1)</script>"', 'TypeScript')
    expect(out).not.toContain('<script>')
    expect(out).toContain('&lt;script&gt;')
    expect(out).toContain('hl-kw')
    expect(out).toContain('hl-str')
  })

  it('detects common infra/dev languages from className or content', () => {
    expect(detectCodeLanguage('language-rust', 'fn main() {}')).toBe('Rust')
    expect(detectCodeLanguage('', 'apiVersion: v1\nkind: Pod')).toBe('YAML')
    expect(detectCodeLanguage('', 'kubectl get pods -A')).toBe('Shell')
    expect(detectCodeLanguage('', '{"score": 8.5}')).toBe('JSON')
  })

  it('colors diff additions and deletions per line', () => {
    const out = highlightCode('@@ -1,2 +1,2 @@\n-old line\n+new line', 'Diff')
    expect(out).toContain('hl-del')
    expect(out).toContain('hl-add')
    expect(out).toContain('hl-type')
  })
})
