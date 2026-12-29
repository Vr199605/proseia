import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Write = { id: string; type: string; model: string; minWords: number }
const writes = (o: unknown): Write[] =>
  Array.isArray(o)
    ? o.flatMap(writes)
    : o && typeof o === 'object'
      ? (o as Write).type === 'write'
        ? [o as Write]
        : Object.values(o).flatMap(writes)
      : []

describe('escrita livre', () => {
  it('o modelo atinge o mínimo pedido ao aluno', () => {
    const short = (readdirSync('content', { recursive: true }) as string[])
      .filter((f) => f.endsWith('.json'))
      .flatMap((f) => writes(JSON.parse(readFileSync(`content/${f}`, 'utf8'))))
      .filter((w) => w.model.trim().split(/\s+/).length < w.minWords)
      .map((w) => w.id)
    expect(short).toEqual([])
  })
})
