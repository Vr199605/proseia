import { useEffect, useRef, useState } from 'react'
import { Icon } from '../components/Icons'
import { Tito } from '../components/Tito'
import { Button } from '../components/ui'
import type { Unit } from '../content/schema'
import { gradeExercise, hasContent, type Answer } from '../engine/grade'
import { answerPlacement, maxQuestions, placementDone, placementQuestion, startPlacement } from '../engine/placement'
import { ExerciseView, instructionKey } from '../exercises'
import { go } from '../router'
import { blockingLevel } from '../engine/exam'
import { useStore, useUnitName } from '../store'

/** Saída visível da primeira escolha: volta para a capa, onde dá para trocar de curso. */
function Leave() {
  const { t } = useStore()
  return <button type="button" onClick={() => go('inicio')} className="flex min-h-11 w-fit items-center gap-2 rounded-xl border-2 border-line px-3 font-bold hover:border-ink"><Icon name="close" />{t('back')}</button>
}

/** Idioma das explicações do curso de português. */
export function ExplainPicker({ onPick }: { onPick(): void }) {
  const { setSettings } = useStore()
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {([['en', 'English', 'bg-manga'], ['es', 'Español', 'bg-ceu']] as const).map(([l, name, bg]) => <button key={l} type="button" lang={l} onClick={() => { setSettings({ explain: l }); onPick() }} className={`w-full rounded-sm border-2 border-print p-5 text-left font-print text-2xl text-print ${bg}`}>{name}</button>)}
    </div>
  )
}

export function StartScreen() {
  const { t, setPlacement, settings, units } = useStore()
  const name = t(`lang_${settings.course!}`).replace(/^./, (c) => c.toUpperCase())
  if (settings.course === 'pt')
    return (
      <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-5 px-5 py-8">
        <Leave />
        <Tito mood="ball" className="w-24 text-ink [--cut:var(--ground)]" />
        <h1 className="font-print text-3xl leading-tight">{name}: {t('explainTitle')}</h1>
        <ExplainPicker onPick={() => { setPlacement(0); go('trilha') }} />
        <p className="text-muted">{t('explainHint')}</p>
      </main>
    )
  const card = 'w-full rounded-sm border-2 border-print p-5 text-left text-print'
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-5 px-5 py-8">
      <Leave />
      <Tito mood="ball" className="w-24 text-ink [--cut:var(--ground)]" />
      <h1 className="font-print text-3xl leading-tight">{name} — {t('placeTitle').replace(/^./, (c) => c.toLowerCase())}</h1>
      <button type="button" className={`${card} bg-manga`} onClick={() => { setPlacement(0); go('trilha') }}><span className="block font-print text-2xl">{t('placeZero')}</span>{t('placeZeroHint')}</button>
      <button type="button" className={`${card} bg-ceu`} onClick={() => go('nivelamento')}><span className="block font-print text-2xl">{t('placeTest')}</span>{t('placeTestHint', { n: typeof units === 'string' ? 1 : maxQuestions(units) })}</button>
    </main>
  )
}

export function PlacementScreen({ units }: { units: Unit[] }) {
  const { t, setPlacement, placed, settings, native, exams } = useStore()
  const names = useUnitName()
  const [seed] = useState(() => String(Date.now()))
  const [state, setState] = useState(() => startPlacement(units))
  const [answer, setAnswer] = useState<Answer | null>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const done = placementDone(state)
  useEffect(() => { if (done || !(document.activeElement instanceof HTMLTextAreaElement)) heading.current?.focus({ preventScroll: true }) }, [state, done])

  if (done) {
    const known = state.lo
    const start = units[Math.min(known, units.length - 1)]!
    // Quem já sabe um nível inteiro ainda precisa da prova dele antes de seguir.
    const blocked = blockingLevel(start, units, exams)
    const all = known === units.length || blocked !== null
    return (
      <main className="mx-auto min-h-dvh max-w-xl">
        <div className="relative overflow-hidden bg-manga px-5 pt-10 pb-8 text-print [--cut:var(--color-manga)]">
          <Tito mood="open" className="unroll mb-4 w-44" />
          <h1 ref={heading} tabIndex={-1} className="font-print text-3xl leading-tight outline-none">{all ? t('placeAll', { l: (blocked ?? start.level).toUpperCase() }) : units[0]!.level === start.level ? t('placeResult', { n: start.number }) : `${names.unit(start)}`}</h1>
          {!all && <p className="mt-2 text-xl font-semibold">{start.title}</p>}
          {!all && <p>{start.objective}</p>}
        </div>
        <div className="grid gap-4 px-5 py-6">
          <p>{t(all ? 'placeAllHint' : known === 0 ? 'placeFirstHint' : 'placeResultHint')}</p>
          <Button onClick={() => { setPlacement(known); go('trilha') }}>{t('placeGo')}</Button>
        </div>
      </main>
    )
  }

  const ex = placementQuestion(state, units, seed)
  const next = (a: Answer | null) => {
    setState(answerPlacement(state, ex.id, a !== null && gradeExercise(ex, a, units[0]!.lang, native).correct))
    setAnswer(null)
    window.scrollTo(0, 0)
  }
  return (
    <form className="mx-auto flex min-h-dvh max-w-xl flex-col" onSubmit={(e) => { e.preventDefault(); if (hasContent(answer)) next(answer) }}>
      <header className="flex items-center gap-3 border-b-3 border-string px-3 py-2">
        <button type="button" onClick={() => go(settings.course && placed[settings.course] !== undefined ? 'ajustes' : 'comecar')} aria-label={t('back')} className="grid size-11 place-items-center rounded-full hover:bg-pick"><Icon name="close" /></button>
        <p className="flex-1 font-bold">{t('placeName')}</p><p className="text-right leading-tight text-muted">{t('placeQ', { n: state.asked.length + 1, max: maxQuestions(units) })}<span className="block text-sm">{t('placeShort')}</span></p>
      </header>
      <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
        <h1 ref={heading} tabIndex={-1} className="font-print text-xl outline-none">{t(instructionKey(ex), { lang: t(`lang_${units[0]!.lang}`) })}</h1>
        <ExerciseView key={ex.id} exam ex={ex} lang={units[0]!.lang} seed={seed + ex.id} locked={false} value={answer} onChange={setAnswer} onSubmit={setAnswer} onAudioFail={() => {}} />
      </main>
      <footer className="sticky bottom-0 flex gap-3 border-t border-line bg-ground px-5 py-3">
        <Button look="soft" onClick={() => next(null)}>{t('dontKnow')}</Button>
        <Button type="submit" className="flex-1" disabled={!hasContent(answer)}>{t('nextQ')}</Button>
      </footer>
    </form>
  )
}
