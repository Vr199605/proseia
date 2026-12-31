import { z } from 'zod'
import { expand } from '../engine/patterns'
import { gradeText } from '../engine/text'

export const LANGS = ['en', 'es', 'it', 'fr', 'pt'] as const
export const LEVELS = ['a1', 'a2', 'b1', 'b2', 'c1', 'c2'] as const
export type Lang = (typeof LANGS)[number]
export type Level = (typeof LEVELS)[number]

export const ICONS = ['sun', 'mirror', 'globe', 'tools', 'key', 'suitcase', 'house', 'camera', 'bag', 'face', 'clock', 'calendar', 'moon', 'cup', 'heart', 'plate', 'coin', 'building', 'pin', 'arrows', 'bus', 'ball', 'shirt', 'cloud', 'cross', 'pill', 'phone', 'road'] as const

const text = z.string().trim().min(1)

/** Áudio gravado opcional (ex.: "/audio/en/a1/u1-d1.mp3"). Sem ele, o app usa a voz do aparelho. */
const audioUrl = text.optional()
const pair = z.strictObject({ target: text, native: text, audioUrl })
const whySchema = z.strictObject({ rule: text, example: pair })
/** Opção errada com a explicação do engano específico. */
const wrongOption = z.strictObject({ text, note: text.optional() })
const trap = z.strictObject({ match: text, note: text })

const base = {
  id: text,
  skill: z.enum(['reading', 'listening', 'grammar', 'writing', 'speaking']),
  why: whySchema,
  audioUrl,
}
const picks = { question: text, answer: text, wrong: z.array(wrongOption).min(1).max(4) }
const typed = { accepted: z.array(text).min(1), traps: z.array(trap).default([]) }

export const exerciseSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...base, type: z.literal('choice'), ...picks }),
  z.strictObject({ ...base, type: z.literal('build'), native: text, tokens: z.array(text).min(2), ...typed }),
  z.strictObject({ ...base, type: z.literal('translate'), to: z.enum(['target', 'native']), source: text, ...typed }),
  z.strictObject({ ...base, type: z.literal('gap'), sentence: text, native: text, options: z.array(text).min(2).optional(), ...typed }),
  z.strictObject({ ...base, type: z.literal('match'), pairs: z.array(z.strictObject({ a: text, b: text })).min(3).max(6) }),
  z.strictObject({ ...base, type: z.literal('dictation'), audio: text, native: text, ...typed }),
  z.strictObject({ ...base, type: z.literal('listen'), audio: text, ...picks }),
  z.strictObject({ ...base, type: z.literal('speak'), text, native: text }),
  z.strictObject({ ...base, type: z.literal('reading'), title: text, text, ...picks }),
  z.strictObject({ ...base, type: z.literal('dialogue'), situation: text, lines: z.array(z.strictObject({ who: text, text, audioUrl })).min(1), followUp: z.strictObject({ who: text, text }).optional(), answer: text, wrong: picks.wrong }),
  z.strictObject({ ...base, type: z.literal('fix'), wrongSentence: text, native: text, ...typed }),
  z.strictObject({ ...base, type: z.literal('write'), task: text, minWords: z.number().int().positive(), model: text, checklist: z.array(text).min(2) }),
])
export type Exercise = z.infer<typeof exerciseSchema>
export type ExerciseType = Exercise['type']
export type ExerciseOf<T extends ExerciseType> = Extract<Exercise, { type: T }>

const lessonSchema = z.strictObject({
  id: text,
  kind: z.enum(['lesson', 'review']),
  title: text,
  goal: text,
  icon: z.enum(ICONS),
  exercises: z.array(exerciseSchema).length(12),
})
export type Lesson = z.infer<typeof lessonSchema>

/** Só o formato, sem as conferências pesadas. É o que o app usa ao abrir: as conferências rodam nos testes. */
export const unitObject = z.strictObject({
  id: text,
  lang: z.enum(LANGS),
  level: z.enum(LEVELS),
  number: z.number().int().min(1).max(8),
  title: text,
  objective: text,
  vocabulary: z.array(z.strictObject({ term: text, native: text, audioUrl, example: pair, lesson: z.number().int().min(1).max(5) })).min(10),
  grammar: z.array(z.strictObject({
    id: text,
    title: text,
    explanation: z.array(text).min(1),
    table: z.strictObject({ head: z.array(text), rows: z.array(z.array(text)) }).optional(),
    examples: z.array(pair).min(2),
    watchOut: text.optional(),
  })).min(1),
  dialogue: z.strictObject({
    title: text,
    setting: text,
    lines: z.array(z.strictObject({ who: text, text, native: text, audioUrl })).min(4),
  }),
  lessons: z.array(lessonSchema).length(6),
})
export type Unit = z.infer<typeof unitObject>

