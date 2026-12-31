import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon } from '../components/Icons'
import { Tito } from '../components/Tito'
import { Button, FullMessage, Listen, Notice } from '../components/ui'
import type { Exercise, Lang, Lesson, Unit } from '../content/schema'
import { advance, isDone, isRetrying, justGrew, resultOf, startSession, type Outcome, type Result } from '../engine/session'
import { gradeExercise, type Answer, type Grade } from '../engine/grade'
import { QUALITY } from '../engine/review'
import { diffWords } from '../engine/text'
import { countWords, hasContent } from '../engine/grade'
import type { Pending } from '../storage/db'
import { ExerciseView, instructionKey, needsAudio, needsMic } from '../exercises'
import { go } from '../router'
import { canRecognize, canSpeak, hush } from '../speech'
import { CHEERS, REACT } from '../i18n/cheers'
import { useStore } from '../store'
import { ResultScreen } from './Result'

export function LessonScreen({ unit, lesson }: { unit: Unit; lesson: Lesson }) {
  const { settings, active, setActive, finishLesson, progress } = useStore()
  const byId = useMemo(() => new Map(lesson.exercises.map((e) => [e.id, e])), [lesson])
  const [run, setRun] = useState(() => {
    if (active?.lessonId === lesson.id && !isDone(active.session) && active.session.queue.every((id) => byId.has(id))) return active
    const usable = lesson.exercises.filter((e) => !(needsAudio(e) && !(settings.audio && (canSpeak() || e.audioUrl))) && !(needsMic(e) && !(settings.mic && canRecognize())))
    return { lessonId: lesson.id, seed: `${lesson.id}:${progress[lesson.id]?.times ?? 0}`, session: startSession(usable) }
  })
  // O resultado fica na entrada do histórico: sobrevive a recarregar e some ao sair da tela.
  const [result, setResult] = useState<Result | null>(() => (history.state?.lesson === lesson.id ? history.state.result : null))

  if (result) return <ResultScreen unit={unit} lesson={lesson} result={result} />

  const { session } = run
  const ex = byId.get(session.queue[session.position] ?? '')
  if (!ex) return <FullMessage title="Lição sem exercícios" />

  const step = (outcome: Outcome) => {
    const next = { ...run, pending: undefined, session: advance(session, outcome) }
    setRun(next)
    window.scrollTo(0, 0)
    if (isDone(next.session)) {
      const r = resultOf(next.session)
      finishLesson(lesson.id, r)
      history.replaceState({ lesson: lesson.id, result: r }, '')
      setResult(r)
    } else setActive(next)
  }
  return <Step key={session.position} ex={ex} lang={unit.lang} seed={`${run.seed}:${session.position}`} position={session.position} total={session.queue.length} retry={isRetrying(session)} grew={justGrew(session)} onStep={step} saved={run.pending} onPending={(pending) => { const now = { ...run, pending }; setRun(now); setActive(now) }} />
}

