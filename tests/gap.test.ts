import { describe, expect, it } from 'vitest'
import { gradeExercise } from '../src/engine/grade'
import type { Exercise } from '../src/content/schema'

const gap = {
  id: 'x', type: 'gap', skill: 'grammar', sentence: '___ um sofá.', native: 'Há um sofá.',
  options: ['Tem', 'Têm', 'É'], accepted: ['Tem'], traps: [{ match: 'Têm', note: 'sem acento' }], why: { rule: '', example: { target: '', native: '' } },
} as unknown as Exercise

describe('lacuna com opções que só diferem no acento', () => {
  it('opção errada é erro, com a explicação dela', () => {
    const g = gradeExercise(gap, { kind: 'text', text: 'Têm' }, 'pt')
    expect(g.correct).toBe(false)
    expect(g.note).toBe('sem acento')
  })
  it('opção certa continua certa', () => expect(gradeExercise(gap, { kind: 'text', text: 'Tem' }, 'pt').correct).toBe(true))
})
