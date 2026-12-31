import type { Exercise, Unit } from '../content/schema'
import { shuffle } from './shuffle'

/**
 * Nivelamento adaptativo, do fácil para o difícil. Primeiro sobe nível a nível: uma pergunta da
 * primeira unidade do nível e uma da última. Acertou as duas, passa para o próximo. No nível em que
 * errar, faz uma busca binária pelas unidades, com até 3 perguntas por unidade (2 acertos ou 2 erros).
 * O primeiro erro da subida é perdoado, para um descuido não decidir o resultado.
 */
export interface Placement {
  /** O aluno sabe pelo menos `lo` unidades e no máximo `hi`. */
  lo: number
  hi: number
  right: number
  wrong: number
  asked: string[]
  /** Última unidade de cada nível, contando a partir de 1. */
  ends: number[]
  /** Ainda pode errar uma vez na subida. */
  spare: boolean
}
const levelEnds = (units: Unit[]) => units.flatMap((u, i) => (units[i + 1]?.level === u.level ? [] : [i + 1]))
export const startPlacement = (units: Unit[]): Placement => ({ lo: 0, hi: units.length, right: 0, wrong: 0, asked: [], ends: levelEnds(units), spare: true })
export const placementDone = (p: Placement) => p.lo === p.hi
/** Enquanto nenhum nível foi reprovado, o teste está subindo. */
const climbing = (p: Placement) => p.hi === p.ends.at(-1)
const levelEnd = (p: Placement) => p.ends.find((e) => e > p.lo)!
/** Máximo de perguntas do curso. O teste pode terminar antes. */
export function maxQuestions(units: Unit[]) {
  const ends = levelEnds(units)
  const biggest = Math.max(...ends.map((e, i) => e - (ends[i - 1] ?? 0)))
  return 2 * ends.length + 1 + 3 * Math.ceil(Math.log2(biggest))
}
/** Número da unidade em teste, a partir de 1. */
export const probe = (p: Placement) => (climbing(p) ? (p.right === 0 ? p.lo + 1 : levelEnd(p)) : Math.ceil((p.lo + p.hi) / 2))

/** Só tipos em que chutar é difícil ou que exigem produzir a língua, sem áudio nem microfone. */
const TYPES: Exercise['type'][] = ['translate', 'fix', 'gap', 'build']
/** A primeira pergunta usa só os tipos mais leves. */
const FIRST: Exercise['type'][] = ['gap', 'build']
export function placementQuestion(p: Placement, units: Unit[], seed: string): Exercise {
  const unit = units[probe(p) - 1]!
  const all = unit.lessons.flatMap((l) => l.exercises).filter((e) => TYPES.includes(e.type) && !(e.type === 'translate' && e.to === 'native') && !p.asked.includes(e.id))
  const easy = p.asked.length ? all : all.filter((e) => FIRST.includes(e.type))
  return shuffle(easy.length ? easy : all, `${seed}:${p.asked.length}`)[0]!
}

export function answerPlacement(p: Placement, id: string, correct: boolean): Placement {
  const right = p.right + (correct ? 1 : 0)
  const wrong = p.wrong + (correct ? 0 : 1)
  const asked = [...p.asked, id]
  const next = { ...p, asked, right: 0, wrong: 0 }
  if (climbing(p)) {
    if (right === 2) return { ...next, lo: levelEnd(p) }
    if (correct) return { ...p, right, asked }
    if (p.spare) return { ...p, spare: false, asked }
    return { ...next, hi: levelEnd(p) - 1 }
  }
  if (right === 2) return { ...next, lo: probe(p) }
  if (wrong === 2) return { ...next, hi: probe(p) - 1 }
  return { ...p, right, wrong, asked }
}
