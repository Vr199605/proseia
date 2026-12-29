import type { Unit } from '../content/schema'

export interface LessonRecord { best: number | null; times: number; lastAt: string }
export type Progress = Record<string, LessonRecord>

/** Concluir a lição anterior libera a próxima, com qualquer nota. */
export function isLessonOpen(unit: Unit, index: number, progress: Progress): boolean {
  return index === 0 || Boolean(progress[unit.lessons[index - 1]!.id])
}

export function nextLessonIndex(unit: Unit, progress: Progress): number {
  return unit.lessons.findIndex((l) => !progress[l.id])
}

export function recordLesson(progress: Progress, lessonId: string, score: number | null, at: string): Progress {
  const old = progress[lessonId]
  const best = old?.best == null ? score : score == null ? old.best : Math.max(old.best, score)
  return { ...progress, [lessonId]: { best, times: (old?.times ?? 0) + 1, lastAt: at } }
}
