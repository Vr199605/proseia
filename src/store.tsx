import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { explainLang, loadCourse, type Course, type ExplainLang } from './content'
import type { Exercise, Lang, Unit } from './content/schema'
import { buildExams, finishExam, type Attempt, type Banks, type Exam, type ExamRecord } from './engine/exam'
import { addMistakes, reviewCard } from './engine/review'
import { recordLesson } from './engine/progress'
import type { Result } from './engine/session'
import { localDay } from './engine/streak'
import { setVoiceChoices } from './speech'
import { translator, type Translate } from './i18n/strings'
import { defaults, loadAll, save, type ActiveLesson, type Saved, type Settings } from './storage/db'

interface Store extends Omit<Saved, 'active'> {
  /** Lição em andamento no curso atual. */
  active: ActiveLesson | null
  hasActive(course: Lang): boolean
  /** Idioma das explicações do curso atual. */
  native: Lang
  t: Translate
  persistent: boolean
  units: Unit[] | 'loading' | 'error'
  reloadUnits(): void
  setSettings(patch: Partial<Settings>): void
  setActive(active: ActiveLesson | null): void
  finishLesson(lessonId: string, result: Result): void
  banks: Banks
  exams: ExamRecord[]
  examList: Exam[]
  /** Todo exercício do curso pelo id: lições e provas. */
  exercises: Map<string, Exercise>
  setAttempt(attempt: Attempt): void
  submitExam(exam: Exam, attempt: Attempt): ExamRecord
  reviewed(id: string, quality: number): void
  finishReview(): void
  setCertName(name: string): void
  /** Unidades que o nivelamento deu como sabidas no curso atual. */
  mastered: number
  setPlacement(mastered: number): void
  erase(): void
}
const Ctx = createContext<Store | null>(null)
export function useStore(): Store {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore fora do provedor')
  return s
}

const withDay = (days: string[], today: string) => (days.includes(today) ? days : [...days, today])

/** "Unidade 3" ou, em curso com mais de um nível, "A2, unidade 3". */
export function useUnitName() {
  const { t, units } = useStore()
  const many = typeof units !== 'string' && new Set(units.map((u) => u.level)).size > 1
  return {
    unit: (u: Unit) => (many ? t('unitLevel', { l: u.level.toUpperCase(), n: u.number }) : t('unit', { n: u.number })),
    exam: (u: Unit) => (many ? t('unitExamLevel', { l: u.level.toUpperCase(), n: u.number }) : t('unitExam', { n: u.number })),
  }
}

