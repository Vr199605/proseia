import { addDay } from './streak'

/** Cartão do caderno de erros, agendado pelo algoritmo SM-2 (SuperMemo 2). */
export interface Card {
  ease: number
  /** Dias até a próxima revisão. */
  interval: number
  /** Acertos seguidos. */
  reps: number
  /** AAAA-MM-DD, no fuso do aluno. */
  due: string
  /** Quantas vezes o aluno errou. */
  lapses: number
}
export type Cards = Record<string, Card>

export const START_EASE = 2.5
const MIN_EASE = 1.3
/** A partir de 21 dias de intervalo, o item é tratado como aprendido (mas continua voltando). */
export const LEARNED_DAYS = 21
export const REVIEW_SIZE = 12

/** Nota do SM-2, de 0 a 5. O app não pede para o aluno se avaliar. */
export const QUALITY = { correct: 5, withNotice: 4, wrong: 2 } as const

export function sm2(card: Card, quality: number, today: string): Card {
  const miss = 5 - quality
  const ease = Math.max(MIN_EASE, card.ease + 0.1 - miss * (0.08 + miss * 0.02))
  if (quality < 3) return { ease, reps: 0, interval: 1, due: addDay(today), lapses: card.lapses + 1 }
  const interval = card.reps === 0 ? 1 : card.reps === 1 ? 6 : Math.round(card.interval * ease)
  return { ...card, ease, reps: card.reps + 1, interval, due: addDay(today, interval) }
}

/** Erro numa lição ou prova: cria o cartão, ou faz o que já existia voltar ao começo. */
export function addMistakes(cards: Cards, ids: string[], today: string, due = addDay(today)): Cards {
  const out = { ...cards }
  for (const id of ids) out[id] = { ...sm2(out[id] ?? { ease: START_EASE, interval: 0, reps: 0, due, lapses: 0 }, QUALITY.wrong, today), due }
  return out
}

export function reviewCard(cards: Cards, id: string, quality: number, today: string): Cards {
  const card = cards[id]
  // Acertar no treino livre, antes da data, não adianta o calendário.
  if (!card || (quality >= 3 && card.due > today)) return cards
  return { ...cards, [id]: sm2(card, quality, today) }
}

export const dueIds = (cards: Cards, today: string) =>
  Object.keys(cards).filter((id) => cards[id]!.due <= today).sort((a, b) => cards[a]!.due.localeCompare(cards[b]!.due) || cards[a]!.ease - cards[b]!.ease)
