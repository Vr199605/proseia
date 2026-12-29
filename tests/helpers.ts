import raw from '../content/en/a1/unidade-1.json'
import rawBank from '../content/en/a1/prova-1.json'
import { bankSchema, unitSchema, type Unit } from '../src/content/schema'
import type { Banks } from '../src/engine/exam'

export const unit1 = unitSchema.parse(raw)
export const bank1 = bankSchema.parse(rawBank).questions

/** Curso de mentira com 8 unidades, para testar a prova de nível antes de o conteúdo existir. */
export function fakeLevel(level: Unit['level'] = 'a1'): { units: Unit[]; banks: Banks } {
  const units = Array.from({ length: 8 }, (_, i): Unit => {
    const id = `en-${level}-u${i + 1}`
    return { ...unit1, id, level, number: i + 1, lessons: unit1.lessons.map((l, j) => ({ ...l, id: `${id}-l${j + 1}`, exercises: l.exercises.map((e) => ({ ...e, id: `${id}:${e.id}` })) })) }
  })
  return { units, banks: Object.fromEntries(units.map((u) => [u.id, bank1.map((q) => ({ ...q, id: `${u.id}:${q.id}` }))])) }
}
