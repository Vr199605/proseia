import { describe, expect, it } from 'vitest'
import type { Exercise } from '../src/content/schema'
import { buildExams, drawExam, examStatus, EXAM_SKILLS, finishExam, isUnitOpen, msLeft, percent, personalReview, RULES, totalScore, unitExamId, visibleQuestions, weakSkills, type Attempt, type Exam, type ExamRecord, type ExamSkill } from '../src/engine/exam'
import type { Answer } from '../src/engine/grade'
import { expand } from '../src/engine/patterns'
import type { Progress } from '../src/engine/progress'
import { bank1, fakeLevel, unit1 } from './helpers'

const T0 = new Date('2026-12-28T12:00:00Z')
const later = (min: number) => new Date(T0.getTime() + min * 60_000)
const can = { listen: true, speak: true }
const { units, banks } = fakeLevel()
const level = buildExams(units, banks).find((e) => e.kind === 'level')!
const unitExam = buildExams([unit1], { [unit1.id]: bank1 })[0]!

function right(q: Exercise): Answer {
  if (q.type === 'speak') return { kind: 'speech', transcript: q.text }
  if ('accepted' in q) return { kind: 'text', text: expand(q.accepted[0]!)[0]! }
  return { kind: 'text', text: 'answer' in q ? q.answer : '' }
}
/** Responde certo, menos `miss` questões de cada habilidade. */
function answer(exam: Exam, a: Attempt, miss: Partial<Record<ExamSkill | 'speaking', number>> = {}): Attempt {
  const left = { ...miss }
  const answers: Attempt['answers'] = {}
  for (const q of visibleQuestions(exam, a)) { if ((left[q.skill] ?? 0) > 0) left[q.skill]!--; else answers[q.id] = right(q) }
  return { ...a, answers }
}
const run = (exam: Exam, miss = {}, records: ExamRecord[] = [], at = T0, c = can) => finishExam(exam, answer(exam, drawExam(exam, records, at, c), miss), new Date(at.getTime() + 600_000))

describe('sorteio', () => {
  it('prova de unidade: 15 questões, sem fala e sem repetir', () => {
    const a = drawExam(unitExam, [], T0, can)
    expect(new Set(a.questions).size).toBe(15)
    expect(a.bonus).toEqual([])
  })
  it('prova de nível: 40 questões nas 4 habilidades, mais 3 de bônus', () => {
    const qs = visibleQuestions(level, drawExam(level, [], T0, can))
    for (const s of EXAM_SKILLS) expect(qs.filter((q) => q.skill === s)).toHaveLength(RULES.level.quota[s])
    expect(qs.filter((q) => q.skill !== 'speaking')).toHaveLength(40)
    expect(qs.filter((q) => q.skill === 'speaking')).toHaveLength(3)
  })
  it('a segunda tentativa traz só questões que ainda não caíram', () => {
    for (const exam of [unitExam, level]) {
      const first = run(exam)
      const second = drawExam(exam, [first], later(3000), can)
      expect(second.questions.filter((id) => first.questions.includes(id))).toEqual([])
    }
  })
  it('a prova de nível só existe com 8 unidades e 120 questões', () => {
    expect(buildExams(units.slice(0, 7), banks).some((e) => e.kind === 'level')).toBe(false)
    const small = Object.fromEntries(Object.entries(banks).map(([k, b]) => [k, b.filter((_, i) => i % 3 === 0)]))
    expect(buildExams(units, small).some((e) => e.kind === 'level')).toBe(false)
  })
})

describe('nota e aprovação', () => {
  it('unidade: 11 de 15 passa (73%), 10 de 15 não (66%)', () => {
    expect(run(unitExam, { reading: 4 })).toMatchObject({ correct: 11, total: 15, passed: true })
    const r = run(unitExam, { reading: 4, grammar: 1 })
    expect(r).toMatchObject({ correct: 10, passed: false })
    expect(percent(totalScore(r))).toBe(66)
  })
  it('nível: 30 de 40 passa, 29 não', () => {
    expect(run(level, { reading: 4, listening: 3, grammar: 3 }).passed).toBe(true)
    expect(run(level, { reading: 4, listening: 3, grammar: 4, speaking: 3 }).passed).toBe(false)
  })
  it('nível: total alto não salva uma habilidade abaixo de 60%', () => {
    const r = run(level, { listening: 5, speaking: 3 })
    expect(percent(totalScore(r))).toBe(87)
    expect(r.passed).toBe(false)
    expect(run(level, { listening: 4 }).passed).toBe(true)
    // 5 de 8 é 62%: passa. 4 de 8 é 50%: não passa.
    expect(run(level, { writing: 3 }).passed).toBe(true)
    expect(run(level, { writing: 4 }).passed).toBe(false)
  })
  it('fala é bônus: soma no total e nunca tira ponto', () => {
    const miss = { reading: 4, listening: 3, grammar: 4 }
    expect(run(level, miss)).toMatchObject({ correct: 29, bonus: 3, passed: true })
    expect(percent(totalScore(run(level)))).toBe(100)
    expect(run(level, { speaking: 3 }).passed).toBe(true)
  })
  it('sem resposta conta como erro', () => {
    expect(finishExam(unitExam, drawExam(unitExam, [], T0, can), later(1))).toMatchObject({ correct: 0, passed: false })
  })
  it('sem áudio, a escuta sai da conta e fica como não avaliada', () => {
    const r = run(level, {}, [], T0, { listen: false, speak: false })
    expect(r).toMatchObject({ total: 30, correct: 30, passed: true })
    expect(r.bySkill.listening).toBeNull()
  })
})

