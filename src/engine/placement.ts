import type { Exercise, Unit } from '../content/schema'
import { shuffle } from './shuffle'

/**
 * Nivelamento adaptativo: uma busca binária pelas unidades. Cada rodada testa uma unidade com até
 * 3 perguntas e para assim que houver 2 acertos ou 2 erros. Com 8 unidades são até 12 perguntas, e com 16, até 15.
 */
export interface Placement {
  /** O aluno sabe pelo menos `lo` unidades e no máximo `hi`. */
  lo: number
  hi: number
  right: number
  wrong: number
  asked: string[]
}
export const startPlacement = (units: Unit[]): Placement => ({ lo: 0, hi: units.length, right: 0, wrong: 0, asked: [] })
export const placementDone = (p: Placement) => p.lo === p.hi
/** Máximo de perguntas para um curso com `units` unidades. */
export const maxQuestions = (units: number) => 3 * Math.ceil(Math.log2(units + 1))
/** Número da unidade em teste, a partir de 1. */
export const probe = (p: Placement) => Math.ceil((p.lo + p.hi) / 2)

/** Só tipos em que chutar é difícil ou que exigem produzir a língua, sem áudio nem microfone. */
const TYPES: Exercise['type'][] = ['translate', 'fix', 'gap', 'build']
export function placementQuestion(p: Placement, units: Unit[], seed: string): Exercise {
  const unit = units[probe(p) - 1]!
  const pool = unit.lessons.flatMap((l) => l.exercises).filter((e) => TYPES.includes(e.type) && !(e.type === 'translate' && e.to === 'native') && !p.asked.includes(e.id))
  return shuffle(pool, `${seed}:${p.asked.length}`)[0]!
}

export function answerPlacement(p: Placement, id: string, correct: boolean): Placement {
  const right = p.right + (correct ? 1 : 0)
  const wrong = p.wrong + (correct ? 0 : 1)
  const asked = [...p.asked, id]
  if (right === 2) return { lo: probe(p), hi: p.hi, right: 0, wrong: 0, asked }
  if (wrong === 2) return { lo: p.lo, hi: probe(p) - 1, right: 0, wrong: 0, asked }
  return { ...p, right, wrong, asked }
}
