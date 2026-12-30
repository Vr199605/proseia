import type { Exercise, Lang, Level, Unit } from '../content/schema'
import { gradeExercise, type Answer } from './grade'
import type { Progress } from './progress'
import { shuffle } from './shuffle'

export const EXAM_SKILLS = ['reading', 'listening', 'grammar', 'writing'] as const
export type ExamSkill = (typeof EXAM_SKILLS)[number]
export type ExamKind = 'unit' | 'level'

export interface ExamRules {
  quota: Record<ExamSkill, number>
  minutes: number | null
  /** Mínimos em porcentagem. */
  passTotal: number
  passSkill: number | null
  waitHours: number
  /** Questões de fala no fim. Cada acerto soma 1 ponto ao total, sem contar contra. */
  bonus: number
}
export const RULES: Record<ExamKind, ExamRules> = {
  unit: { quota: { reading: 4, listening: 3, grammar: 5, writing: 3 }, minutes: null, passTotal: 70, passSkill: null, waitHours: 0, bonus: 0 },
  level: { quota: { reading: 10, listening: 10, grammar: 12, writing: 8 }, minutes: 45, passTotal: 75, passSkill: 60, waitHours: 24, bonus: 3 },
}
export const UNITS_PER_LEVEL = 8
export const LEVEL_BANK_MIN = 120
const MINUTE = 60_000

export interface Exam { id: string; kind: ExamKind; lang: Lang; level: Level; unit?: Unit; bank: Exercise[] }

export interface Attempt {
  examId: string
  startedAt: string
  seed: string
  questions: string[]
  bonus: string[]
  answers: Record<string, Answer>
  position: number
  /** O aluno não pode ouvir: a escuta sai da prova inteira e aparece como não avaliada. */
  noListening: boolean
  /** Idioma das explicações em que a prova começou. A correção e o texto ficam nele até a entrega. */
  native?: Lang
}

export interface SkillScore { correct: number; total: number }
export interface ExamRecord {
  id: string
  examId: string
  kind: ExamKind
  lang: Lang
  level: Level
  finishedAt: string
  passed: boolean
  correct: number
  total: number
  bonus: number
  /** null: habilidade não avaliada. */
  bySkill: Record<ExamSkill, SkillScore | null>
  questions: string[]
  wrong: { id: string; given: string }[]
}

export type Banks = Record<string, Exercise[]>
export const unitExamId = (unit: Unit) => `${unit.id}-prova`

const enough = (bank: Exercise[], kind: ExamKind) => EXAM_SKILLS.every((s) => bank.filter((q) => q.skill === s).length >= RULES[kind].quota[s])

/** As provas que existem de verdade. A de nível só nasce com as 8 unidades e 120 questões no banco. */
export function buildExams(units: Unit[], banks: Banks): Exam[] {
  const exams: Exam[] = []
  for (const unit of units) {
    const bank = banks[unit.id]
    if (bank && enough(bank, 'unit')) exams.push({ id: unitExamId(unit), kind: 'unit', lang: unit.lang, level: unit.level, unit, bank })
  }
  for (const level of new Set(units.map((u) => u.level))) {
    const inLevel = units.filter((u) => u.level === level)
    const bank = inLevel.flatMap((u) => banks[u.id] ?? [])
    const written = bank.filter((q) => q.skill !== 'speaking')
    if (inLevel.length === UNITS_PER_LEVEL && written.length >= LEVEL_BANK_MIN && enough(bank, 'level')) {
      const { lang } = inLevel[0]!
      exams.push({ id: `${lang}-${level}-prova`, kind: 'level', lang, level, bank })
    }
  }
  return exams
}

/** Sorteia a prova, começando pelas questões que o aluno menos viu nas tentativas anteriores. */
export function drawExam(exam: Exam, records: ExamRecord[], now: Date, can: { listen: boolean; speak: boolean }): Attempt {
  const rules = RULES[exam.kind]
  const seen = new Map<string, number>()
  for (const r of records) if (r.lang === exam.lang) for (const id of r.questions) seen.set(id, (seen.get(id) ?? 0) + 1)
  const seed = `${exam.id}:${now.toISOString()}`
  const pick = (skill: Exercise['skill'], n: number) =>
    shuffle(exam.bank.filter((q) => q.skill === skill), seed + skill)
      .sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0))
      .slice(0, n)
      .map((q) => q.id)
  return {
    examId: exam.id, startedAt: now.toISOString(), seed,
    questions: EXAM_SKILLS.flatMap((s) => pick(s, rules.quota[s])),
    bonus: can.speak ? pick('speaking', rules.bonus) : [],
    answers: {}, position: 0, noListening: !can.listen,
  }
}

/** Questões que o aluno vê, já sem a escuta quando ela saiu da prova. */
export function visibleQuestions(exam: Exam, a: Attempt): Exercise[] {
  const byId = new Map(exam.bank.map((q) => [q.id, q]))
  return [...a.questions, ...a.bonus].flatMap((id) => byId.get(id) ?? []).filter((q) => !(a.noListening && q.skill === 'listening'))
}

/** O relógio conta desde o início, com o app aberto ou fechado. */
export function msLeft(exam: Exam, a: Attempt, now: number): number | null {
  const { minutes } = RULES[exam.kind]
  return minutes === null ? null : Math.max(0, Date.parse(a.startedAt) + minutes * MINUTE - now)
}

const given = (a: Answer | undefined) => (a?.kind === 'text' || a?.kind === 'write' ? a.text : a?.kind === 'speech' ? a.transcript : '')
/** Arredonda para baixo: 74,9% nunca aparece como 75% ao lado de "não passou". */
export const percent = (s: SkillScore) => (s.total ? Math.floor((s.correct / s.total) * 100) : 0)