/** Regras que o formato sozinho não garante. Um conteúdo impossível de acertar não passa daqui. */
function checkExercise(ex: Exercise, unit: Pick<Unit, 'lang' | 'level'>, fail: (msg: string) => void) {
  // Os cursos são explicados em português. O de português, em inglês ou espanhol.
  const answerLang = ex.type === 'translate' && ex.to === 'native' ? (unit.lang === 'pt' ? 'en' : 'pt') : unit.lang
  if ('wrong' in ex) {
    const all = [ex.answer, ...ex.wrong.map((w) => w.text)]
    if (new Set(all).size !== all.length) fail('opções repetidas')
  }
  if ('accepted' in ex) {
    for (const t of ex.traps) {
      for (const m of expand(t.match)) {
        const r = gradeText(m, ex.accepted, answerLang)
        if (r.status !== 'wrong') fail(`a armadilha "${m}" seria aceita como resposta certa`)
      }
    }
  }
  if (ex.type === 'gap') {
    if (ex.sentence.split('___').length !== 2) fail('a frase precisa ter exatamente uma lacuna ___')
    if (ex.options) {
      const right = ex.options.filter((o) => gradeText(o, ex.accepted, unit.lang).status !== 'wrong')
      if (right.length !== 1) fail(`deve haver exatamente 1 opção certa, há ${right.length}`)
    }
  }
  if (ex.type === 'build') {
    const bag = ex.tokens.map((t) => t.toLowerCase())
    const words = expand(ex.accepted[0]!)[0]!.replace(/[.,!?¿¡]/g, '').toLowerCase()
    let rest = words
    for (const t of [...bag].sort((a, b) => b.length - a.length)) {
      const re = new RegExp(`(^|\\s)${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$)`, 'u')
      rest = rest.replace(re, ' ')
    }
    if (rest.trim()) fail(`as peças não montam a resposta (sobra "${rest.trim()}")`)
  }
  if (ex.type === 'fix' && gradeText(ex.wrongSentence, ex.accepted, unit.lang).status !== 'wrong') fail('a frase errada seria aceita')
  if (ex.type === 'match') {
    if (new Set(ex.pairs.map((p) => p.a)).size !== ex.pairs.length || new Set(ex.pairs.map((p) => p.b)).size !== ex.pairs.length) fail('pares repetidos')
  }
  if (ex.type === 'write' && (unit.level === 'a1' || unit.level === 'a2')) fail('escrita livre só a partir do B1')
}

export const unitSchema = unitObject.superRefine((unit, ctx) => {
  const seen = new Set<string>()
  unit.lessons.forEach((lesson, li) => {
    if ((lesson.kind === 'review') !== (li === 5)) ctx.addIssue({ code: 'custom', message: 'a unidade deve ter 5 lições e, no fim, 1 revisão', path: ['lessons', li] })
    lesson.exercises.forEach((ex, ei) => {
      const fail = (message: string) => ctx.addIssue({ code: 'custom', message: `${ex.id}: ${message}`, path: ['lessons', li, 'exercises', ei] })
      if (seen.has(ex.id)) fail('id repetido')
      seen.add(ex.id)
      checkExercise(ex, unit, fail)
    })
  })
})

/** Banco da prova de uma unidade. A prova de nível junta os bancos das 8 unidades. */
export const BANK_MIN = { reading: 8, listening: 6, grammar: 10, writing: 6, speaking: 2 } as const
export const bankObject = z.strictObject({
  id: text,
  lang: z.enum(LANGS),
  level: z.enum(LEVELS),
  unit: z.number().int().min(1).max(8),
  questions: z.array(exerciseSchema),
})
export const bankSchema = bankObject.superRefine((bank, ctx) => {
  const seen = new Set<string>()
  bank.questions.forEach((q, i) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message: `${q.id}: ${message}`, path: ['questions', i] })
    if (seen.has(q.id)) fail('id repetido')
    seen.add(q.id)
    // Ligar pares corrige na hora, e escrita livre é autoavaliada: nenhuma das duas serve para prova.
    if (q.type === 'match' || q.type === 'write') fail(`o tipo ${q.type} não pode entrar em prova`)
    checkExercise(q, bank, fail)
  })
  for (const [skill, min] of Object.entries(BANK_MIN)) {
    const n = bank.questions.filter((q) => q.skill === skill).length
    if (n < min) ctx.addIssue({ code: 'custom', message: `${skill}: ${n} questões, mínimo ${min}` })
  }
})
