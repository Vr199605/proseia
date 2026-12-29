import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync('src/styles.css', 'utf8')
const read = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]))
const light = read(css.slice(css.indexOf(':root {'), css.indexOf('@media (prefers-color')))
const dark = read(css.slice(css.indexOf(":root[data-theme='dark']"), css.indexOf('@theme')))
const papers = read(css.slice(css.indexOf('@theme')))
const lum = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)).reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i]!, 0)
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }

it.each([['claro', light], ['escuro', dark]])('contraste AA no tema %s', (_, c) => {
  const pairs = [['ink', 'ground'], ['ink', 'surface'], ['muted', 'ground'], ['muted', 'surface'], ['muted', 'bad-bg'], ['muted', 'good-bg'], ['ink', 'line'], ['on-main', 'main'], ['ink', 'pick'], ['good', 'good-bg'], ['bad', 'bad-bg'], ['ink', 'good-bg'], ['ink', 'bad-bg'], ['link', 'ground'], ['link', 'good-bg'], ['bad', 'ground']]
  for (const [a, b] of pairs) expect(ratio(c[a!]!, c[b!]!), `${a} sobre ${b}`).toBeGreaterThanOrEqual(4.5)
})
it('tinta sobre os papéis', () => {
  for (const p of ['manga', 'caju', 'ceu', 'rosa', 'folha', 'lilas', 'agua']) expect(ratio(papers['color-print']!, papers[`color-${p}`]!), p).toBeGreaterThanOrEqual(4.5)
})