/** O barbante estica conforme a lição avança, e o Tito rola por ele. */
function StringProgress({ position, total }: { position: number; total: number }) {
  const { t } = useStore()
  const pct = (position / total) * 100
  return (
    <div role="progressbar" aria-label={t('progress')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={position} className="relative mx-4 h-8 flex-1">
      <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-line" />
      <div className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-string transition-[width] duration-500" style={{ width: `${pct}%` }} />
      <div className="absolute top-0 -ml-4 size-8 transition-[left] duration-500" style={{ left: `${pct}%` }}>
        <Tito mood="ball" className="size-8 text-ink transition-transform duration-500 [--cut:var(--ground)]" />
      </div>
    </div>
  )
}

export function Step({ ex, lang, seed, position, total, retry, grew, onStep, exit = 'trilha', saved, onPending }: { grew: boolean; saved?: Pending; onPending?(p: Pending): void; ex: Exercise; lang: Lang; seed: string; position: number; total: number; retry: boolean; onStep(o: Outcome, quality: number): void; exit?: string }) {
  const { t, native, settings } = useStore()
  const [answer, setAnswer] = useState<Answer | null>(saved?.answer ?? null)
  const [grade, setGrade] = useState<Grade | null>(() => (saved?.checked ? gradeExercise(ex, saved.answer, lang, native) : null))
  const [audioFail, setAudioFail] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const nextBtn = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    // Caixa de texto pega o foco sozinha. Nos outros, o leitor de tela começa pela instrução.
    if (!(document.activeElement instanceof HTMLTextAreaElement)) heading.current?.focus({ preventScroll: true })
    return hush
  }, [])
  useEffect(() => { if (grade) nextBtn.current?.focus({ preventScroll: true }) }, [grade])

  const short = ex.type === 'write' && (answer?.kind !== 'write' || countWords(answer.text) < ex.minWords)
  const change = (a: Answer | null) => { setAnswer(a); if (ex.type === 'match' && a) onPending?.({ answer: a, checked: false }) }
  const submit = (a: Answer | null) => { if (hasContent(a) && !grade && !short) { hush(); setAnswer(a); setGrade(gradeExercise(ex, a, lang, native)); onPending?.({ answer: a, checked: true }) } }
  const skippable = needsAudio(ex) || needsMic(ex)
  const langName = t(`lang_${lang}`)

  return (
    <form className="mx-auto flex min-h-dvh max-w-xl flex-col" onSubmit={(e) => { e.preventDefault(); submit(answer) }}>
      <header className="flex items-center px-3 pt-3">
        <button type="button" onClick={() => go(exit)} aria-label={t('close')} className="grid size-11 place-items-center rounded-full hover:bg-pick"><Icon name="close" /></button>
        <StringProgress position={position} total={total} />
        <span className="min-w-11 text-right text-sm text-muted tabular-nums">{position + 1}/{total}</span>
      </header>
      <main className={`flex flex-col gap-5 px-5 pt-5 ${grade ? 'pb-4' : 'flex-1 pb-8'}`}>
        <div>
          {retry && <p role="status" className="mb-3 rounded-xl bg-pick px-4 py-3 font-bold">{REACT[settings.ui].retry}. {t('backAgain')}</p>}
          {grew && !retry && <p role="status" className="mb-3 rounded-xl bg-pick px-4 py-3 font-bold">{t('willReturn', { n: total })}</p>}
          <h1 ref={heading} tabIndex={-1} className="font-print text-xl text-ink outline-none">{t(instructionKey(ex), { lang: ex.type === 'translate' && ex.to === 'native' ? t(`lang_${native}`) : langName })}</h1>
        </div>
        {audioFail && !grade && <Notice tone="bad">{t('audioError')}</Notice>}
        <ExerciseView ex={ex} lang={lang} seed={seed} locked={grade !== null} value={answer} onChange={change} onSubmit={submit} onAudioFail={() => setAudioFail(true)} />
      </main>
      {grade && <Explanation ex={ex} grade={grade} answer={answer} lang={lang} />}
      <footer className={`sticky bottom-0 ${grade ? 'mt-auto' : ''}`}>
        {grade
          ? <div className={`rise flex flex-wrap items-center gap-x-3 gap-y-2 border-t-3 px-5 py-3 ${grade.correct ? 'border-good bg-good-bg' : 'border-bad bg-bad-bg'}`}>
              <Verdict ex={ex} grade={grade} cheer={CHEERS[settings.ui][position % 3]!} />
              <Button ref={nextBtn} key="next" className="w-full" onClick={() => onStep(ex.type === 'write' ? 'ungraded' : grade.correct ? 'correct' : 'wrong', grade.correct ? (grade.notice ? QUALITY.withNotice : QUALITY.correct) : QUALITY.wrong)}>{t('next')}</Button>
            </div>
          : ex.type !== 'match' && <div className="grid gap-1 border-t border-line bg-ground px-5 py-3">
              <Button key="check" type="submit" className="w-full" disabled={!hasContent(answer) || short}>{t(ex.type === 'write' ? 'checkText' : 'check')}</Button>
              {skippable && <Button look="plain" onClick={() => onStep('skipped', 0)}>{t(needsMic(ex) ? 'cantSpeak' : 'cantHear')}</Button>}
            </div>}
      </footer>
    </form>
  )
}

