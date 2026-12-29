import { expect, test } from 'vitest'
const files = import.meta.glob('../content/**/unidade-*.json', { eager: true, import: 'default' }) as Record<string, any>
test('toda tabela de gramática tem o mesmo número de células em cada linha', () => {
  const bad: string[] = []
  for (const [f, u] of Object.entries(files)) for (const g of u.grammar) if (g.table)
    for (const r of g.table.rows) if (r.length !== g.table.head.length || r.some((c: any) => typeof c === 'string' && !c.trim())) bad.push(`${f} ${g.id}: ${JSON.stringify(r)}`)
  expect(Object.keys(files).length).toBeGreaterThan(40)
  expect(bad).toEqual([])
})
