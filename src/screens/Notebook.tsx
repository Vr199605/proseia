import { useState } from 'react'
import { Button, FullMessage, Listen } from '../components/ui'
import { Tito } from '../components/Tito'
import type { Exercise, Lang } from '../content/schema'
import { dueIds, LEARNED_DAYS, REVIEW_SIZE, type Card } from '../engine/review'
import { advance, isDone, isRetrying, justGrew, resultOf, startSession, type Outcome } from '../engine/session'
import { addDay, localDay } from '../engine/streak'
import { needsAudio, needsMic } from '../exercises'
import { summary } from '../exercises/summary'
import { go } from '../router'
import { useToday } from '../useToday'
import { canRecognize, canSpeak } from '../speech'
import { REACT } from '../i18n/cheers'
import { useStore } from '../store'
import { Step } from './Lesson'
import { StreakBar } from './Trail'

/** Só entra na revisão o que este aparelho consegue tocar ou ouvir. O resto espera, sem contar como erro. */
export function useReviewable() {
  const { settings, exercises } = useStore()
  return (ids: string[]) => ids.filter((id) => {
    const ex = exercises.get(id)
    return ex && !(needsAudio(ex) && !(settings.audio && (canSpeak() || ex.audioUrl))) && !(needsMic(ex) && !(settings.mic && canRecognize()))
  })
}

export function NotebookScreen({ lang }: { lang: Lang }) {
  const { t, cards, exercises, settings } = useStore()
  const reviewable = useReviewable()
  const today = useToday()
  const ids = Object.keys(cards).filter((id) => exercises.has(id)).sort((a, b) => cards[a]!.due.localeCompare(cards[b]!.due))
  if (!ids.length) return <FullMessage title={t('nbEmpty')} hint={t('nbEmptyHint')} action={<Button onClick={() => go('trilha')}>{t('backTrail')}</Button>} />

  const day = (d: string) => (d <= today ? t('today') : d === addDay(today) ? t('tomorrow') : t('onDate', { d: new Date(`${d}T12:00`).toLocaleDateString(settings.ui === 'pt' ? 'pt-BR' : settings.ui, { day: 'numeric', month: 'long' }) }))
  const due = reviewable(dueIds(cards, today))
  const upcoming = reviewable(ids).find((id) => cards[id]!.due > today)
  const learned = (c: Card) => c.interval >= LEARNED_DAYS && c.due > today
  const groups = [
    [t('nbToday'), ids.filter((id) => cards[id]!.due <= today)],
    [t('nbLater'), ids.filter((id) => cards[id]!.due > today && !learned(cards[id]!))],
    [t('nbLearned'), ids.filter((id) => learned(cards[id]!))],
  ] as const
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="font-print text-3xl">{t('notebookTitle')}</h1>
      <section className="mt-4 grid gap-3 rounded-sm border-2 border-print bg-caju p-4 text-print">
        <h2 className="font-print text-2xl">{due.length === 0 ? t('nbNone') : due.length === 1 ? t('nbDue1') : t('nbDue', { n: due.length })}</h2>
        {due.length === 0 && upcoming && <p>{t('nbNext', { d: day(cards[upcoming]!.due) })}</p>}
        <p>{t('nbHow')}</p>
        {due.length > 0
          ? <button type="button" onClick={() => go('revisao')} className="min-h-12 rounded-xl bg-print px-5 font-bold text-white">{t('nbStart')}</button>
          : upcoming && <button type="button" onClick={() => go('treino')} className="min-h-12 rounded-xl border-2 border-print px-5 font-bold">{t('nbPractice')}</button>}
      </section>
      {groups.map(([title, list]) => list.length > 0 && (
        <section key={title} className="mt-7">
          <h2 className="font-print text-xl">{title}</h2>
          <ul className="divide-y divide-line">
            {list.map((id) => {
              const ex = exercises.get(id)!
              const c = cards[id]!
              const s = summary(ex)
              return (
                <li key={id} className="flex items-start gap-2 py-3">
                  <div className="flex-1"><p lang={s.target ? lang : undefined} className="font-semibold">{s.text}</p><p className="text-base text-muted">{ex.why.rule}</p><p className="mt-1 text-base">{day(c.due).replace(/^./, (x) => x.toUpperCase())}, {c.lapses === 1 ? t('lapses1') : t('lapses', { n: c.lapses })}</p></div>
                  {s.target && <Listen text={s.text} lang={lang} />}
                </li>
              )
            })}
          </ul>
        </section>
      ))}
    </div>
  )
}

/** Sessão de revisão: as do dia, treino livre ou a revisão montada depois de uma prova. */
export function ReviewScreen({ ids, lang }: { ids: string[]; lang: Lang }) {
  const { t, exercises, reviewed, finishReview, cards, settings } = useStore()
  const reviewable = useReviewable()
  const [session, setSession] = useState(() => startSession(reviewable(ids).slice(0, REVIEW_SIZE).flatMap((id): Exercise[] => { const e = exercises.get(id); return e ? [e] : [] })))
  const [seed] = useState(() => String(Date.now()))
  if (!session.queue.length) return <FullMessage title={t('revNothing')} action={<Button onClick={() => go('caderno')}>{t('revBack')}</Button>} />

  if (isDone(session)) {
    const r = resultOf(session)
    const more = reviewable(dueIds(cards, localDay(new Date()))).filter((id) => !(id in session.first))
    return (
      <main className="mx-auto min-h-dvh max-w-xl">
        <div className="relative overflow-hidden bg-caju px-5 pt-10 pb-6 text-print [--cut:var(--color-caju)]">
          <Tito mood="open" className="unroll absolute -right-6 bottom-0 w-44" />
          <h1 className="max-w-[12ch] font-print text-3xl leading-tight">{REACT[settings.ui].reviewDone}</h1>
          <p className="mt-3 max-w-[22ch] text-lg">{r.score === null ? t('resNone') : t('resScore', { a: r.correct, b: r.graded })}</p>
        </div>
        <div className="grid gap-6 px-5 py-6"><StreakBar />
          <div className="grid gap-2">
            {more.length > 0 && <Button onClick={() => setSession(startSession(more.slice(0, REVIEW_SIZE).map((id) => exercises.get(id)!)))}>{t('revMore', { n: Math.min(more.length, REVIEW_SIZE) })}</Button>}
            <Button look={more.length ? 'soft' : 'main'} onClick={() => go('caderno')}>{t('revBack')}</Button>
            <Button look="soft" onClick={() => go('trilha')}>{t('backTrail')}</Button>
          </div>
        </div>
      </main>
    )
  }
  const ex = exercises.get(session.queue[session.position]!)!
  const step = (outcome: Outcome, quality: number) => {
    // O calendário considera só a primeira tentativa do dia.
    if (outcome !== 'skipped' && !isRetrying(session)) reviewed(ex.id, quality)
    const next = advance(session, outcome)
    setSession(next)
    window.scrollTo(0, 0)
    if (isDone(next) && resultOf(next).graded > 0) finishReview()
  }
  return <Step key={`${session.queue[0]}${session.position}`} ex={ex} lang={lang} seed={`${seed}:${session.position}`} position={session.position} total={session.queue.length} retry={isRetrying(session)} grew={justGrew(session)} onStep={step} exit="caderno" />
}
