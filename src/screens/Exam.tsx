import { useEffect, useMemo, useState } from 'react'
import { CertificateButton } from '../certificate/CertificateButton'
import { Icon } from '../components/Icons'
import { Tito } from '../components/Tito'
import { Button, FullMessage, Listen, Notice } from '../components/ui'
import { LEVELS } from '../content/schema'
import { drawExam, EXAM_SKILLS, examStatus, hasPassed, msLeft, percent, RULES, totalScore, visibleQuestions, weakSkills, type Attempt, type Exam, type ExamRecord } from '../engine/exam'
import type { Answer } from '../engine/grade'
import { gradeExercise, hasContent } from '../engine/grade'
import { ExerciseView, instructionKey, needsAudio } from '../exercises'
import { summary } from '../exercises/summary'
import { go } from '../router'
import { canRecognize, canSpeak, hush } from '../speech'
import { REACT } from '../i18n/cheers'
import { useStore, useUnitName } from '../store'
import { Rule } from './Lesson'

const count = (e: Exam) => Object.values(RULES[e.kind].quota).reduce((a, b) => a + b, 0)
function useNow(active: boolean) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!active) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [active])
  return now
}
function useExamText() {
  const { t, settings } = useStore()
  const names = useUnitName()
  return {
    name: (e: Pick<Exam, 'kind' | 'level' | 'unit'>) => (e.unit ? names.exam(e.unit) : t('levelExam', { l: e.level.toUpperCase() })),
    when: (d: Date | string) => new Date(d).toLocaleString(settings.ui === 'pt' ? 'pt-BR' : settings.ui, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }),
  }
}

/** Resumo da prova na trilha e na lista de provas. */
export function ExamCard({ exam }: { exam: Exam }) {
  const { t, exams, units, progress, attempts, mastered } = useStore()
  const { name, when } = useExamText()
  const running = Boolean(attempts[exam.id])
  const now = useNow(false)
  const status = typeof units === 'string' ? { state: 'locked' as const } : examStatus(exam, units, progress, exams, now, mastered)
  const locked = status.state === 'locked' && !running
  const tries = exams.filter((r) => r.examId === exam.id)
  const best = Math.max(...tries.map((r) => percent(totalScore(r))))
  const rules = RULES[exam.kind]
  return (
    <button type="button" disabled={locked} onClick={() => go(`prova-${exam.id}`)} className={`flex w-full items-center gap-4 rounded-sm border-2 p-4 text-left ${locked ? 'border-line bg-surface text-muted' : 'border-print bg-agua text-print'}`}>
      <span className="flex-1">
        <span className="block font-print text-xl">{name(exam)}</span>
        {locked ? t(exam.unit ? 'examLockedUnit' : 'examLockedLevel')
          : running ? t('examRunning')
          : status.state === 'waiting' ? t('examWait', { d: when(status.until) })
          : tries.length ? `${t(hasPassed(exam.id, exams) ? 'examPassed' : 'examFailed')}. ${t('best', { n: best })}`
          : t('examShort', { q: count(exam), p: rules.passTotal })}
      </span>
      <Icon name={locked ? 'lock' : hasPassed(exam.id, exams) ? 'check' : 'exam'} size={32} />
    </button>
  )
}

export function ExamsScreen() {
  const { t, examList, exams } = useStore()
  const { name, when } = useExamText()
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <h1 className="font-print text-3xl">{t('examsTitle')}</h1>
      <div className="mt-4 grid gap-6">
        {examList.map((e) => {
          const tries = exams.map((r, i) => ({ r, i })).filter(({ r }) => r.examId === e.id).reverse()
          return (
            <section key={e.id} aria-label={name(e)}>
              <ExamCard exam={e} />
              {tries.length > 0 && <>
                <h2 className="mt-3 font-bold">{t('history')}</h2>
                <ul className="divide-y divide-line">{tries.map(({ r, i }) => (
                  <li key={r.id}><a href={`#resultado-${i}`} className="flex min-h-12 items-center justify-between gap-3 py-2"><span>{when(r.finishedAt)}</span><span className={`font-bold ${r.passed ? 'text-good' : 'text-bad'}`}>{t(r.passed ? 'examPassed' : 'examFailed')}, {percent(totalScore(r))}%</span></a></li>
                ))}</ul>
              </>}
            </section>
          )
        })}
      </div>
    </div>
  )
}