export function StoreProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const [data, setData] = useState<Saved | null>(null)
  const [persistent, setPersistent] = useState(true)
  const [loaded, setLoaded] = useState<{ key: string; course: Course | 'error' } | null>(null)
  const [attempt, setAttempt] = useState(0)
  const latest = useRef<Saved | null>(null)

  useEffect(() => {
    let live = true
    void loadAll().then((r) => { if (live) { latest.current = r.data; setData(r.data); setPersistent(r.persistent) } })
    return () => { live = false }
  }, [])

  if (data) setVoiceChoices(data.settings.voices)
  const course = data?.settings.course ?? null
  // Prova de português em andamento segura o idioma em que começou: trocar no meio faria acerto virar erro.
  const examNative = course === 'pt' ? Object.values(data!.attempts).find((a) => a.examId.startsWith('pt-'))?.native as ExplainLang | undefined : undefined
  const native = examNative ?? (course ? explainLang(course, data!.settings.explain) : 'pt')
  const key = `${course}:${native}`
  useEffect(() => {
    if (!course) return
    let live = true
    const done = `${course}:${native}`
    setLoaded(null)
    loadCourse(course, native).then((c) => live && setLoaded({ key: done, course: c }), (e) => { console.error(e); if (live) setLoaded({ key: done, course: 'error' }) })
    return () => { live = false }
  }, [course, native, attempt])

  const update = useCallback((patch: Partial<Saved>) => {
    if (!latest.current) return
    latest.current = { ...latest.current, ...patch }
    setData(latest.current)
    void save(patch).then((ok) => { if (!ok) setPersistent(false) })
  }, [])

  const theme = data?.settings.theme
  const ui = data?.settings.ui ?? 'pt'
  useEffect(() => {
    if (theme === 'light' || theme === 'dark') document.documentElement.dataset.theme = theme
    else if (theme) delete document.documentElement.dataset.theme
  }, [theme])
  useEffect(() => { document.documentElement.lang = ui === 'pt' ? 'pt-BR' : ui }, [ui])

  const content = useMemo(() => {
    // Logo depois da troca de curso, o conteúdo em mãos ainda é o do curso anterior.
    const now: Course | 'loading' | 'error' = loaded?.key === key ? loaded.course : 'loading'
    const ok = typeof now === 'object' ? now : { units: [], banks: {} }
    const all = [...ok.units.flatMap((u) => u.lessons.flatMap((l) => l.exercises)), ...Object.values(ok.banks).flat()]
    return { units: typeof now === 'object' ? now.units : now, banks: ok.banks, examList: buildExams(ok.units, ok.banks), exercises: new Map(all.map((e) => [e.id, e])) }
  }, [loaded, key])

  const value = useMemo<Store | null>(() => data && {
    ...data, persistent, ...content, native,
    active: (data.settings.course && data.active[data.settings.course]) || null, t: translator(data.settings.ui),
    reloadUnits: () => setAttempt((n) => n + 1),
    setSettings: (p) => update({ settings: { ...latest.current!.settings, ...p } }),
    hasActive: (c) => Boolean(data.active[c]),
    setActive: (a) => { const c = latest.current!.settings.course; if (c) update({ active: { ...latest.current!.active, [c]: a ?? undefined } }) },
    finishLesson: (id, r) => {
      const now = new Date()
      const today = localDay(now)
      const { progress, days, cards, active, settings: { course: c } } = latest.current!
      update({ progress: recordLesson(progress, id, r.score, now.toISOString()), days: withDay(days, today), active: c ? { ...active, [c]: undefined } : active, cards: addMistakes(cards, r.missed, today) })
    },
    setAttempt: (a) => update({ attempts: { ...latest.current!.attempts, [a.examId]: a } }),
    submitExam: (exam, attempt) => {
      const now = new Date()
      const today = localDay(now)
      const { exams, days, cards, attempts } = latest.current!
      const record = finishExam(exam, attempt, now, native)
      const { [exam.id]: _, ...rest } = attempts
      // Erro de prova já pode ser revisto no mesmo dia.
      if (!exams.some((r) => r.id === record.id)) update({ exams: [...exams, record], attempts: rest, days: withDay(days, localDay(new Date(record.finishedAt))), cards: addMistakes(cards, record.wrong.map((w) => w.id), today, today) })
      return record
    },
    reviewed: (id, quality) => {
      const { cards } = latest.current!
      const today = localDay(new Date())
      update({ cards: !cards[id] && quality < 3 ? addMistakes(cards, [id], today) : reviewCard(cards, id, quality, today) })
    },
    finishReview: () => update({ days: withDay(latest.current!.days, localDay(new Date())) }),
    mastered: (data.settings.course && data.placed[data.settings.course]) || 0,
    setPlacement: (n) => {
      const { placed, settings: { course: c } } = latest.current!
      // Refazer o teste e ir pior não fecha o que já estava aberto.
      if (c) update({ placed: { ...placed, [c]: Math.max(n, placed[c] ?? 0) } })
    },
    setCertName: (certName) => update({ certName }),
    erase: () => { const { settings: _, ...blank } = defaults(); update(blank) },
  }, [data, persistent, content, native, update])

  return value ? <Ctx.Provider value={value}>{children}</Ctx.Provider> : <>{fallback}</>
}
