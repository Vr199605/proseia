import { useEffect, useRef } from 'react'
import { Tito } from '../components/Tito'
import { Button, Listen } from '../components/ui'
import type { Lesson, Unit } from '../content/schema'
import { unitExamId } from '../engine/exam'
import type { Result } from '../engine/session'
import { summary } from '../exercises/summary'
import { go } from '../router'
import { REACT } from '../i18n/cheers'
import { useStore, useUnitName } from '../store'
import { StreakBar } from './Trail'

export function ResultScreen({ unit, lesson, result }: { unit: Unit; lesson: Lesson; result: Result }) {
  const { t, examList } = useStore()
  const names = useUnitName()
  const h = useRef<HTMLHeadingElement>(null)
  useEffect(() => h.current?.focus(), [])
  const next = unit.lessons[unit.lessons.indexOf(lesson) + 1]
  const missed = lesson.exercises.filter((e) => result.missed.includes(e.id))
  return (
    <main className="mx-auto min-h-dvh max-w-xl">
      <div className="relative overflow-hidden bg-manga px-5 pt-10 pb-6 text-print [--cut:var(--color-manga)]">
        <Tito mood="open" className="unroll absolute -right-6 bottom-0 w-48" />
        <h1 lang={unit.lang} ref={h} tabIndex={-1} className="max-w-[12ch] font-print text-3xl leading-tight outline-none">{REACT[unit.lang][lesson.kind === 'review' ? 'unitDone' : 'lessonDone']}</h1>
        {result.score !== null && <p className="mt-3 font-print text-7xl leading-none tabular-nums">{result.score}%</p>}
        <p className="mt-3 max-w-[22ch] text-lg">{result.score === null ? t('resNone') : t('resScore', { a: result.correct, b: result.graded })}</p>
        {result.skipped > 0 && result.score !== null && <p className="max-w-[22ch]">{result.skipped === 1 ? t('resSkipped1') : t('resSkipped', { n: result.skipped })}</p>}
      </div>
      <div className="grid gap-6 px-5 py-6">
        <StreakBar />
        {missed.length > 0 ? (
          <section>
            <h2 className="font-print text-xl">{t('resMissed')}</h2>
            <ul className="mt-2 divide-y divide-line">{missed.map((e) => { const s = summary(e); return <li key={e.id} className="flex items-start gap-2 py-3"><div className="flex-1"><p lang={s.target ? unit.lang : undefined} className="font-semibold">{s.text}</p><p className="text-base text-muted">{e.why.rule}</p></div>{s.target && <Listen text={s.text} lang={unit.lang} />}</li> })}</ul>
          </section>
        ) : result.score !== null && <p lang={unit.lang}>{REACT[unit.lang].perfect}</p>}
        <div className="grid gap-2">
          {!next && examList.some((e) => e.id === unitExamId(unit)) && <Button onClick={() => go(`prova-${unitExamId(unit)}`)}>{names.exam(unit)}</Button>}
          {next && <Button onClick={() => go(`licao-${next.id}`)}>{t('nextLesson')}: {next.title}</Button>}
          <Button look="soft" onClick={() => go('trilha')}>{t('backTrail')}</Button>
        </div>
      </div>
    </main>
  )
}