export function ExamScreen({ exam }: { exam: Exam }) {
  const { t, settings, units, progress, exams, attempts, setAttempt, submitExam, mastered, native } = useStore()
  const { name, when } = useExamText()
  const attempt = attempts[exam.id]
  const [inside, setInside] = useState(false)
  const now = useNow(true)
  const rules = RULES[exam.kind]
  const left = attempt ? msLeft(exam, attempt, now) : null
  const deliver = (a: Attempt) => {
    hush()
    const r = submitExam(exam, a)
    const at = exams.findIndex((x) => x.id === r.id)
    go(`resultado-${at < 0 ? exams.length : at}`)
  }
  // O tempo acabou, com o app aberto ou enquanto ele estava fechado: entrega o que foi respondido.
  const expired = left === 0
  useEffect(() => { if (expired && attempt) deliver(attempt) }, [expired]) // eslint-disable-line

  if (expired) return <FullMessage title={t('loading')} />
  if (attempt && inside) return <Running exam={exam} attempt={attempt} left={left} onChange={setAttempt} onDeliver={deliver} />

  const status = typeof units === 'string' ? { state: 'locked' as const } : examStatus(exam, units, progress, exams, now, mastered)
  const listen = settings.audio && canSpeak()
  const speak = settings.mic && canRecognize()
  const noListening = attempt ? attempt.noListening : !listen
  const questions = count(exam) - (noListening ? rules.quota.listening : 0)
  const start = () => { if (!attempt) setAttempt({ ...drawExam(exam, exams, new Date(), { listen, speak }), native }); setInside(true); window.scrollTo(0, 0) }
  const bonus = attempt ? attempt.bonus.length : speak ? rules.bonus : 0
  const lines = [
    t('r_count', { q: questions }),
    rules.minutes ? t('r_time', { m: rules.minutes }) : t('r_noTime'),
    rules.passSkill ? t('r_passSkill', { p: rules.passTotal, s: rules.passSkill }) : t('r_pass', { p: rules.passTotal }),
    t('r_noHints'),
    ...(rules.waitHours ? [t('r_wait', { h: rules.waitHours })] : []),
    ...(bonus ? [t('r_bonus', { n: bonus })] : []),
  ]
  return (
    <div className="mx-auto max-w-xl px-4 py-6">
      <Button look="plain" className="-ml-4" onClick={() => go('trilha')}>{t('back')}</Button>
      <h1 className="font-print text-3xl">{name(exam)}</h1>
      <h2 className="mt-4 font-bold">{t('examRules')}</h2>
      <ul className="mt-1 divide-y divide-line">{lines.map((l) => <li key={l} className="py-2.5">{l}</li>)}</ul>
      <div className="mt-4 grid gap-3">
        {noListening && <Notice>{t('r_noAudio')}</Notice>}
        {left !== null && <p className="font-bold">{t('timeLeft')}: {clock(left)}</p>}
        {!attempt && status.state === 'locked' && <Notice>{t(exam.unit ? 'examLockedUnit' : 'examLockedLevel')}</Notice>}
        {!attempt && status.state === 'waiting' && <Notice>{t('examWait', { d: when(status.until) })}</Notice>}
        {(attempt || status.state === 'open') && <Button onClick={start}>{t(attempt ? 'examResume' : exams.some((r) => r.examId === exam.id) ? 'examRedo' : 'examStart')}</Button>}
        <Button look="soft" onClick={() => go('provas')}>{t('allExams')}</Button>
      </div>
    </div>
  )
}