export function finishExam(exam: Exam, a: Attempt, now: Date, fallback: Lang = 'pt'): ExamRecord {
  const native = a.native ?? fallback
  const rules = RULES[exam.kind]
  const bySkill: ExamRecord['bySkill'] = { reading: null, listening: null, grammar: null, writing: null }
  const wrong: ExamRecord['wrong'] = []
  let correct = 0, total = 0, bonus = 0
  for (const q of visibleQuestions(exam, a)) {
    const answer = a.answers[q.id]
    const ok = answer ? gradeExercise(q, answer, exam.lang, native).correct : false
    if (q.skill === 'speaking') { if (ok) bonus++; continue }
    const s = (bySkill[q.skill] ??= { correct: 0, total: 0 })
    s.total++; total++
    if (ok) { s.correct++; correct++ } else wrong.push({ id: q.id, given: given(answer) })
  }
  const limit = rules.minutes === null ? Infinity : Date.parse(a.startedAt) + rules.minutes * MINUTE
  const finishedAt = new Date(Math.min(now.getTime(), limit)).toISOString()
  const reached = (part: number, whole: number, min: number) => whole > 0 && part * 100 >= min * whole
  const passed = reached(Math.min(total, correct + bonus), total, rules.passTotal)
    && EXAM_SKILLS.every((s) => rules.passSkill === null || !bySkill[s] || reached(bySkill[s].correct, bySkill[s].total, rules.passSkill))
  return { id: `${exam.id}:${a.startedAt}`, examId: exam.id, kind: exam.kind, lang: exam.lang, level: exam.level, finishedAt, passed, correct, total, bonus, bySkill, questions: [...a.questions, ...a.bonus], wrong }
}
export const totalScore = (r: ExamRecord): SkillScore => ({ correct: Math.min(r.total, r.correct + r.bonus), total: r.total })

export const hasPassed = (examId: string, records: ExamRecord[]) => records.some((r) => r.examId === examId && r.passed)

export type ExamStatus = { state: 'open' } | { state: 'locked' } | { state: 'waiting'; until: Date }
export function examStatus(exam: Exam, units: Unit[], progress: Progress, records: ExamRecord[], now: number, mastered = 0): ExamStatus {
  const ready = exam.unit
    ? !blockingLevel(exam.unit, units, records) && (units.indexOf(exam.unit) < mastered || exam.unit.lessons.every((l) => progress[l.id]))
    : units.filter((u) => u.level === exam.level).every((u) => hasPassed(unitExamId(u), records))
  if (!ready) return { state: 'locked' }
  const last = records.filter((r) => r.examId === exam.id).map((r) => Date.parse(r.finishedAt)).sort((a, b) => b - a)[0]
  const until = last === undefined || hasPassed(exam.id, records) ? 0 : last + RULES[exam.kind].waitHours * 60 * MINUTE
  return until > now ? { state: 'waiting', until: new Date(until) } : { state: 'open' }
}

/** O nível anterior que ainda não foi aprovado e segura esta unidade fechada. */
export function blockingLevel(unit: Unit, units: Unit[], records: ExamRecord[]): Level | null {
  const before = units.slice(0, units.indexOf(unit)).map((u) => u.level).filter((l) => l !== unit.level)
  return before.find((l) => !hasPassed(`${unit.lang}-${l}-prova`, records)) ?? null
}

/**
 * `mastered`: quantas unidades o teste de nivelamento deu como sabidas. Elas e a seguinte já nascem abertas.
 * Dentro do nível, concluir as lições abre a unidade seguinte.
 * O nível seguinte sempre pede a prova de nível: nem o nivelamento pula essa etapa.
 */
export function isUnitOpen(unit: Unit, units: Unit[], progress: Progress, records: ExamRecord[], mastered = 0): boolean {
  if (blockingLevel(unit, units, records)) return false
  const i = units.indexOf(unit)
  const before = units[i - 1]
  if (i <= mastered || !before || before.level !== unit.level) return true
  return before.lessons.every((l) => progress[l.id]) && isUnitOpen(before, units, progress, records, mastered)
}

/** Habilidades abaixo do mínimo. Se nenhuma ficou abaixo, a mais fraca entre as que tiveram erro. */
export function weakSkills(r: ExamRecord): ExamSkill[] {
  const min = RULES[r.kind].passSkill ?? RULES[r.kind].passTotal
  const scored = EXAM_SKILLS.flatMap((s) => (r.bySkill[s] && r.bySkill[s].correct < r.bySkill[s].total ? [{ s, p: percent(r.bySkill[s]) }] : []))
  const below = scored.filter((x) => x.p < min)
  return (below.length ? below : [...scored].sort((a, b) => a.p - b.p).slice(0, 1)).map((x) => x.s)
}

export const PERSONAL_REVIEW_SIZE = 12
/** Revisão sob medida: primeiro o que foi errado, depois lições das mesmas unidades nas habilidades fracas. */
export function personalReview(r: ExamRecord, units: Unit[], banks: Banks): string[] {
  const wrong = r.wrong.map((w) => w.id)
  const hit = units.filter((u) => (banks[u.id] ?? []).some((q) => wrong.includes(q.id)))
  const weak = weakSkills(r)
  const extra = hit.flatMap((u) => u.lessons.flatMap((l) => l.exercises)).filter((e) => weak.includes(e.skill as ExamSkill)).map((e) => e.id)
  return [...wrong, ...shuffle(extra, r.id)].slice(0, PERSONAL_REVIEW_SIZE)
}
