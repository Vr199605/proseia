import type { Exercise } from '../content/schema'
import { expand } from '../engine/patterns'

/** Texto curto que representa o exercício na lista do que rever. */
export function summary(ex: Exercise): { text: string; target: boolean } {
  if (ex.type === 'match') return { text: ex.pairs.map((p) => p.a).join(', '), target: true }
  if (ex.type === 'speak') return { text: ex.text, target: true }
  if (ex.type === 'listen') return { text: ex.audio, target: true }
  if (ex.type === 'reading' || ex.type === 'choice') return { text: `${ex.question} ${ex.answer}`, target: false }
  if (ex.type === 'dialogue') return { text: ex.answer, target: true }
  if (ex.type === 'write') return { text: ex.task, target: false }
  const first = expand(ex.accepted[0]!)[0]!
  if (ex.type === 'gap') return { text: ex.sentence.replace(/['’]$/.test(first) ? /___ ?/ : '___', first), target: true }
  return ex.type === 'translate' && ex.to === 'native' ? { text: ex.source, target: true } : { text: first, target: true }
}
