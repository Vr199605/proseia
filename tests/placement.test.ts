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
  it.each([[1, 3], [8, 12], [16, 15], [24, 15], [32, 18], [40, 18], [48, 18]])('com %i unidades, o limite anunciado é %i e nunca é passado', (n, max) => {
    expect(maxQuestions(n)).toBe(max)
    for (let known = 0; known <= n; known++) {
      let p = { ...startPlacement(units), hi: n }
      // Pior caso: um erro (ou acerto) contrário em cada rodada.
      while (!placementDone(p)) p = answerPlacement(p, 'x', p.right + p.wrong === 0 ? probe(p) > known : probe(p) <= known)
      expect(p.lo).toBe(known)
      expect(p.asked.length).toBeLessThanOrEqual(max)
    }
  })
  it('um descuido não derruba o resultado', () => expect(take(6, true).lo).toBe(6))
  it('abre as unidades sabidas e a seguinte, e libera as provas das sabidas', () => {
    expect(units.map((u) => isUnitOpen(u, units, {}, [], 3))).toEqual([true, true, true, true, false, false, false, false])
    const exams = buildExams(units, banks).filter((e) => e.kind === 'unit')
    expect(exams.map((e) => examStatus(e, units, {}, [], 0, 3).state)).toEqual(['open', 'open', 'open', ...Array(5).fill('locked')])
  })
})
