/**
 * Lightweight, zero-dependency syntax highlighter for technical articles
 * (Bash, YAML, JSON, Python, Go, Rust, JS/TS, C, SQL, Diff).
 * All raw source text is HTML-escaped before wrapping tokens in safe <span>s.
 */

const KEYWORDS = new Set([
  // Common / C / Go / Rust / JS / TS / Python / SQL
  'async', 'await', 'break', 'case', 'catch', 'class', 'const', 'continue',
  'def', 'default', 'defer', 'delete', 'do', 'elif', 'else', 'enum', 'export',
  'extends', 'extern', 'false', 'finally', 'fn', 'for', 'from', 'func',
  'function', 'go', 'goto', 'if', 'impl', 'import', 'in', 'interface', 'is',
  'lambda', 'let', 'loop', 'match', 'mod', 'mut', 'new', 'nil', 'none', 'not',
  'null', 'or', 'and', 'package', 'pass', 'private', 'pub', 'public', 'raise',
  'range', 'ref', 'return', 'select', 'self', 'static', 'struct', 'super',
  'switch', 'this', 'throw', 'trait', 'true', 'try', 'type', 'typeof', 'unsafe',
  'use', 'var', 'void', 'where', 'while', 'with', 'yield', 'True', 'False', 'None',
  'SELECT', 'FROM', 'WHERE', 'INSERT', 'INTO', 'UPDATE', 'DELETE', 'CREATE',
  'TABLE', 'INDEX', 'JOIN', 'LEFT', 'INNER', 'ORDER', 'GROUP', 'BY', 'LIMIT',
  'AS', 'ON', 'AND', 'OR', 'NOT', 'NULL', 'VALUES', 'SET',
  // Shell / Kubernetes / Docker
  'echo', 'export', 'sudo', 'kubectl', 'helm', 'docker', 'curl', 'grep', 'awk',
  'sed', 'cat', 'chmod', 'systemctl', 'journalctl', 'bpftrace', 'ip', 'nft',
])

const LANG_ALIASES: Record<string, string> = {
  js: 'JavaScript',
  javascript: 'JavaScript',
  ts: 'TypeScript',
  typescript: 'TypeScript',
  tsx: 'TSX',
  jsx: 'JSX',
  py: 'Python',
  python: 'Python',
  go: 'Go',
  golang: 'Go',
  rs: 'Rust',
  rust: 'Rust',
  sh: 'Shell',
  bash: 'Bash',
  zsh: 'Shell',
  shell: 'Shell',
  yaml: 'YAML',
  yml: 'YAML',
  json: 'JSON',
  sql: 'SQL',
  c: 'C',
  cpp: 'C++',
  diff: 'Diff',
  dockerfile: 'Dockerfile',
  toml: 'TOML',
  hcl: 'HCL',
  terraform: 'Terraform',
  promql: 'PromQL',
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

export function detectCodeLanguage(className: string, code: string): string {
  const m = className.match(/(?:language-|lang-)([a-z0-9_+-]+)/i)
  if (m) {
    const key = m[1].toLowerCase()
    return LANG_ALIASES[key] || m[1].toUpperCase()
  }
  const trimmed = code.trim()
  if (trimmed.startsWith('{') && trimmed.endsWith('}') && /"[^"]+"\s*:/.test(trimmed)) return 'JSON'
  if (/^(apiVersion|kind|metadata):/m.test(trimmed)) return 'YAML'
  if (/^\$ |^#!\/bin\/|^(kubectl|docker|curl|sudo)\s/m.test(trimmed)) return 'Shell'
  if (/^(def |class |import |from .+ import )/m.test(trimmed)) return 'Python'
  if (/^(package |func |type .+ struct)/m.test(trimmed)) return 'Go'
  if (/^(fn |pub fn |use |impl |let mut )/m.test(trimmed)) return 'Rust'
  if (/^(SELECT|INSERT|UPDATE|CREATE TABLE)\b/i.test(trimmed)) return 'SQL'
  if (/^(diff --git|@@ |\+[^+]|-[^-])/m.test(trimmed)) return 'Diff'
  return ''
}

// Single-pass tokenizer so earlier replacements are never re-tokenized.
const TOKEN_RE =
  /(\/\*[\s\S]*?\*\/|\/\/[^\n]*|#[^\n]*|--[^\n]*|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`|\b0x[0-9a-fA-F]+\b|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][A-Za-z0-9_]*\b)/g

export function highlightCode(raw: string, language = ''): string {
  if (!raw) return ''
  // Diff gets line-based coloring
  if (language.toLowerCase() === 'diff') {
    return raw
      .split('\n')
      .map(line => {
        const esc = escapeHtml(line)
        if (line.startsWith('+') && !line.startsWith('+++')) return `<span class="hl-add">${esc}</span>`
        if (line.startsWith('-') && !line.startsWith('---')) return `<span class="hl-del">${esc}</span>`
        if (line.startsWith('@@')) return `<span class="hl-type">${esc}</span>`
        return esc
      })
      .join('\n')
  }

  let out = ''
  let lastIndex = 0
  TOKEN_RE.lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = TOKEN_RE.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      out += escapeHtml(raw.slice(lastIndex, match.index))
    }
    const token = match[0]
    const esc = escapeHtml(token)

    if (
      token.startsWith('//') ||
      token.startsWith('/*') ||
      token.startsWith('#') ||
      token.startsWith('--')
    ) {
      out += `<span class="hl-com">${esc}</span>`
    } else if (token.startsWith('"') || token.startsWith("'") || token.startsWith('`')) {
      out += `<span class="hl-str">${esc}</span>`
    } else if (/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)$/.test(token)) {
      out += `<span class="hl-num">${esc}</span>`
    } else if (KEYWORDS.has(token)) {
      out += `<span class="hl-kw">${esc}</span>`
    } else if (/^[A-Z][A-Za-z0-9_]{1,}$/.test(token)) {
      out += `<span class="hl-type">${esc}</span>`
    } else {
      out += esc
    }

    lastIndex = TOKEN_RE.lastIndex
  }

  if (lastIndex < raw.length) {
    out += escapeHtml(raw.slice(lastIndex))
  }
  return out
}
