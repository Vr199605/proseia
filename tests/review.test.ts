import { describe, expect, it } from 'vitest'
import { addMistakes, dueIds, QUALITY, reviewCard, sm2, type Card } from '../src/engine/review'

const day = '2026-12-28'
const fresh: Card = { ease: 2.5, interval: 0, reps: 0, due: day, lapses: 0 }

describe('SM-2', () => {
  it('segue os intervalos 1, 6 e depois multiplica pela facilidade', () => {
    const a = sm2(fresh, 4, day)
    expect(a).toMatchObject({ interval: 1, reps: 1, due: '2026-12-29', ease: 2.5 })
    const b = sm2(a, 4, '2026-12-29')
    expect(b).toMatchObject({ interval: 6, reps: 2, due: '2027-01-04' })
    expect(sm2(b, 4, '2027-01-04')).toMatchObject({ interval: 15, reps: 3, due: '2027-01-19' })
  })
  it('ajusta a facilidade pela fórmula original', () => {
    expect(sm2(fresh, 5, day).ease).toBeCloseTo(2.6)
    expect(sm2(fresh, 3, day).ease).toBeCloseTo(2.36)
    expect(sm2(fresh, 2, day).ease).toBeCloseTo(2.18)
  })
  it('a facilidade nunca passa abaixo de 1,3', () => {
    let c = fresh
    for (let i = 0; i < 20; i++) c = sm2(c, QUALITY.wrong, day)
    expect(c.ease).toBe(1.3)
    expect(c.lapses).toBe(20)
  })
  it('errar volta ao começo e reaparece amanhã', () => {
    expect(sm2({ ...fresh, reps: 5, interval: 40 }, QUALITY.wrong, day)).toMatchObject({ reps: 0, interval: 1, due: '2026-12-29', lapses: 1 })
  })
})

describe('caderno', () => {
  it('erro de lição volta amanhã, e erro de prova já vale hoje', () => {
    expect(addMistakes({}, ['a'], day)['a']).toMatchObject({ due: '2026-12-29', lapses: 1 })
    expect(addMistakes({}, ['a'], day, day)['a']!.due).toBe(day)
  })
  it('errar de novo não duplica: zera o cartão e soma o erro', () => {
    const once = addMistakes({}, ['a'], day)
    const again = addMistakes({ a: { ...once['a']!, reps: 3, interval: 15 } }, ['a'], day)
    expect(Object.keys(again)).toEqual(['a'])
    expect(again['a']).toMatchObject({ reps: 0, lapses: 2 })
  })
  it('treino antes da data não adianta o calendário, mas erro conta', () => {
    const cards = { a: { ...fresh, reps: 2, interval: 6, due: '2027-01-03' } }
    expect(reviewCard(cards, 'a', QUALITY.correct, day)).toBe(cards)
    expect(reviewCard(cards, 'a', QUALITY.wrong, day)['a']!.reps).toBe(0)
  })
  it('traz as vencidas primeiro, da mais antiga para a mais nova', () => {
    const c = (due: string): Card => ({ ...fresh, due })
    expect(dueIds({ hoje: c(day), futura: c('2027-01-01'), antiga: c('2026-12-01') }, day)).toEqual(['antiga', 'hoje'])
  })
})
