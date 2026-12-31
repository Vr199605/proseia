import { describe, expect, it } from 'vitest'
import { answerPlacement, maxQuestions, placementDone, placementQuestion, probe, startPlacement } from '../src/engine/placement'
import { examStatus, buildExams, isUnitOpen } from '../src/engine/exam'
import { fakeLevel } from './helpers'

const { units, banks } = fakeLevel()
/** Simula um aluno que sabe exatamente `known` unidades. */
function take(known: number, slip = false) {
  let p = startPlacement(units)
  let first = slip
  while (!placementDone(p)) {
    const q = placementQuestion(p, units, 's')
    expect(p.asked).not.toContain(q.id)
    expect(q.id.startsWith(units[probe(p) - 1]!.id)).toBe(true)
    const ok = probe(p) <= known && !first
    first = false
    p = answerPlacement(p, q.id, ok)
  }
  return p
}
describe('nivelamento', () => {
  it.each([0, 1, 2, 3, 4, 5, 6, 7, 8])('acha o ponto de quem sabe %i unidades, em até 12 perguntas', (n) => {
    const p = take(n)
    expect(p.lo).toBe(n)
    expect(p.asked.length).toBeLessThanOrEqual(12)
  })
  const course = (levels: number) => Array.from({ length: levels }, (_, l) => units.map((u) => ({ ...u, id: `${l}-${u.id}`, level: (['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const)[l]! }))).flat()
  it('começa na primeira unidade do A1, com pergunta leve', () => {
    const all = course(6)
    const q = placementQuestion(startPlacement(all), all, 's')
    expect(q.id.startsWith(all[0]!.id.slice(2))).toBe(true)
    expect(['gap', 'build']).toContain(q.type)
  })
  it.each([1, 2, 6])('curso com %i níveis: acha todos os pontos sem passar do total anunciado', (levels) => {
    const all = course(levels)
    for (let known = 0; known <= all.length; known++) {
      // Com e sem um descuido na primeira pergunta.
      for (const slip of [false, true]) {
        let p = startPlacement(all)
        while (!placementDone(p)) p = answerPlacement(p, 'x', probe(p) <= known && !(slip && p.asked.length === 0))
        expect(p.lo).toBe(known)
        expect(p.asked.length).toBeLessThanOrEqual(maxQuestions(all))
      }
    }
  })
  it('um descuido não derruba o resultado', () => expect(take(6, true).lo).toBe(6))
  it('abre as unidades sabidas e a seguinte, e libera as provas das sabidas', () => {
    expect(units.map((u) => isUnitOpen(u, units, {}, [], 3))).toEqual([true, true, true, true, false, false, false, false])
    const exams = buildExams(units, banks).filter((e) => e.kind === 'unit')
    expect(exams.map((e) => examStatus(e, units, {}, [], 0, 3).state)).toEqual(['open', 'open', 'open', ...Array(5).fill('locked')])
  })
})
