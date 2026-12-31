import type { Exercise, Lang } from '../content/schema'
import { expand } from './patterns'
import { gradeText, similarity } from './text'

export type Answer =
  | { kind: 'text'; text: string }
  | { kind: 'match'; mistakes: number }
  | { kind: 'speech'; transcript: string }
  | { kind: 'write'; text: string; checked: number }

export interface Grade {
  correct: boolean
  /** Acerto com ressalva: faltou acento ou apóstrofo. */
  notice?: 'accent' | 'apostrophe'
  /** Resposta certa para mostrar na tela. */
  solution: string
  /** Explicação específica do engano cometido. */
  note?: string
}

export const SPEECH_PASS = 0.7
const HAS_TEXT = /[\p{L}\p{N}]/u
export const countWords = (s: string) => s.split(/\s+/).filter((w) => HAS_TEXT.test(w)).length
/** Só pontuação ou espaço é o mesmo que não responder. */
export const hasContent = (a: Answer | null | undefined): a is Answer => Boolean(a) && (a!.kind !== 'text' || HAS_TEXT.test(a!.text))

export function gradeExercise(ex: Exercise, answer: Answer, lang: Lang, native: Lang = 'pt'): Grade {
  switch (ex.type) {
    case 'choice': case 'listen': case 'reading': case 'dialogue': {
      const picked = answer.kind === 'text' ? answer.text : ''
      return { correct: picked === ex.answer, solution: ex.answer, note: ex.wrong.find((w) => w.text === picked)?.note }
    }
    case 'match':
      return { correct: answer.kind === 'match' && answer.mistakes === 0, solution: ex.pairs.map((p) => `${p.a} = ${p.b}`).join('; ') }
    case 'speak': {
      const said = answer.kind === 'speech' ? answer.transcript : ''
      return { correct: similarity(said, ex.text, lang) >= SPEECH_PASS, solution: ex.text }
    }
    case 'write':
      return { correct: answer.kind === 'write' && countWords(answer.text) >= ex.minWords, solution: ex.model }
    case 'build': case 'translate': case 'gap': case 'dictation': case 'fix': {
      const given = answer.kind === 'text' ? answer.text : ''
      const l = ex.type === 'translate' && ex.to === 'native' ? native : lang
      let r = gradeText(given, ex.accepted, l)
      // Na lacuna o aluno toca numa opção pronta: trocar de opção nunca é "faltou acento".
      if (ex.type === 'gap' && ex.options?.includes(given) && !ex.accepted.some((a) => expand(a).includes(given))) r = { ...r, status: 'wrong' }
      const trap = r.status === 'wrong'
        ? ex.traps.find((t) => expand(t.match).includes(given)) ?? ex.traps.find((t) => expand(t.match).some((m) => gradeText(given, [m], l).status !== 'wrong'))
        : undefined
      return {
        correct: r.status !== 'wrong',
        notice: r.status === 'accent' || r.status === 'apostrophe' ? r.status : undefined,
        solution: r.best,
        note: trap?.note,
      }
    }
  }
}