describe('tempo', () => {
  const a = drawExam(level, [], T0, can)
  it('corre com o app fechado e não fica negativo', () => {
    expect(msLeft(level, a, later(44).getTime())).toBe(60_000)
    expect(msLeft(level, a, later(500).getTime())).toBe(0)
    expect(msLeft(unitExam, drawExam(unitExam, [], T0, can), later(500).getTime())).toBeNull()
  })
  it('prova vencida termina na hora em que o tempo acabou', () => {
    expect(finishExam(level, a, later(500)).finishedAt).toBe(later(45).toISOString())
  })
})

describe('desbloqueio', () => {
  const doneAll = (us = units): Progress => Object.fromEntries(us.flatMap((u) => u.lessons.map((l) => [l.id, { best: 0, times: 1, lastAt: '' }])))
  const pass = (e: Exam) => run(e)
  it('a prova da unidade abre com as 6 lições, com qualquer nota', () => {
    expect(examStatus(unitExam, [unit1], {}, [], T0.getTime()).state).toBe('locked')
    expect(examStatus(unitExam, [unit1], doneAll([unit1]), [], T0.getTime()).state).toBe('open')
  })
  it('a prova de nível abre com as 8 provas de unidade', () => {
    const unitExams = buildExams(units, banks).filter((e) => e.kind === 'unit')
    const passed = unitExams.map(pass)
    expect(examStatus(level, units, {}, passed.slice(0, 7), T0.getTime()).state).toBe('locked')
    expect(examStatus(level, units, {}, passed, T0.getTime()).state).toBe('open')
  })
  it('reprovado no nível espera 24 h, e na unidade não espera', () => {
    const passed = buildExams(units, banks).filter((e) => e.kind === 'unit').map(pass)
    const fail = finishExam(level, drawExam(level, [], T0, can), later(10))
    const at = (m: number) => examStatus(level, units, {}, [...passed, fail], later(m).getTime())
    expect(at(10 + 24 * 60 - 1)).toEqual({ state: 'waiting', until: later(10 + 24 * 60) })
    expect(at(10 + 24 * 60).state).toBe('open')
    const u = finishExam(unitExam, drawExam(unitExam, [], T0, can), later(10))
    expect(examStatus(unitExam, [unit1], doneAll([unit1]), [u], later(11).getTime()).state).toBe('open')
  })
  it('concluir as lições abre a próxima unidade, e o próximo nível pede a prova', () => {
    const a2 = fakeLevel('a2').units
    const all = [...units, ...a2]
    expect(isUnitOpen(units[1]!, all, {}, [])).toBe(false)
    expect(isUnitOpen(units[1]!, all, doneAll([units[0]!]), [])).toBe(true)
    expect(isUnitOpen(units[2]!, all, doneAll([units[1]!]), [])).toBe(false)
    expect(isUnitOpen(a2[0]!, all, doneAll(), [])).toBe(false)
    expect(isUnitOpen(a2[0]!, all, doneAll(), [pass(level)])).toBe(true)
  })
})

describe('nivelamento e troca de nível', () => {
  const a2 = fakeLevel('a2')
  const all = [...units, ...a2.units]
  const passedA1 = run(level)
  it('saber tudo do A1 no nivelamento não abre o A2 sem a prova de nível', () => {
    expect(isUnitOpen(units[7]!, all, {}, [], 9)).toBe(true)
    expect(isUnitOpen(a2.units[0]!, all, {}, [], 8)).toBe(false)
    expect(isUnitOpen(a2.units[0]!, all, {}, [], 9)).toBe(false)
    expect(isUnitOpen(a2.units[0]!, all, {}, [passedA1], 8)).toBe(true)
  })
  it('a prova de unidade do A2 também espera a prova do A1', () => {
    const exam = buildExams(all, { ...banks, ...a2.banks }).find((e) => e.unit === a2.units[0])!
    expect(examStatus(exam, all, {}, [], T0.getTime(), 9).state).toBe('locked')
    expect(examStatus(exam, all, {}, [passedA1], T0.getTime(), 9).state).toBe('open')
  })
  it('dentro do A2, a unidade 2 pede as lições da 1', () => {
    expect(isUnitOpen(a2.units[1]!, all, {}, [passedA1])).toBe(false)
  })
})

describe('depois da prova', () => {
  it('aponta as habilidades abaixo do mínimo', () => {
    expect(weakSkills(run(level, { listening: 5, writing: 4, grammar: 1 }))).toEqual(['listening', 'writing'])
    expect(weakSkills(run(level, { grammar: 1 }))).toEqual(['grammar'])
    expect(weakSkills(run(level))).toEqual([])
  })
  it('monta a revisão com os erros e completa com lições da mesma habilidade', () => {
    const r = run(level, { listening: 5 })
    const ids = personalReview(r, units, banks)
    const wrong = r.wrong.map((w) => w.id)
    expect(ids.slice(0, 5)).toEqual(wrong)
    expect(ids).toHaveLength(12)
    expect(new Set(ids).size).toBe(12)
    const lessons = new Map(units.flatMap((u) => u.lessons.flatMap((l) => l.exercises)).map((e) => [e.id, e]))
    for (const id of ids.slice(5)) expect(lessons.get(id)!.skill).toBe('listening')
  })
  it('o id da prova da unidade é estável', () => expect(unitExamId(unit1)).toBe('en-a1-u1-prova'))
})
