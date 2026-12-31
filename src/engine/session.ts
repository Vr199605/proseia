import type { Exercise } from '../content/schema'

export type Outcome = 'correct' | 'wrong' | 'skipped' | 'ungraded'

/**
 * Uma lição em andamento. Não existe vida nem bloqueio: o que foi errado volta uma vez no fim,
 * e a nota considera só a primeira tentativa. Exercício pulado por falta de áudio e escrita livre
 * (que é autoavaliada) não contam.
 */
export interface Session {
  queue: string[]
  position: number
  first: Record<string, Outcome>
  retryFrom: number
}

export interface Result {
  correct: number
  graded: number
  skipped: number
  /** 0 a 100. Se tudo foi pulado, não há nota. */
  score: number | null
  missed: string[]
}

export function startSession(exercises: Exercise[]): Session {
  return { queue: exercises.map((e) => e.id), position: 0, first: {}, retryFrom: exercises.length }
}

export function advance(s: Session, outcome: Outcome): Session {
  const id = s.queue[s.position]
  if (id === undefined) return s
  const isRetry = s.position >= s.retryFrom
  return {
    ...s,
    position: s.position + 1,
    first: isRetry ? s.first : { ...s.first, [id]: outcome },
    queue: !isRetry && outcome === 'wrong' ? [...s.queue, id] : s.queue,
  }
}

export const isDone = (s: Session) => s.position >= s.queue.length
export const isRetrying = (s: Session) => !isDone(s) && s.position >= s.retryFrom

/** A questão anterior foi errada e entrou de novo no fim: o total acabou de aumentar. */
export const justGrew = (s: Session) => s.position > 0 && s.position <= s.retryFrom && s.first[s.queue[s.position - 1]!] === 'wrong'

export function resultOf(s: Session): Result {
  const entries = Object.entries(s.first)
  const correct = entries.filter(([, o]) => o === 'correct').length
  const skipped = entries.filter(([, o]) => o === 'skipped').length
  const graded = entries.filter(([, o]) => o === 'correct' || o === 'wrong').length
  return {
    correct, graded, skipped,
    score: graded ? Math.round((correct / graded) * 100) : null,
    missed: entries.filter(([, o]) => o === 'wrong').map(([id]) => id),
  }
}