function Verdict({ ex, grade, cheer }: { ex: Exercise; grade: Grade; cheer: string }) {
  const { t, settings } = useStore()
  const react = REACT[settings.ui]
  const good = grade.correct
  return (
    <div className="flex w-full items-center gap-3" role="status">
      <Tito mood={good ? 'open' : 'ball'} className={good ? 'unroll w-12 text-good [--cut:var(--good-bg)]' : 'w-9 text-bad [--cut:var(--bad-bg)]'} />
      <p className={`font-print text-2xl leading-tight ${good ? 'text-good' : 'text-bad'}`}>{ex.type === 'write' && good ? t('yourText') : grade.notice ? react[grade.notice] : good ? cheer : react.wrong}</p>
    </div>
  )
}

function Explanation({ ex, grade, answer, lang }: { ex: Exercise; grade: Grade; answer: Answer | null; lang: Lang }) {
  const { t } = useStore()
  const toNative = ex.type === 'translate' && ex.to === 'native'
  const questionInNative = ex.type === 'listen' || ex.type === 'reading' || ex.type === 'choice'
  const solutionLang = toNative || questionInNative ? undefined : lang
  const typed = answer?.kind === 'text' && 'accepted' in ex && ex.type !== 'gap'
  const good = grade.correct
  const native = 'native' in ex ? ex.native : undefined
  return (
    <section aria-label={t(good ? 'answerIs' : 'whyTitle')} className="grid gap-3 px-5 pt-1 pb-5 empty:hidden">
      {ex.type !== 'match' && ex.type !== 'write' && (!good || grade.notice || typed || solutionLang) && (
        <div>
          {!good && <p className="text-base text-muted">{t('answerIs')}</p>}
          <div className="flex items-center gap-1">
            <p lang={solutionLang} className={`text-xl font-semibold ${good ? 'w-fit rounded bg-manga px-2 text-print' : ''}`}>
              {!good && typed ? diffWords(answer.text, grade.solution).map((w, i) => <span key={i}>{i > 0 && ' '}{w.missed ? <mark className="rounded bg-manga px-1 text-print">{w.word}</mark> : w.word}</span>) : grade.solution}
            </p>
            {solutionLang && <Listen text={grade.solution} lang={lang} />}
          </div>
          {native && ex.type === 'dictation' && <p className="text-muted">{native}</p>}
        </div>
      )}
      {!good && <div className="grid gap-2 rounded-xl border-2 border-bad bg-surface p-4"><h2 className="font-bold">{t('whyTitle')}</h2>{grade.note && <p>{grade.note}</p>}<Rule ex={ex} lang={lang} /></div>}
      {good && ex.type !== 'write' && <details className="text-base"><summary className="flex min-h-11 w-fit items-center font-bold text-link underline underline-offset-4">{t('seeRule')}</summary><div className="grid gap-2 pb-2"><Rule ex={ex} lang={lang} /></div></details>}
    </section>
  )
}

export function Rule({ ex, lang }: { ex: Exercise; lang: Lang }) {
  const { t } = useStore()
  const { rule, example } = ex.why
  return <><p>{rule}</p><div className="flex items-center gap-1 border-l-4 border-string pl-3"><div className="flex-1"><p className="text-sm text-muted">{t('example')}</p><p lang={lang} className="font-semibold">{example.target}</p><p className="text-muted">{example.native}</p></div><Listen text={example.target} lang={lang} audioUrl={example.audioUrl} /></div></>
}