const clock = (ms: number) => { const s = Math.ceil(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

function Running({ exam, attempt, left, onChange, onDeliver }: { exam: Exam; attempt: Attempt; left: number | null; onChange(a: Attempt): void; onDeliver(a: Attempt): void }) {
  const { t, native } = useStore()
  const questions = useMemo(() => visibleQuestions(exam, attempt), [exam, attempt.questions, attempt.noListening]) // eslint-disable-line
  const [ending, setEnding] = useState(false)
  const [dropping, setDropping] = useState(false)
  const [audioFail, setAudioFail] = useState(false)
  const at = Math.min(attempt.position, questions.length - 1)
  const q = questions[at]
  const goTo = (position: number) => { hush(); setEnding(false); setDropping(false); setAudioFail(false); onChange({ ...attempt, position }); window.scrollTo(0, 0) }
  const next = () => (at + 1 < questions.length ? goTo(at + 1) : (hush(), setEnding(true), window.scrollTo(0, 0)))
  const setAnswer = (a: Answer | null) => {
    if (!q) return
    const { [q.id]: _, ...rest } = attempt.answers
    onChange({ ...attempt, answers: a ? { ...rest, [q.id]: a } : rest })
  }
  const minutes = left === null ? null : Math.ceil(left / 60_000)
  const top = (
    <header className="sticky top-0 z-10 flex items-center gap-3 border-b-3 border-string bg-ground px-3 py-2">
      <button type="button" onClick={() => go('trilha')} aria-label={t('close')} className="grid size-11 place-items-center rounded-full hover:bg-pick"><Icon name="close" /></button>
      <p className="flex-1 font-bold">{ending ? t('endTitle') : q?.skill === 'speaking' ? t('bonusQuestion') : t('question', { a: at + 1, b: questions.filter((x) => x.skill !== 'speaking').length })}</p>
      {left !== null && <p role="timer" aria-label={t('timeLeft')} className={`rounded-lg px-3 py-1 font-bold tabular-nums ${left < 300_000 ? 'bg-bad-bg text-bad' : 'bg-pick'}`}>{clock(left)}</p>}
      <p className="sr-only" role="status">{minutes === 1 ? t('timeWarn1') : minutes === 5 || minutes === 15 ? t('timeWarn', { m: minutes }) : ''}</p>
    </header>
  )

  if (ending || !q) {
    const blank = questions.filter((x) => x.skill !== 'speaking' && !hasContent(attempt.answers[x.id])).length
    return (
      <div className="mx-auto flex min-h-dvh max-w-xl flex-col">{top}
        <main className="grid content-start gap-5 px-5 py-6">
          <p className="text-xl font-semibold">{blank === 0 ? t('endAll') : blank === 1 ? t('endBlank1') : t('endBlank', { n: blank })}</p>
          <ol className="grid grid-cols-5 gap-2 sm:grid-cols-8">{questions.map((x, i) => { const done = hasContent(attempt.answers[x.id]); return <li key={x.id}><button type="button" onClick={() => goTo(i)} aria-label={t(done ? 'qDone' : 'qBlank', { n: i + 1 })} className={`min-h-12 w-full rounded-lg border-2 font-bold ${done ? 'border-print bg-manga text-print' : 'border-dashed border-ink'}`}>{i + 1}</button></li> })}</ol>
          <Button onClick={() => onDeliver(attempt)}>{t('handIn')}</Button>
        </main>
      </div>
    )
  }
  return (
    <form className="mx-auto flex min-h-dvh max-w-xl flex-col" onSubmit={(e) => { e.preventDefault(); next() }}>{top}
      <main className="flex flex-1 flex-col gap-5 px-5 pt-5 pb-8">
        <h1 className="font-print text-xl">{t(instructionKey(q), { lang: t(`lang_${q.type === 'translate' && q.to === 'native' ? native : exam.lang}`) })}</h1>
        {audioFail && <Notice tone="bad">{t('r_noAudioNow')}</Notice>}
        <ExerciseView key={q.id} exam ex={q} lang={exam.lang} seed={`${attempt.seed}:${q.id}`} locked={false} value={attempt.answers[q.id] ?? null} onChange={setAnswer} onSubmit={setAnswer} onAudioFail={() => setAudioFail(true)} />
        {needsAudio(q) && (dropping
          ? <div className="grid gap-3 rounded-xl bg-pick p-4"><p>{t('dropAsk')}</p><div className="flex flex-wrap gap-2"><Button onClick={() => { hush(); setDropping(false); setAudioFail(false); onChange({ ...attempt, noListening: true, position: questions.slice(0, at).filter((x) => x.skill !== 'listening').length }) }}>{t('dropYes')}</Button><Button look="soft" onClick={() => setDropping(false)}>{t('cancel')}</Button></div></div>
          : <Button look="plain" className="self-start px-0 text-left" onClick={() => setDropping(true)}>{t('dropListening')}</Button>)}
      </main>
      <footer className="sticky bottom-0 flex gap-3 border-t border-line bg-ground px-5 py-3">
        <Button look="soft" disabled={at === 0} onClick={() => goTo(at - 1)}>{t('prev')}</Button>
        <Button type="submit" className="flex-1">{t(at + 1 < questions.length ? 'nextQ' : 'toEnd')}</Button>
      </footer>
    </form>
  )
}

export function ExamResultScreen({ record, index }: { record: ExamRecord; index: number }) {
  const { t, exercises, native, units } = useStore()
  // Só promete o próximo nível quando ele existe no curso.
  const hasNext = typeof units !== 'string' && units.some((u) => LEVELS.indexOf(u.level) > LEVELS.indexOf(record.level))
  const rules = RULES[record.kind]
  const weak = weakSkills(record)
  const names = weak.map((s) => t(`skill_${s}`).toLowerCase()).join(', ')
  const missed = record.wrong.flatMap((w) => { const ex = exercises.get(w.id); return ex ? [{ ex, given: w.given }] : [] })
  return (
    <div className="mx-auto min-h-dvh max-w-xl">
      <div className={`relative overflow-hidden px-5 pt-10 pb-6 text-print ${record.passed ? 'bg-manga [--cut:var(--color-manga)]' : 'bg-ceu [--cut:var(--color-ceu)]'}`}>
        <Tito mood={record.passed ? 'open' : 'ball'} className={`unroll absolute top-16 ${record.passed ? '-right-6 w-40' : 'top-20 right-5 w-24'}`} />
        <h1 lang={record.lang} className="max-w-[13ch] font-print text-3xl leading-tight">{REACT[record.lang][record.passed ? 'passed' : 'failed']}</h1>
        <p className="mt-3 font-print text-7xl leading-none tabular-nums">{percent(totalScore(record))}%</p>
        <p className="mt-4 text-lg">{t('examScore', { a: record.correct, b: record.total })}{record.bonus > 0 && `, ${t('examBonus', { n: record.bonus })}`}. {rules.passSkill ? t('needSkill', { p: rules.passTotal, s: rules.passSkill }) : t('needTotal', { p: rules.passTotal })}</p>
      </div>
      <div className="grid gap-7 px-5 py-6">
        <dl className="grid gap-3">
          {EXAM_SKILLS.map((s) => {
            const v = record.bySkill[s]
            const p = v ? percent(v) : 0
            const low = v !== null && p < (rules.passSkill ?? rules.passTotal)
            return (
              <div key={s}>
                <div className="flex justify-between gap-3"><dt className="font-bold">{t(`skill_${s}`)}</dt><dd className="tabular-nums">{v ? `${v.correct}/${v.total}, ${p}%` : t('notRated')}</dd></div>
                <div aria-hidden="true" className="relative mt-1 h-3 rounded-full bg-line"><div className={`h-3 rounded-full ${low ? 'bg-bad' : 'bg-good'}`} style={{ width: `${p}%` }} />{rules.passSkill && <span className="absolute -top-1 h-5 w-0.5 bg-ink" style={{ left: `${rules.passSkill}%` }} />}</div>
              </div>
            )
          })}
        </dl>
        {record.passed && record.kind === 'level' && <>{hasNext && <p className="text-lg font-bold">{t('nextLevelOpen')}</p>}<CertificateButton record={record} /></>}
        {weak.length > 0 && <section className="grid gap-3"><h2 className="font-print text-xl">{t('weakTitle')}</h2><p>{t(record.passed ? 'weakPassed' : 'weakText', { s: names })}</p><Button look={record.passed ? 'soft' : 'main'} onClick={() => go(`revisao-prova-${index}`)}>{t('doReview')}</Button></section>}
        {missed.length > 0 && (
          <section>
            <h2 className="font-print text-xl">{t('answersTitle')}</h2>
            {missed.map(({ ex, given }) => {
              const s = summary(ex)
              const g = given ? gradeExercise(ex, { kind: 'text', text: given }, record.lang, native) : null
              const answer = 'answer' in ex ? ex.answer : g?.solution ?? s.text
              return (
                <details key={ex.id} className="group border-b-2 border-line">
                  <summary className="flex min-h-14 list-none items-center gap-3 py-2"><span lang={s.target ? record.lang : undefined} className="flex-1 font-semibold">{questionOf(ex)}</span><span aria-hidden="true" className="text-2xl leading-none transition-transform group-open:rotate-45">+</span></summary>
                  <div className="grid gap-2 pb-4">
                    <p><span className="text-muted">{t('yourAnswer')}:</span> {given || t('noAnswer')}</p>
                    <div className="flex items-center gap-1"><p><span className="text-muted">{t('answerIs')}:</span> <strong>{answer}</strong></p>{s.target && <Listen text={s.text} lang={record.lang} />}</div>
                    {g?.note && <p>{g.note}</p>}
                    <Rule ex={ex} lang={record.lang} />
                  </div>
                </details>
              )
            })}
          </section>
        )}
        <Button look="soft" onClick={() => go('trilha')}>{t('backTrail')}</Button>
      </div>
    </div>
  )
}

/** O enunciado, sem entregar a resposta no título. */
function questionOf(ex: Parameters<typeof summary>[0]): string {
  if (ex.type === 'gap') return ex.sentence.replace('___', '…')
  if (ex.type === 'translate') return ex.source
  if (ex.type === 'build') return ex.native
  if (ex.type === 'fix') return ex.wrongSentence
  if (ex.type === 'dialogue') return ex.situation
  if (ex.type === 'reading') return `${ex.title}: ${ex.question}`
  if (ex.type === 'choice') return ex.question
  if (ex.type === 'listen') return `“${ex.audio}” ${ex.question}`
  return summary(ex).text
}
